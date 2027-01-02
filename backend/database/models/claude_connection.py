"""Conexões do Claude autorizadas por um usuário. Os tokens são guardados só como hash."""
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text

from database.core.connection import Base
from database.core.timezone import CREATED_AT_DEFAULT


class ClaudeConnection(Base):
    __tablename__ = "claude_connections"

    id = Column(Integer, primary_key=True, autoincrement=True)
    admin_id = Column(Integer, ForeignKey("admins.id", ondelete="CASCADE"), nullable=False, index=True)
    client_name = Column(String(120), nullable=False)
    can_write = Column(Boolean, nullable=False, default=False)
    redirect_uri = Column(Text, nullable=False)
    client_id_hash = Column(String(64), nullable=False)
    code_hash = Column(String(64), nullable=True, unique=True)
    code_challenge = Column(String(128), nullable=True)
    code_expires_at = Column(DateTime, nullable=True)
    access_hash = Column(String(64), nullable=True, unique=True)
    access_expires_at = Column(DateTime, nullable=True)
    refresh_hash = Column(String(64), nullable=True, unique=True)
    refresh_expires_at = Column(DateTime, nullable=True)
    last_used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, server_default=CREATED_AT_DEFAULT, nullable=False)
