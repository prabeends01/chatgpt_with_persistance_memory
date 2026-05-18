"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "./sidebar";
import { ChatWindow } from "../chat/chat-window";
import { Thread } from "../../models/thread";
import { Message } from "../../models/message";
import { Menu, X } from "lucide-react";

export function AppShell() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // For mobile

  useEffect(() => {
    fetchThreads();
  }, []);

  useEffect(() => {
    if (activeThreadId) {
      fetchThreadDetails(activeThreadId);
    } else {
      setMessages([]);
    }
  }, [activeThreadId]);

  const fetchThreads = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/threads");
      const data = await res.json();
      if (data.threads) {
        setThreads(data.threads);
      }
    } catch (error) {
      console.error("Failed to fetch threads:", error);
    }
  };

  const fetchThreadDetails = async (id: string) => {
    setIsLoadingMessages(true);
    try {
      const res = await fetch(`http://localhost:8000/api/threads/${id}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error("Failed to fetch thread details:", error);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleNewChat = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/threads", { method: "POST" });
      const data = await res.json();
      if (data.thread) {
        setThreads([data.thread, ...threads]);
        setActiveThreadId(data.thread.id);
        setSidebarOpen(false);
      }
    } catch (error) {
      console.error("Failed to create new chat:", error);
    }
  };

  const handleSelectThread = (id: string) => {
    setActiveThreadId(id);
    setSidebarOpen(false);
  };

  const handleDeleteThread = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/threads/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setThreads(threads.filter((t) => t.id !== id));
        if (activeThreadId === id) {
          setActiveThreadId(null);
        }
      }
    } catch (error) {
      console.error("Failed to delete thread:", error);
    }
  };

  const handleSendMessage = async (content: string, webSearchEnabled: boolean) => {
    let currentThreadId = activeThreadId;

    // If no active thread, create one first
    if (!currentThreadId) {
      try {
        const res = await fetch("http://localhost:8000/api/threads", { method: "POST" });
        const data = await res.json();
        if (data.thread) {
          currentThreadId = data.thread.id;
          setThreads((prev) => [data.thread, ...prev]);
          setActiveThreadId(currentThreadId);
        } else {
          return; // failed to create
        }
      } catch (e) {
        console.error("Failed to create thread", e);
        return;
      }
    }

    // Optimistically add user message
    const optimisticMsg: Message = {
      id: `opt_${Date.now()}`,
      threadId: currentThreadId!,
      role: "user",
      content,
      webSearchEnabled: webSearchEnabled ? 1 : 0,
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setIsSending(true);

    try {
      const res = await fetch("http://localhost:8000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId: currentThreadId,
          message: content,
          webSearchEnabled,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.searchUsed) {
          data.message.webSearchEnabled = 1;
        }
        
        // Replace messages to avoid duplicates if optimistic doesn't match DB exactly, but simpler is re-fetching or appending.
        // The API returns the assistant message and updated thread.
        setMessages((prev) => [
          ...prev.filter(m => m.id !== optimisticMsg.id), 
          optimisticMsg, // keep the optimistic user message, or re-fetch
          data.message
        ]);
        
        // Update thread in list
        if (data.thread) {
          setThreads((prev) => {
            const index = prev.findIndex(t => t.id === data.thread.id);
            if (index > -1) {
              const updated = [...prev];
              updated[index] = data.thread;
              // Sort by updatedAt desc
              return updated.sort((a, b) => b.updatedAt - a.updatedAt);
            }
            return [data.thread, ...prev];
          });
        }
      } else {
        // Handle error (e.g. remove optimistic message)
        setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
    } finally {
      setIsSending(false);
    }
  };

  const handleApproveEmail = async (draftId: string, email: string, subject?: string, body?: string) => {
    try {
      await fetch("http://localhost:8000/api/email/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId, recipientEmail: email, subject, body }),
      });
      // Updating UI is handled inside EmailDraftCard mostly, but we can refetch thread to be clean
      if (activeThreadId) fetchThreadDetails(activeThreadId);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRejectEmail = async (draftId: string) => {
    try {
      await fetch("http://localhost:8000/api/email/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId }),
      });
      if (activeThreadId) fetchThreadDetails(activeThreadId);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegenerateEmail = async (draftId: string, feedback: string) => {
    setIsSending(true);
    try {
      const res = await fetch("http://localhost:8000/api/email/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId, feedback }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, data.message]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  return (
    <div className="flex h-screen bg-gray-950 text-white font-sans overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <div className={`fixed inset-y-0 left-0 z-30 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <Sidebar 
          threads={threads} 
          activeThreadId={activeThreadId} 
          onSelectThread={handleSelectThread}
          onNewChat={handleNewChat}
          onDeleteThread={handleDeleteThread}
        />
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Mobile Header Toggle */}
        <div className="md:hidden absolute top-0 left-0 p-3 z-20">
           <button onClick={() => setSidebarOpen(true)} className="p-2 bg-gray-900 rounded-md text-gray-300">
              <Menu size={20} />
           </button>
        </div>
        
        <ChatWindow 
          thread={activeThread}
          messages={messages}
          isLoading={isSending || isLoadingMessages}
          onSendMessage={handleSendMessage}
          onApproveEmail={handleApproveEmail}
          onRejectEmail={handleRejectEmail}
          onRegenerateEmail={handleRegenerateEmail}
        />
      </div>
    </div>
  );
}
