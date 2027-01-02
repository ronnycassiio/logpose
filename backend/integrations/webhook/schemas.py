from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator

from integrations.webhook.utm_cleanup import clean_utm
from database.core.timezone import SP_ZONE
from database.models.transaction import TransactionStatus, PaymentPlatform


@dataclass(frozen=True)
class IgnoredWebhook:
    """Entrega válida que não altera pedidos (teste ou evento que o GPTracking não usa)."""
    reason: str


def parse_event_time(value) -> datetime | None:
    """Converte a data do provedor para o horário de São Paulo, sem fuso, como no banco."""
    if isinstance(value, dict):
        value = value.get("date")
    try:
        moment = datetime.fromisoformat(value) if value else None
    except (TypeError, ValueError):
        return None
    return moment.astimezone(SP_ZONE).replace(tzinfo=None) if moment and moment.tzinfo else moment


class OrderItem(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    quantity: int = Field(1, ge=1, le=100_000)
    unit_price: Decimal | None = Field(None, ge=0, max_digits=14, decimal_places=2)


class StandardizedWebhookEvent(BaseModel):
    """
    Schema padronizado que toda integração de webhook (PayT, Kiwify)
    deve retornar após parsear o payload bruto recebido da plataforma.
    """
    external_id: str
    platform: PaymentPlatform
    status: TransactionStatus
    amount: float
    gross_amount: Decimal | None = Field(None, ge=0, max_digits=14, decimal_places=2)
    commission_amount: Decimal | None = Field(None, ge=0, max_digits=14, decimal_places=2)
    
    original_status: Optional[str] = None
    payment_method: Optional[str] = None
    payment_status: Optional[str] = None

    # Dados do produto
    product_external_id: str
    product_name: str
    product_price: float = 0.0  # Preço do produto (diferente de amount/comissão)
    
    # Dados do cliente
    customer_external_id: Optional[str] = None
    customer_email: EmailStr
    customer_name: Optional[str] = None
    customer_cpf: Optional[str] = None
    customer_phone: Optional[str] = None
    
    # Rastreamento / UTMs
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    utm_content: Optional[str] = None
    utm_term: Optional[str] = None
    src: Optional[str] = None

    # Detalhes complementares
    checkout_url: Optional[str] = None
    order_bumps: list[dict] = []
    # Todos os produtos do pedido; vazio quando o provedor não informa quantidades
    items: list[OrderItem] = []

    # Identificação da conta (slug do webhook endpoint)
    webhook_slug: Optional[str] = None

    # Quando o pedido nasceu no provedor; sem isso vale o horário do recebimento
    occurred_at: Optional[datetime] = None
    # False quando o pedido pendente ainda é parte normal da compra
    opens_recovery: bool = True
    # Carrinho ou tentativa de pagamento que ainda não virou pedido no provedor
    recovery_only: bool = False

    @field_validator("utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", mode="after")
    @classmethod
    def _clean_utm(cls, value: str | None) -> str | None:
        return clean_utm(value)
