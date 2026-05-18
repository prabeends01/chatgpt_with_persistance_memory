import { Thread } from "../../models/thread";
import { Message } from "../../models/message";
import { MessageList } from "./message-list";
import { MessageInput } from "./message-input";

interface ChatWindowProps {
  thread: Thread | null;
  messages: Message[];
  isLoading: boolean;
  onSendMessage: (content: string, webSearchEnabled: boolean) => void;
  onApproveEmail: (draftId: string, email: string, subject?: string, body?: string) => Promise<void>;
  onRejectEmail: (draftId: string) => Promise<void>;
  onRegenerateEmail: (draftId: string, feedback: string) => Promise<void>;
}

export function ChatWindow({ thread, messages, isLoading, onSendMessage, onApproveEmail, onRejectEmail, onRegenerateEmail }: ChatWindowProps) {
  return (
    <div className="flex-1 flex flex-col h-full bg-gray-950">
      {/* Header */}
      <header className="h-14 flex items-center px-4 border-b border-gray-800 bg-gray-950/80 backdrop-blur sticky top-0 z-10 flex-shrink-0">
        <h1 className="text-sm font-semibold text-gray-200 truncate">
          {thread ? thread.title : "New Chat"}
        </h1>
      </header>

      {/* Main Content */}
      <MessageList 
        messages={messages} 
        isLoading={isLoading} 
        onApproveEmail={onApproveEmail}
        onRejectEmail={onRejectEmail}
        onRegenerateEmail={onRegenerateEmail}
      />

      {/* Input Area */}
      <MessageInput onSendMessage={onSendMessage} isLoading={isLoading} />
    </div>
  );
}
