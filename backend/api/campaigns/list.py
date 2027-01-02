"""
API principal de campanhas: cruza dados Meta Ads com transações do DB.
Retorna campanhas com métricas de Ad Spend + Vendas unificadas.
"""
import logging
import httpx

from fastapi import APIRouter, Depends, Query, HTTPException, Path
from sqlalchemy.orm import Session
from typing import Optional

from database.core.connection import get_db
from database.models.facebook_account import FacebookAccount
from database.models.transaction import Transaction, TransactionStatus
from api.auth.deps import get_current_user
from api.campaigns.merge import merge_campaigns
from api.dashboard.financial_rules import CampaignProfit
from integrations.meta_ads.service import MetaAdsService
from integrations.meta_ads.client import MetaAuthError
from integrations.meta_ads.adsets import cached_campaign_adsets, fetch_adsets
from integrations.meta_ads.ads import fetch_ads
from integrations.meta_ads.schemas import CampaignInsights
from integrations.vturb.plays_by_utm import fetch_vturb_stats_by_campaign

router = APIRouter(prefix="/campaigns", tags=["campaigns"])
logger = logging.getLogger(__name__)


@router.get("/data")
async def get_campaigns_data(
    date_start: str = Query(..., description="YYYY-MM-DD"),
    date_end: str = Query(..., description="YYYY-MM-DD"),
    account_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    """
    Endpoint principal: busca dados do Meta Ads + transações.
    Cruza campanhas com vendas pelo utm_campaign (name|id).
    Retorna hierarquia: campaigns -> adsets -> ads, cada um com métricas.
    """
    # 1. Selecionar conta Facebook
    fb_account = _get_fb_account(db, account_id)
    if not fb_account:
        if account_id is not None:
            raise HTTPException(422, "Confira a autorização da conta de anúncio selecionada em Facebook Ads.")
        return {"campaigns": [], "unidentified": _build_unidentified(db, date_start, date_end)}

    # 2. Buscar dados do Meta Ads
    service = MetaAdsService(fb_account.access_token, fb_account.account_id)
    try:
        meta_campaigns, meta_adsets, meta_ads, partial = await service.get_all_levels(
            date_start, date_end,
        )
    except MetaAuthError:
        # Token inválido: marcar no banco para suprimir futuras chamadas
        fb_account.token_valid = False
        db.commit()
        return {
            "campaigns": [],
            "unidentified": _build_unidentified(db, date_start, date_end),
            "error": "token_invalid",
        }
    except httpx.HTTPStatusError as e:
        if service.client._is_rate_limited(e.response):
            raise HTTPException(429, "A Meta limitou temporariamente as consultas desta conta. Aguarde alguns minutos e atualize a lista.") from None
        logger.warning("A Meta recusou a consulta de campanhas da conta %s (HTTP %s)", fb_account.id, e.response.status_code)
        raise HTTPException(502, "A Meta recusou a consulta de campanhas desta conta. Confira a conexão em Facebook Ads.") from None
    except Exception as e:
        logger.warning("Falha na consulta de campanhas da conta %s (%s)", fb_account.id, type(e).__name__)
        raise HTTPException(502, "Não foi possível consultar as campanhas. Confira a conexão em Facebook Ads e tente novamente.") from None
    finally:
        await service.close()

    # 3. Buscar transações aprovadas no período com utm_source=FB
    transactions = _get_fb_transactions(db, date_start, date_end)

    # 4. Fazer o merge
    costs = CampaignProfit(db, transactions, {campaign.id: fb_account.id for campaign in meta_campaigns})
    campaigns = merge_campaigns(meta_campaigns, meta_adsets, meta_ads, transactions, costs)

    # 5. Buscar stats (views/plays) do VTurb por utm_campaign
    campaign_ids = [c["id"] for c in campaigns]
    campaign_names = [c["name"] for c in campaigns]
    try:
        stats_map = await fetch_vturb_stats_by_campaign(
            db, date_start, date_end, campaign_ids, campaign_names,
        )
    except Exception as e:
        logger.warning("Falha na consulta do VTurb (%s)", type(e).__name__)
        stats_map = {}

    # Atribuir stats a cada campanha
    _apply_vturb_stats(campaigns, stats_map)

    # 6. Filtrar por status se necessário
    if status_filter and status_filter != "all":
        campaigns = [c for c in campaigns if c["status"] == status_filter]

    # 7. Vendas sem UTM (não identificadas)
    unidentified = _build_unidentified(db, date_start, date_end)

    return {"campaigns": campaigns, "unidentified": unidentified, "partial": partial}


@router.get("/{campaign_id}/structure")
async def campaign_structure(
    campaign_id: str = Path(pattern=r"^[0-9]{1,32}$"),
    account_id: int = Query(..., gt=0),
    date_start: str = Query(..., pattern=r"^\d{4}-\d{2}-\d{2}$"),
    date_end: str = Query(..., pattern=r"^\d{4}-\d{2}-\d{2}$"),
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    account = _get_fb_account(db, account_id)
    if not account:
        raise HTTPException(422, "Confira a autorização da conta de anúncio em Facebook Ads.")
    service = MetaAdsService(account.access_token, account.account_id)
    client = service.client
    try:
        entity = await client._get(campaign_id, {"fields": "name,account_id"})
        if str(entity.get("account_id")) != client.account_id.removeprefix("act_"):
            raise HTTPException(404, "Campanha não encontrada na conta selecionada.")
        metrics_missing = False
        try:
            adsets = await fetch_adsets(client, date_start, date_end, campaign_id)
        except httpx.HTTPStatusError as exc:
            adsets = cached_campaign_adsets(client, campaign_id) if client._is_rate_limited(exc.response) else None
            if adsets is None:
                raise
            metrics_missing = True
        ads = []
        partial = False
        if adsets and not metrics_missing:
            try:
                ads = await fetch_ads(client, date_start, date_end, campaign_id)
            except httpx.HTTPError:
                partial = True
    except MetaAuthError:
        raise HTTPException(422, "Reconecte o perfil em Facebook Ads para consultar esta campanha.") from None
    except httpx.HTTPStatusError as exc:
        if client._is_rate_limited(exc.response):
            raise HTTPException(429, "A Meta limitou as consultas de conjuntos. Tente novamente em alguns minutos.") from None
        raise HTTPException(502, "A Meta não retornou os conjuntos desta campanha.") from None
    except httpx.RequestError:
        raise HTTPException(502, "Não foi possível consultar a Meta.") from None
    finally:
        await service.close()

    campaign = CampaignInsights(id=campaign_id, name=entity["name"], status="")
    transactions = _get_fb_transactions(db, date_start, date_end)
    costs = CampaignProfit(db, transactions, {campaign_id: account.id})
    merged = merge_campaigns([campaign], adsets, ads, transactions, costs)
    return {"adsets": merged[0]["adsets"], "partial": partial, "metrics_missing": metrics_missing}


def _get_fb_account(db: Session, account_id: Optional[int]) -> Optional[FacebookAccount]:
    """Retorna a conta FB selecionada ou a primeira com token válido."""
    if account_id:
        return db.query(FacebookAccount).filter(
            FacebookAccount.id == account_id,
            FacebookAccount.token_valid.is_(True),
        ).first()
    return db.query(FacebookAccount).filter(
        FacebookAccount.token_valid.is_(True)
    ).first()


def _get_fb_transactions(db: Session, date_start: str, date_end: str) -> list[Transaction]:
    """Busca transações aprovadas com utm_source FB no período."""
    query = db.query(Transaction).filter(
        Transaction.status == TransactionStatus.APPROVED,
        Transaction.created_at >= date_start,
        Transaction.created_at <= f"{date_end} 23:59:59",
    )
    return query.all()


def _apply_vturb_stats(
    campaigns: list[dict],
    stats_map: dict[str, dict[str, int]],
) -> None:
    """Atribui views e plays do VTurb a cada campanha por ID e nome (soma ambos)."""
    for camp in campaigns:
        views = 0
        plays = 0

        # Somar stats por ID
        by_id = stats_map.get(camp["id"])
        if by_id:
            views += by_id["views"]
            plays += by_id["plays"]

        # Somar stats por nome (pode ter vindo de UTMs sem pipe)
        by_name = stats_map.get(camp["name"])
        if by_name:
            views += by_name["views"]
            plays += by_name["plays"]

        camp["views_vsl"] = views
        camp["plays_vsl"] = plays
        
        # Real Play Rate = plays / views
        camp["play_rate"] = (
            round((plays / views) * 100, 1) if views > 0 and plays > 0 else 0
        )


def _build_unidentified(db: Session, date_start: str, date_end: str) -> dict:
    """Vendas aprovadas sem utm_campaign (não atribuídas a nenhuma campanha)."""
    unid = db.query(Transaction).filter(
        Transaction.status == TransactionStatus.APPROVED,
        Transaction.created_at >= date_start,
        Transaction.created_at <= f"{date_end} 23:59:59",
        (Transaction.utm_campaign.is_(None)) | (Transaction.utm_campaign == ""),
    ).all()

    revenue = sum(t.amount for t in unid)
    costs = CampaignProfit(db, unid)

    # Agrupar por produto para permitir filtro no frontend
    products_map: dict[str, dict] = {}
    for t in unid:
        pname = t.product_name or "Sem produto"
        if pname not in products_map:
            products_map[pname] = {"name": pname, "sales": 0, "revenue": 0.0, "profit": 0.0}
        products_map[pname]["sales"] += 1
        products_map[pname]["revenue"] += t.amount
        products_map[pname]["profit"] += float(costs.order(t))

    return {
        "id": "unidentified",
        "name": "Não identificado",
        "status": "unidentified",
        "objective": "",
        "budget_type": "CBO",
        "sales": len(unid),
        "revenue": revenue,
        "profit": costs.of(unid),
        "spend": 0, "budget": 0, "clicks": 0, "impressions": 0,
        "cpc": 0, "ctr": 0, "cpa": 0, "roas": 0,
        "landing_page_views": 0, "initiate_checkout": 0,
        "connect_rate": 0, "no_id_sales": 0,
        "views_vsl": 0, "plays_vsl": 0, "play_rate": 0,
        "products": list(products_map.values()),
    }
