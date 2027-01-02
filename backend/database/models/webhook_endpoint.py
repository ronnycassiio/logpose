from sqlalchemy import (
    Boolean, Column, Integer, String, DateTime,
    Enum, ForeignKey,
)
from database.core.connection import Base
from database.core.timezone import CREATED_AT_DEFAULT
import enum
from database.core.secrets import EncryptedCredential


class WebhookPlatform(str, enum.Enum):
    KIWIFY = "kiwify"
    PAYT = "payt"
    YAMPI = "yampi"
    ZEDY = "zedy"
    API = "api"


class WebhookEndpoint(Base):
    """
    Endpoints de webhook criados para receber dados
    das plataformas de pagamento (Kiwify, PayT).
    O UUID gerado no frontend vira o slug da URL.
    """
    __tablename__ = "webhook_endpoints"

    id = Column(Integer, primary_key=True, autoincrement=True)
    slug = Column(String(50), unique=True, nullable=False)
    delivery_token = Column(EncryptedCredential(), nullable=True)
    platform = Column(Enum(WebhookPlatform), nullable=False)
    # Chave que o checkout gera para o webhook. Depois da primeira entrega conferida, sem ela nada entra.
    signing_secret = Column(EncryptedCredential(), nullable=True)
    signature_ok = Column(Boolean, nullable=True)
    signature_verified_at = Column(DateTime, nullable=True)
    name = Column(String(255), nullable=False)
    created_at = Column(DateTime, server_default=CREATED_AT_DEFAULT)
    # Última entrega recebida, para conferir a conexão sem abrir o provedor
    last_event_at = Column(DateTime, nullable=True)
    last_event_result = Column(String(255), nullable=True)
