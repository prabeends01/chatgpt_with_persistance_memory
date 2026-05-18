from sqlalchemy import Column, String, Integer, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from .database import Base

class Thread(Base):
    __tablename__ = "threads"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    created_at = Column(Integer, nullable=False)
    updated_at = Column(Integer, index=True, nullable=False)

    messages = relationship("Message", back_populates="thread", cascade="all, delete")

class Message(Base):
    __tablename__ = "messages"

    id = Column(String, primary_key=True, index=True)
    thread_id = Column(String, ForeignKey("threads.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String, nullable=False)
    content = Column(String, nullable=False)
    web_search_enabled = Column(Integer, default=0)
    created_at = Column(Integer, nullable=False)

    thread = relationship("Thread", back_populates="messages")

class EmailDraft(Base):
    __tablename__ = "email_drafts"

    id = Column(String, primary_key=True, index=True)
    thread_id = Column(String, ForeignKey("threads.id", ondelete="CASCADE"), nullable=False, index=True)
    assistant_message_id = Column(String, nullable=True)
    subject = Column(String, nullable=True)
    body = Column(String, nullable=False)
    status = Column(String, nullable=False, default="draft_pending_approval")
    recipient_email = Column(String, nullable=True)
    created_at = Column(Integer, nullable=False)
    updated_at = Column(Integer, nullable=False)

    thread = relationship("Thread")
