"""Anonymous notes left on the landing page, and the owner's panel."""
from datetime import datetime, timezone

from sqlalchemy import (
    BigInteger, Boolean, CheckConstraint, Column, DateTime, ForeignKey, Index,
    Integer, String, Text,
)

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class NoteThread(Base):
    """One visitor's correspondence. No name, IP or user agent is kept."""
    __tablename__ = "note_threads"

    id = Column(Integer, primary_key=True)
    # SHA-256 of the visitor's private key; the key itself is never stored.
    key_hash = Column(String(64), unique=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    archived = Column(Boolean, default=False, nullable=False)
    blocked = Column(Boolean, default=False, nullable=False)
    # Highest message id the visitor has opened.
    seen_message_id = Column(Integer, default=0, nullable=False)


class NoteMessage(Base):
    __tablename__ = "note_messages"
    __table_args__ = (
        CheckConstraint("sender IN ('visitor', 'owner')", name="ck_note_messages_sender"),
        Index("ix_note_messages_thread_id_id", "thread_id", "id"),
    )

    id = Column(Integer, primary_key=True)
    thread_id = Column(
        Integer, ForeignKey("note_threads.id", ondelete="CASCADE"), nullable=False
    )
    sender = Column(String(8), nullable=False)
    body = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class AdminPassword(Base):
    """One row; missing until the owner has chosen a password."""
    __tablename__ = "admin_password"
    __table_args__ = (CheckConstraint("id = 1", name="ck_admin_password_single"),)

    id = Column(Integer, primary_key=True)
    hash = Column(String(128), nullable=False)


class AdminSession(Base):
    __tablename__ = "admin_sessions"

    id = Column(Integer, primary_key=True)
    token_hash = Column(String(64), unique=True, nullable=False)
    # Such as "Chrome · Mac", so the owner can tell their devices apart.
    device = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False)
    last_used_at = Column(DateTime(timezone=True), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)


class TelegramSettings(Base):
    """Single row (id = 1)."""
    __tablename__ = "telegram_settings"
    __table_args__ = (CheckConstraint("id = 1", name="ck_telegram_settings_single"),)

    id = Column(Integer, primary_key=True, default=1)
    token_encrypted = Column(Text, nullable=False)
    bot_username = Column(String(64), nullable=False)
    chat_id = Column(BigInteger, nullable=True)
    chat_name = Column(String(256), nullable=True)
    link_code = Column(String(64), nullable=True)
    link_expires_at = Column(DateTime(timezone=True), nullable=True)
    enabled = Column(Boolean, default=True, nullable=False)
    include_text = Column(Boolean, default=False, nullable=False)
