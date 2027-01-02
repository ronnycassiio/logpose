"""Passos do visitante nas páginas de vendas, enviados pelo script de UTMs."""
from sqlalchemy import Column, DateTime, Index, Integer, String, Text

from database.core.connection import Base
from database.core.timezone import CREATED_AT_DEFAULT


class TrackingEvent(Base):
    __tablename__ = "tracking_events"
    __table_args__ = (Index("ix_tracking_events_visitor_created", "visitor_id", "created_at"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    visitor_id = Column(String(32), nullable=False)
    step = Column(String(16), nullable=False)
    page = Column(String(500), nullable=False)
    target = Column(String(500), nullable=True)
    referrer = Column(String(255), nullable=True)
    utm_source = Column(Text, nullable=True)
    utm_medium = Column(Text, nullable=True)
    utm_campaign = Column(Text, nullable=True)
    utm_content = Column(Text, nullable=True)
    utm_term = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=CREATED_AT_DEFAULT, nullable=False, index=True)
