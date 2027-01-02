"""
Funções de gerenciamento do Meta Ads via Graph API.
- Toggle status (ACTIVE/PAUSED) de campanhas, adsets e ads
- Update budget (daily_budget) de campanhas e adsets
"""
import logging
from decimal import Decimal, InvalidOperation

import httpx

from integrations.meta_ads.cache import invalidate_account_cache
from integrations.meta_ads.client import GRAPH_API_BASE, MetaAdsClient, MetaAuthError

logger = logging.getLogger(__name__)


async def _check_entity(access_token: str, account_id: str, entity_id: str, entity_type: str, *, budget=False):
    fields = {
        "campaign": "account_id,objective",
        "adset": "account_id,campaign_id",
        "ad": "account_id,adset_id",
    }.get(entity_type)
    if not fields or not entity_id.isascii() or not entity_id.isdecimal():
        return "Identificador ou tipo de anúncio inválido."
    if budget:
        fields += ",daily_budget,lifetime_budget"
    client = MetaAdsClient(access_token, account_id)
    try:
        entity = await client._get(entity_id, {"fields": fields})
        if str(entity.get("account_id")) != client.account_id.removeprefix("act_"):
            return "O item não pertence à conta de anúncio selecionada."
        if budget:
            account = await client._get(client.account_id, {"fields": "currency"})
            if account.get("currency") != "BRL":
                return "A edição de orçamento está disponível para contas em BRL."
            if not int(entity.get("daily_budget") or 0):
                return "Este item não tem orçamento diário próprio. Edite no nível que controla o orçamento."
        return None
    except (httpx.HTTPError, MetaAuthError, ValueError):
        return "Confira o acesso à conta e a autorização do perfil em Facebook Ads."
    finally:
        await client.close()


async def toggle_entity_status(
    access_token: str,
    entity_id: str,
    entity_type: str,
    new_status: str,
    account_id: str,
) -> dict:
    """
    Altera o status de uma entidade (campaign, adset, ad).
    new_status: 'ACTIVE' ou 'PAUSED'
    Usa retry com backoff para rate limits.
    """
    if error := await _check_entity(access_token, account_id, entity_id, entity_type):
        return {"success": False, "error": error}
    result = await _post_with_retry(
        access_token=access_token,
        entity_id=entity_id,
        params={"status": new_status},
        action_label=f"Toggle {entity_type} {entity_id}",
    )
    if result["success"]:
        invalidate_account_cache(account_id)
    return result


async def update_budget(
    access_token: str,
    entity_id: str,
    entity_type: str,
    daily_budget_reais: float | Decimal,
    account_id: str,
) -> dict:
    """
    Atualiza o orçamento diário de uma campanha (CBO) ou adset (ABO).
    Meta API espera o valor em centavos (int).
    """
    try:
        cents = Decimal(str(daily_budget_reais)) * 100
        if not cents.is_finite() or cents <= 0 or cents != cents.to_integral_value() or cents > 2_147_483_647:
            return {"success": False, "error": "Informe um orçamento positivo com até duas casas decimais."}
        budget_cents = int(cents)
    except InvalidOperation:
        return {"success": False, "error": "Informe um orçamento válido."}

    if entity_type not in ("campaign", "adset"):
        return {"success": False, "error": "Orçamento só pode ser editado em campanhas ou conjuntos."}
    if error := await _check_entity(access_token, account_id, entity_id, entity_type, budget=True):
        return {"success": False, "error": error}
    result = await _post_with_retry(
        access_token=access_token,
        entity_id=entity_id,
        params={"daily_budget": str(budget_cents)},
        action_label=f"Budget {entity_type} {entity_id}",
    )
    if result["success"]:
        invalidate_account_cache(account_id)
    return result


async def _post_with_retry(
    access_token: str,
    entity_id: str,
    params: dict,
    action_label: str,
    max_retries: int = 3,
) -> dict:
    """
    POST na Graph API com retry para rate limit.
    Parseia erro da Meta API para mensagem amigável.
    """
    import asyncio
    from integrations.meta_ads.client import DEFAULT_TIMEOUT, INITIAL_BACKOFF

    url = f"{GRAPH_API_BASE}/{entity_id}"
    post_data = {"access_token": access_token, **params}

    async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as http:
        for attempt in range(max_retries):
            response = await http.post(url, data=post_data)

            # Sucesso
            if response.status_code == 200 and response.json().get("success") is True:
                return {"success": True}

            # Parsear erro da Meta
            error_data = _parse_meta_error(response)
            if error_data["code"] in (10, 200, 294):
                return {"success": False, "error": "Reconecte o perfil com permissão para gerenciar anúncios e confira seu acesso de edição nessa conta da Meta."}

            # Rate limit -> retry com backoff
            if error_data["is_rate_limit"]:
                wait_time = INITIAL_BACKOFF * (2 ** attempt)
                logger.warning(
                    f"{action_label}: Rate limit (tentativa "
                    f"{attempt + 1}/{max_retries}). Aguardando {wait_time}s"
                )
                await asyncio.sleep(wait_time)
                continue

            # Outro erro -> retorna imediatamente
            logger.error(f"{action_label}: {error_data['message']}")
            return {"success": False, "error": error_data["message"]}

    # Todas as tentativas esgotadas
    logger.error(f"{action_label}: Rate limit persistente após {max_retries} tentativas")
    return {"success": False, "error": "Rate limit da Meta API. Tente novamente em alguns minutos."}


def _parse_meta_error(response) -> dict:
    """Parseia erro da Meta API para extrair mensagem e tipo."""
    try:
        body = response.json()
        error = body.get("error", {})
        code = error.get("code", 0)
        message = error.get("message", "")
        error_subcode = error.get("error_subcode", 0)

        is_rate_limit = code in (17, 32, 4) or response.status_code == 429

        return {
            "message": message or f"Erro {response.status_code} da Meta API",
            "code": code,
            "subcode": error_subcode,
            "is_rate_limit": is_rate_limit,
        }
    except Exception:
        return {
            "message": f"Erro {response.status_code} da Meta API (resposta não parseável)",
            "code": 0,
            "subcode": 0,
            "is_rate_limit": response.status_code == 429,
        }
