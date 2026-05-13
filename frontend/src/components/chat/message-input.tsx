import { useState, FormEvent, KeyboardEvent } from "react";
import { Send, Globe } from "lucide-react";
import clsx from "clsx";

interface MessageInputProps {
  onSendMessage: (message: string, webSearchEnabled: boolean) => void;
  isLoading: boolean;
}

export function MessageInput({ onSendMessage, isLoading }: MessageInputProps) {
  const [input, setInput] = useState("");
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendMessage(input, webSearchEnabled);
    setInput("");
    // We intentionally do NOT reset webSearchEnabled so they can keep it on if they want, 
    // or we can reset it. PRD says: "Reset input and web search toggle to default off on New Chat". 
    // It doesn't explicitly say per message, but keeping it as is for continuity during a chat makes sense.
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="border-t border-gray-800 bg-gray-900 p-4">
      <div className="max-w-3xl mx-auto relative flex flex-col gap-2">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setWebSearchEnabled(!webSearchEnabled)}
            className={clsx(
              "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border",
              webSearchEnabled
                ? "bg-blue-600 border-blue-500 text-white"
                : "bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700 hover:text-white"
            )}
          >
            <Globe size={14} />
            Web Search {webSearchEnabled ? "ON" : "OFF"}
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="relative flex items-center bg-gray-800 rounded-2xl border border-gray-700 focus-within:border-gray-500 focus-within:ring-1 focus-within:ring-gray-500 overflow-hidden">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Send a message..."
            className="w-full max-h-48 min-h-[56px] py-4 pl-4 pr-12 bg-transparent text-white resize-none focus:outline-none"
            rows={1}
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-3 bottom-3 p-2 bg-white text-black rounded-xl disabled:bg-gray-600 disabled:text-gray-400 transition-colors"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
