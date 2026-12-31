"""Notes and the owner's panel

Revision ID: 7c1f0a9d2e54
Revises: 46edc148fcdf
Create Date: 2026-12-31

"""
from alembic import op
import sqlalchemy as sa

revision = '7c1f0a9d2e54'
down_revision = '46edc148fcdf'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'note_threads',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('key_hash', sa.String(64), nullable=False, unique=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('archived', sa.Boolean(), nullable=False),
        sa.Column('blocked', sa.Boolean(), nullable=False),
        sa.Column('seen_message_id', sa.Integer(), nullable=False),
    )
    op.create_table(
        'note_messages',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('thread_id', sa.Integer(),
                  sa.ForeignKey('note_threads.id', ondelete='CASCADE'), nullable=False),
        sa.Column('sender', sa.String(8), nullable=False),
        sa.Column('body', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("sender IN ('visitor', 'owner')", name='ck_note_messages_sender'),
    )
    op.create_index('ix_note_messages_thread_id_id', 'note_messages', ['thread_id', 'id'])
    op.create_table(
        'admin_password',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('hash', sa.String(128), nullable=False),
        sa.CheckConstraint('id = 1', name='ck_admin_password_single'),
    )
    op.create_table(
        'admin_sessions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('token_hash', sa.String(64), nullable=False, unique=True),
        sa.Column('device', sa.String(64), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('last_used_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        'telegram_settings',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('token_encrypted', sa.Text(), nullable=False),
        sa.Column('bot_username', sa.String(64), nullable=False),
        sa.Column('chat_id', sa.BigInteger(), nullable=True),
        sa.Column('chat_name', sa.String(256), nullable=True),
        sa.Column('link_code', sa.String(64), nullable=True),
        sa.Column('link_expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('enabled', sa.Boolean(), nullable=False),
        sa.Column('include_text', sa.Boolean(), nullable=False),
        sa.CheckConstraint('id = 1', name='ck_telegram_settings_single'),
    )


def downgrade() -> None:
    op.drop_table('telegram_settings')
    op.drop_table('admin_sessions')
    op.drop_table('admin_password')
    op.drop_table('note_messages')
    op.drop_table('note_threads')
