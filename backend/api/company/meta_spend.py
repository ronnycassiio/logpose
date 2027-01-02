"""
Gasto mensal e imposto da Meta de todas as contas conectadas, para a página Empresa.
"""
from decimal import Decimal
import json
import logging

from sqlalchemy.orm import Session

from api.dashboard.financial_rules import meta_tax_for_account, read_rules
from database.models.facebook_account import FacebookAccount
from integrations.meta_ads.client import MetaAdsClient

logger = logging.getLogger(__name__)


async def fetch_monthly_spend(db: Session, year: int) -> dict[int, dict]:
    """Retorna { mês: { spend, tax } } somando as contas em BRL."""
    accounts = db.query(FacebookAccount).filter(FacebookAccount.token_valid.is_(True)).all()
    rules = read_rules(db, "tax")
    result: dict[int, dict] = {}
    for account in accounts:
        client = MetaAdsClient(account.access_token, account.account_id)
        try:
            data = await client._get(f"{client.account_id}/insights", params={
                "fields": "spend,account_currency",
                "time_range": json.dumps({"since": f"{year}-01-01", "until": f"{year}-12-31"}),
                "time_increment": "monthly",
            })
        except Exception as exc:
            logger.warning("Falha no gasto mensal da conta %s (%s)", account.id, type(exc).__name__)
            continue
        finally:
            await client.close()
        for row in data.get("data", []):
            if row.get("account_currency", "BRL") != "BRL" or len(row.get("date_start", "")) < 7:
                continue
            spend = Decimal(row.get("spend") or "0")
            month = result.setdefault(int(row["date_start"][5:7]), {"spend": 0.0, "tax": 0.0})
            month["spend"] += float(spend)
            month["tax"] += float(meta_tax_for_account(rules, account.id, {"BRL": spend}))
    return result
