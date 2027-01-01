from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from database.core.connection import Base
from database.core.secrets import EncryptedCredential
from database.core.timezone import CREATED_AT_DEFAULT


class FacebookAccount(Base):
    """
    Conta do Facebook Ads conectada.
    Armazena access_token para consumir a API de métricas.
    token_valid=False indica que o token está inválido e as chamadas devem ser suprimidas.
    """
    __tablename__ = "facebook_accounts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    label = Column(String(255), nullable=False)
    account_id = Column(String(100), unique=True, nullable=False)
    access_token = Column(EncryptedCredential(), nullable=False)
    business_id = Column(String(100), nullable=True)
    meta_profile_id = Column(String(100), ForeignKey("meta_profiles.id"), nullable=True, index=True)
    token_valid = Column(Boolean, nullable=False, default=True, server_default="true")
    created_at = Column(DateTime, server_default=CREATED_AT_DEFAULT)


class MetaProfile(Base):
    __tablename__ = "meta_profiles"

    id = Column(String(100), primary_key=True)
    name = Column(String(255), nullable=False)
    access_token = Column(EncryptedCredential(), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)


class MetaOAuthAttempt(Base):
    __tablename__ = "meta_oauth_attempts"

    state_hash = Column(String(64), primary_key=True)
    admin_id = Column(Integer, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)

