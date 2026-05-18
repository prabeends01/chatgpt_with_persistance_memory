import { useEffect, useRef } from "react";
import { Message } from "../../models/message";
import ReactMarkdown from "react-markdown";
import clsx from "clsx";
import { Bot, User, Globe } from "lucide-react";
import { EmailDraftCard } from "./email-draft-card";

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  onApproveEmail: (draftId: string, email: string, subject?: string, body?: string) => Promise<void>;
  onRejectEmail: (draftId: string) => Promise<void>;
  onRegenerateEmail: (draftId: string, feedback: string) => Promise<void>;
}

export function MessageList({ messages, isLoading, onApproveEmail, onRejectEmail, onRegenerateEmail }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-8">
        <Bot size={48} className="mb-4 text-gray-600" />
        <h2 className="text-xl font-semibold mb-2">How can I help you today?</h2>
        <p className="text-sm text-gray-500 max-w-md text-center">
          Send a message to start a new conversation. Toggle "Web Search" if you need up-to-date information from the internet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto w-full">
      <div className="max-w-3xl mx-auto py-8">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={clsx(
              "mb-8 flex gap-4 px-4 sm:px-0",
              msg.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            {msg.role === "assistant" && (
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot size={18} className="text-white" />
              </div>
            )}
            
            <div className={clsx(
              "max-w-[85%] rounded-2xl px-5 py-4",
              msg.role === "user" ? "bg-gray-800 text-white" : "bg-transparent text-gray-100"
            )}>
              {msg.webSearchEnabled === 1 && (
                 <div className="flex items-center gap-1.5 text-xs text-blue-400 mb-2 font-medium">
                    <Globe size={12} />
                    {msg.role === "assistant" ? "Used web results" : "Web Search Requested"}
                 </div>
              )}
              <div className="prose prose-invert max-w-none">
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
              
              {msg.emailDraft && (
                <EmailDraftCard
                  draft={msg.emailDraft}
                  onApprove={onApproveEmail}
                  onReject={onRejectEmail}
                  onRegenerate={onRegenerateEmail}
                />
              )}
            </div>

            {msg.role === "user" && (
              <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0 mt-1">
                <User size={18} className="text-white" />
              </div>
            )}
          </div>
        ))}
        
        {isLoading && (
          <div className="mb-8 flex gap-4 px-4 sm:px-0 justify-start">
             <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot size={18} className="text-white" />
             </div>
             <div className="max-w-[85%] rounded-2xl px-5 py-4 bg-transparent text-gray-100">
                <div className="flex space-x-2 items-center h-6">
                   <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></div>
                   <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></div>
                   <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></div>
                </div>
             </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
