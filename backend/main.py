from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import desc
from pydantic import BaseModel
import time
from uuid import uuid4
from typing import List, Optional
from dotenv import load_dotenv

load_dotenv()

from db import models
from db.database import engine, get_db
from agent.graph import chat_graph

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="ChatGPT Clone API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all for development; restrict in prod
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ThreadResponse(BaseModel):
    id: str
    title: str
    createdAt: int
    updatedAt: int

    class Config:
        from_attributes = True

class MessageResponse(BaseModel):
    id: str
    threadId: str
    role: str
    content: str
    webSearchEnabled: int
    createdAt: int

class ChatRequest(BaseModel):
    threadId: str
    message: str
    webSearchEnabled: bool = False

def db_thread_to_dict(t: models.Thread):
    return {"id": t.id, "title": t.title, "createdAt": t.created_at, "updatedAt": t.updated_at}

def db_message_to_dict(m: models.Message, draft: models.EmailDraft = None):
    data = {"id": m.id, "threadId": m.thread_id, "role": m.role, "content": m.content, "webSearchEnabled": m.web_search_enabled, "createdAt": m.created_at}
    if draft:
        data["emailDraft"] = {
            "id": draft.id,
            "subject": draft.subject,
            "body": draft.body,
            "status": draft.status
        }
    return data

@app.get("/api/threads")
def get_threads(db: Session = Depends(get_db)):
    threads = db.query(models.Thread).order_by(desc(models.Thread.updated_at)).all()
    return {"threads": [db_thread_to_dict(t) for t in threads]}

@app.post("/api/threads")
def create_thread(db: Session = Depends(get_db)):
    now = int(time.time() * 1000)
    thread = models.Thread(
        id=f"thread_{uuid4().hex[:16]}",
        title="New Chat",
        created_at=now,
        updated_at=now
    )
    db.add(thread)
    db.commit()
    db.refresh(thread)
    return {"thread": db_thread_to_dict(thread)}

@app.get("/api/threads/{thread_id}")
def get_thread_details(thread_id: str, db: Session = Depends(get_db)):
    thread = db.query(models.Thread).filter(models.Thread.id == thread_id).first()
    if not thread:
        raise HTTPException(status_code=404, detail="Thread not found")
        
    messages = db.query(models.Message).filter(models.Message.thread_id == thread_id).order_by(models.Message.created_at).all()
    drafts = db.query(models.EmailDraft).filter(models.EmailDraft.thread_id == thread_id).all()
    drafts_by_msg_id = {d.assistant_message_id: d for d in drafts if d.assistant_message_id}
    
    return {
        "thread": db_thread_to_dict(thread),
        "messages": [db_message_to_dict(m, drafts_by_msg_id.get(m.id)) for m in messages]
    }

@app.delete("/api/threads/{thread_id}")
def delete_thread(thread_id: str, db: Session = Depends(get_db)):
    thread = db.query(models.Thread).filter(models.Thread.id == thread_id).first()
    if not thread:
        raise HTTPException(status_code=404, detail="Thread not found")
    
    db.delete(thread)
    db.commit()
    return {"message": "Thread deleted successfully"}


@app.post("/api/chat")
def process_chat(req: ChatRequest, db: Session = Depends(get_db)):
    thread = db.query(models.Thread).filter(models.Thread.id == req.threadId).first()
    if not thread:
        raise HTTPException(status_code=404, detail="Thread not found")
        
    now = int(time.time() * 1000)
    
    user_msg = models.Message(
        id=f"msg_{uuid4().hex[:16]}",
        thread_id=req.threadId,
        role="user",
        content=req.message,
        web_search_enabled=1 if req.webSearchEnabled else 0,
        created_at=now
    )
    db.add(user_msg)
    db.commit()
    
    # Fetch history
    messages = db.query(models.Message).filter(models.Message.thread_id == req.threadId).order_by(models.Message.created_at).all()
    history = [{"role": m.role, "content": m.content} for m in messages[:-1]] # exclude current msg
    
    initial_state = {
        "thread_id": req.threadId,
        "user_message": req.message,
        "web_search_enabled": req.webSearchEnabled,
        "history": history
    }
    
    try:
        result = chat_graph.invoke(initial_state)
        assistant_response = result.get("assistant_response", "Sorry, I couldn't generate a response.")
        email_draft_data = result.get("email_draft")
    except Exception as e:
        print(f"Error invoking chat_graph: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    
    assistant_msg = models.Message(
        id=f"msg_{uuid4().hex[:16]}",
        thread_id=req.threadId,
        role="assistant",
        content=assistant_response,
        web_search_enabled=0,
        created_at=int(time.time() * 1000)
    )
    db.add(assistant_msg)
    
    thread.updated_at = int(time.time() * 1000)
    if thread.title == "New Chat" and len(history) == 0:
        thread.title = req.message[:40] + ("..." if len(req.message) > 40 else "")
        
    db.commit()
    
    db.refresh(assistant_msg)
    db.refresh(thread)
    
    email_draft_dict = None
    if email_draft_data:
        draft = models.EmailDraft(
            id=f"draft_{uuid4().hex[:16]}",
            thread_id=req.threadId,
            assistant_message_id=assistant_msg.id,
            subject=email_draft_data["subject"],
            body=email_draft_data["body"],
            status="draft_pending_approval",
            created_at=int(time.time() * 1000),
            updated_at=int(time.time() * 1000)
        )
        db.add(draft)
        db.commit()
        db.refresh(draft)
        email_draft_dict = {
            "id": draft.id,
            "subject": draft.subject,
            "body": draft.body,
            "status": draft.status
        }
    
    msg_dict = db_message_to_dict(assistant_msg)
    if email_draft_dict:
        msg_dict["emailDraft"] = email_draft_dict
        
    return {
        "message": msg_dict,
        "thread": db_thread_to_dict(thread),
        "searchUsed": result.get("web_search_enabled", False),
        "emailDraft": email_draft_dict
    }

class EmailApproveRequest(BaseModel):
    draftId: str
    recipientEmail: str
    subject: Optional[str] = None
    body: Optional[str] = None

class EmailRejectRequest(BaseModel):
    draftId: str

class EmailRegenerateRequest(BaseModel):
    draftId: str
    feedback: Optional[str] = None

from agent.email_tools import send_email_smtp

@app.post("/api/email/approve")
def approve_email(req: EmailApproveRequest, db: Session = Depends(get_db)):
    draft = db.query(models.EmailDraft).filter(models.EmailDraft.id == req.draftId).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
        
    draft.recipient_email = req.recipientEmail
    if req.subject is not None:
        draft.subject = req.subject
    if req.body is not None:
        draft.body = req.body
        
    draft.status = "approved"
    db.commit()
    
    success = send_email_smtp(req.recipientEmail, draft.subject or "", draft.body)
    
    if success:
        draft.status = "sent"
        db.commit()
        return {"status": "sent"}
    else:
        draft.status = "failed"
        db.commit()
        raise HTTPException(status_code=500, detail="Failed to send email")

@app.post("/api/email/reject")
def reject_email(req: EmailRejectRequest, db: Session = Depends(get_db)):
    draft = db.query(models.EmailDraft).filter(models.EmailDraft.id == req.draftId).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
        
    draft.status = "rejected"
    db.commit()
    return {"status": "rejected"}

@app.post("/api/email/regenerate")
def regenerate_email(req: EmailRegenerateRequest, db: Session = Depends(get_db)):
    draft = db.query(models.EmailDraft).filter(models.EmailDraft.id == req.draftId).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
        
    thread = db.query(models.Thread).filter(models.Thread.id == draft.thread_id).first()
    
    now = int(time.time() * 1000)
    
    user_msg_content = "Please regenerate the email draft."
    if req.feedback:
        user_msg_content += f" Feedback: {req.feedback}"
        
    user_msg = models.Message(
        id=f"msg_{uuid4().hex[:16]}",
        thread_id=thread.id,
        role="user",
        content=user_msg_content,
        web_search_enabled=0,
        created_at=now
    )
    db.add(user_msg)
    db.commit()
    
    messages = db.query(models.Message).filter(models.Message.thread_id == thread.id).order_by(models.Message.created_at).all()
    history = [{"role": m.role, "content": m.content} for m in messages[:-1]]
    
    initial_state = {
        "thread_id": thread.id,
        "user_message": user_msg_content,
        "web_search_enabled": False,
        "history": history
    }
    
    result = chat_graph.invoke(initial_state)
    assistant_response = result.get("assistant_response", "")
    email_draft_data = result.get("email_draft")
    
    assistant_msg = models.Message(
        id=f"msg_{uuid4().hex[:16]}",
        thread_id=thread.id,
        role="assistant",
        content=assistant_response,
        web_search_enabled=0,
        created_at=int(time.time() * 1000)
    )
    db.add(assistant_msg)
    
    draft.status = "regenerated"
    
    email_draft_dict = None
    if email_draft_data:
        new_draft = models.EmailDraft(
            id=f"draft_{uuid4().hex[:16]}",
            thread_id=thread.id,
            assistant_message_id=assistant_msg.id,
            subject=email_draft_data["subject"],
            body=email_draft_data["body"],
            status="draft_pending_approval",
            created_at=int(time.time() * 1000),
            updated_at=int(time.time() * 1000)
        )
        db.add(new_draft)
        db.commit()
        db.refresh(new_draft)
        email_draft_dict = {
            "id": new_draft.id,
            "subject": new_draft.subject,
            "body": new_draft.body,
            "status": new_draft.status
        }
    else:
        db.commit()
        
    msg_dict = db_message_to_dict(assistant_msg)
    if email_draft_dict:
        msg_dict["emailDraft"] = email_draft_dict
    
    return {
        "message": msg_dict,
        "emailDraft": email_draft_dict
    }
