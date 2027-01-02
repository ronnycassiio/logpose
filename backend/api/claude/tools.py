"""Ferramentas que o Claude usa na GPTracking. Reaproveitam as mesmas regras das telas."""
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Any, Awaitable, Callable, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from api.campaigns.budget import BudgetRequest, update_entity_budget
from api.campaigns.toggle import ToggleRequest, toggle_status
from api.campaigns.workspace import campaign_workspace
from api.dashboard.financial_rules import (
    FeeInput, ProductInput, TaxInput, create_fee, create_tax, delete_rule, financial_settings, save_product,
    update_fee, update_tax,
)
from api.dashboard.overview import dashboard_overview
from api.dashboard.periods import dashboard_period, datetime_bounds
from api.tracking.journey import journey_summary
from database.core.timezone import now_sp
from database.models.recovery import Recovery
from database.models.transaction import Transaction, TransactionStatus
from database.models.webhook_endpoint import WebhookEndpoint

MAX_ROWS = 50


class Arguments(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Period(Arguments):
    periodo: Literal["today", "yesterday", "3d", "7d", "14d", "30d", "this_month", "last_month", "custom"] = "today"
    inicio: date | None = Field(None, description="Só com periodo=custom (AAAA-MM-DD)")
    fim: date | None = Field(None, description="Só com periodo=custom (AAAA-MM-DD)")

    def dates(self) -> tuple[date, date]:
        return dashboard_period(self.periodo, self.inicio, self.fim, now_sp().date())


class SalesQuery(Period):
    status: Literal["all", "approved", "pending", "refunded", "chargeback"] = "all"


class StatusChange(Arguments):
    conta_id: int = Field(description="account_id retornado por listar_campanhas")
    item_id: str = Field(pattern=r"^\d{1,32}$")
    tipo: Literal["campaign", "adset", "ad"] = "campaign"
    nome: str = Field("", max_length=255)
    ativar: bool = Field(description="true ativa, false pausa")


class BudgetChange(Arguments):
    conta_id: int = Field(description="account_id retornado por listar_campanhas")
    item_id: str = Field(pattern=r"^\d{1,32}$")
    tipo: Literal["campaign", "adset"] = "campaign"
    nome: str = Field("", max_length=255)
    orcamento_atual: float = Field(ge=0, description="Orçamento diário atual em reais")
    novo_orcamento_diario: Decimal = Field(gt=0, max_digits=10, decimal_places=2, description="Em reais")


class FeeChange(FeeInput):
    model_config = ConfigDict(extra="forbid")
    id: int | None = Field(None, description="ID da taxa para editar; sem ele, cria uma nova")


class TaxChange(TaxInput):
    model_config = ConfigDict(extra="forbid")
    id: int | None = Field(None, description="ID do imposto para editar; sem ele, cria um novo")


class RuleRemoval(Arguments):
    tipo: Literal["fees", "taxes"]
    id: int


class ProductCostChange(ProductInput):
    model_config = ConfigDict(extra="forbid")


@dataclass(frozen=True)
class Tool:
    name: str
    title: str
    description: str
    arguments: type[BaseModel]
    run: Callable[[Session, Any, Any], Awaitable[Any]]
    writes: bool = False

    def schema(self) -> dict:
        return {
            "name": self.name, "title": self.title, "description": self.description,
            "inputSchema": self.arguments.model_json_schema(),
            "annotations": {"title": self.title, "readOnlyHint": not self.writes, "destructiveHint": self.writes,
                            "openWorldHint": self.writes},
        }


async def _summary(db, admin, args: Period):
    start, end = args.dates()
    data = await dashboard_overview(
        preset="custom", start_date=start, end_date=end, platform=None, product_id=None, upsell_id=None,
        account_slug=None, source=None, meta_accounts=None, db=db, _=admin)
    kpis, costs = data["kpis"], data["costs"]
    profit = costs["received_revenue"] - costs["product_cost"] - costs["sale_fees"] - kpis["total_spend"] - costs["meta_tax"]
    return {
        "periodo": [start.isoformat(), end.isoformat()], "moeda": "BRL",
        "faturamento": costs["gross_revenue"], "vendas_aprovadas": kpis["total_sales"],
        "gasto_anuncios": kpis["total_spend"], "imposto_meta": costs["meta_tax"], "taxas_de_venda": costs["sale_fees"],
        "custo_produtos": costs["product_cost"], "lucro_antes_dos_custos_operacionais": round(profit, 2),
        "roas": kpis["roas"], "cpa": kpis["cpa"],
        "pedidos_sem_custo_de_produto": costs["orders_without_product_cost"],
        "pedidos_sem_dado_para_taxa": costs["orders_without_fee_data"],
        "aprovacao_por_pagamento": data["payment_approval"], "vendas_por_produto": data["sales_by_product"][:20],
        "vendas_por_origem": data["sales_by_source"][:20], "por_dia": data["daily_revenue"][-31:],
    }


async def _campaigns(db, admin, args: Period):
    start, end = args.dates()
    data = await campaign_workspace(date_start=start, date_end=end, db=db, _=admin)
    fields = ("id", "account_id", "account_label", "name", "status", "budget_type", "budget", "budget_period", "spend",
              "sales", "revenue", "profit", "roas", "cpa", "cpc", "ctr", "initiate_checkout")
    rows = sorted((row for row in data["campaigns"] if row["in_focus"]), key=lambda row: -row["profit"])
    return {
        "periodo": [start.isoformat(), end.isoformat()], "total": len(rows),
        "campanhas": [{key: row.get(key) for key in fields} for row in rows[:MAX_ROWS]],
        "vendas_sem_campanha": {key: data["unidentified"][key] for key in ("sales", "revenue", "profit")},
        "contas_com_erro": data["account_errors"],
    }


async def _sales(db, admin, args: SalesQuery):
    first, last = datetime_bounds(*args.dates())
    query = db.query(Transaction).filter(Transaction.created_at >= first, Transaction.created_at <= last)
    if args.status != "all":
        query = query.filter(Transaction.status == TransactionStatus(args.status))
    rows = query.order_by(Transaction.created_at.desc()).limit(MAX_ROWS).all()
    # Sem nome, e-mail, CPF ou telefone do comprador.
    return {"total": query.count(), "vendas": [{
        "pedido": row.external_id, "data": row.created_at.isoformat(), "plataforma": row.platform.value,
        "status": row.status.value, "valor": row.amount, "pagamento": row.payment_method, "produto": row.product_name,
        "utm_source": row.utm_source, "utm_campaign": row.utm_campaign, "utm_medium": row.utm_medium,
        "utm_content": row.utm_content} for row in rows]}


async def _recoveries(db, admin, args: Period):
    first, last = datetime_bounds(*args.dates())
    rows = db.query(Recovery).filter(
        Recovery.created_at >= first, Recovery.created_at <= last, Recovery.recovered.is_(False)).all()
    totals: dict[str, dict] = {}
    for row in rows:
        item = totals.setdefault(row.type.value, {"quantidade": 0, "valor": 0.0})
        item["quantidade"] += 1
        item["valor"] = round(item["valor"] + (row.amount or 0), 2)
    return {"em_aberto": len(rows), "por_motivo": totals}


async def _settings(db, admin, args):
    return financial_settings(db=db, _=admin)


async def _tracking(db, admin, args):
    endpoints = db.query(WebhookEndpoint).order_by(WebhookEndpoint.id).all()
    journey = journey_summary(db=db, _=admin)
    return {
        "webhooks": [{"nome": row.name, "plataforma": row.platform.value, "ultimo_resultado": row.last_event_result,
                      "ultima_entrega": row.last_event_at.isoformat() if row.last_event_at else None} for row in endpoints],
        "script_utm": {key: journey[key] for key in ("days", "visitors", "checkouts", "last_event_at")},
        "jornadas_recentes": journey["journeys"][:10],
    }


async def _toggle(db, admin, args: StatusChange):
    return await toggle_status(ToggleRequest(account_id=args.conta_id, entity_id=args.item_id, entity_type=args.tipo,
                                             active=args.ativar, entity_name=args.nome), db=db, _=admin)


async def _budget(db, admin, args: BudgetChange):
    return await update_entity_budget(BudgetRequest(
        account_id=args.conta_id, entity_id=args.item_id, entity_type=args.tipo, entity_name=args.nome,
        daily_budget=args.novo_orcamento_diario, budget_before=args.orcamento_atual), db=db, _=admin)


async def _save_fee(db, admin, args: FeeChange):
    body = FeeInput(**args.model_dump(exclude={"id"}))
    return create_fee(body, db=db, _=admin) if args.id is None else update_fee(args.id, body, db=db, _=admin)


async def _save_tax(db, admin, args: TaxChange):
    body = TaxInput(**args.model_dump(exclude={"id"}))
    return create_tax(body, db=db, _=admin) if args.id is None else update_tax(args.id, body, db=db, _=admin)


async def _remove_rule(db, admin, args: RuleRemoval):
    delete_rule(args.tipo, args.id, db=db, _=admin)
    return {"excluido": args.id}


async def _save_cost(db, admin, args: ProductCostChange):
    save_product(ProductInput(**args.model_dump()), db=db, _=admin)
    return {"produto": args.source_name, "custo": float(args.amount)}


TOOLS = {tool.name: tool for tool in (
    Tool("resumo_financeiro", "Resumo financeiro", "Faturamento, gasto, imposto da Meta, taxas, custo de produtos, lucro, ROAS e CPA do período, com detalhe por dia, produto, origem e pagamento.", Period, _summary),
    Tool("listar_campanhas", "Listar campanhas", "Campanhas da Meta que rodaram no período, da mais lucrativa para a de maior prejuízo. O lucro já desconta imposto, taxas e custo de produto.", Period, _campaigns),
    Tool("listar_vendas", "Listar vendas", "Até 50 pedidos mais recentes do período com status, produto, pagamento e UTMs. Não traz dados pessoais do comprador.", SalesQuery, _sales),
    Tool("resumo_recuperacao", "Resumo de recuperação", "Carrinhos abandonados, cartões recusados e Pix em aberto no período, por motivo.", Period, _recoveries),
    Tool("ver_taxas_e_custos", "Ver taxas e custos", "Impostos da Meta, taxas por venda e custo de cada produto cadastrados.", Arguments, _settings),
    Tool("verificar_rastreamento", "Verificar rastreamento", "Última entrega de cada webhook e atividade recente do script de UTMs. Use para descobrir por que vendas não aparecem.", Arguments, _tracking),
    Tool("alterar_status_anuncio", "Ativar ou pausar anúncio", "Ativa ou pausa uma campanha, conjunto ou anúncio na Meta. Ativar volta a gastar dinheiro: confirme com o usuário antes.", StatusChange, _toggle, True),
    Tool("alterar_orcamento", "Alterar orçamento diário", "Muda o orçamento diário de uma campanha ou conjunto na Meta. Afeta o gasto real: confirme valor e campanha com o usuário antes.", BudgetChange, _budget, True),
    Tool("salvar_taxa", "Salvar taxa por venda", "Cria ou edita uma taxa descontada das vendas aprovadas. Muda o lucro de todo o histórico.", FeeChange, _save_fee, True),
    Tool("salvar_imposto_meta", "Salvar imposto da Meta", "Cria ou edita o imposto sobre anúncios. base=invoice aplica a alíquota sobre a fatura da Meta (padrão no Brasil).", TaxChange, _save_tax, True),
    Tool("excluir_taxa_ou_imposto", "Excluir taxa ou imposto", "Remove uma taxa (fees) ou um imposto (taxes). Não pode ser desfeito.", RuleRemoval, _remove_rule, True),
    Tool("salvar_custo_produto", "Salvar custo de produto", "Define o custo por unidade. Use source_name, display_name e recurrence como vieram em ver_taxas_e_custos. apply=next vale para próximos pedidos; apply=all refaz o histórico.", ProductCostChange, _save_cost, True),
)}
