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

def db_message_to_dict(m: models.Message):
    return {"id": m.id, "threadId": m.thread_id, "role": m.role, "content": m.content, "webSearchEnabled": m.web_search_enabled, "createdAt": m.created_at}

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
    
    return {
        "thread": db_thread_to_dict(thread),
        "messages": [db_message_to_dict(m) for m in messages]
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
    
    return {
        "message": db_message_to_dict(assistant_msg),
        "thread": db_thread_to_dict(thread)
    }
