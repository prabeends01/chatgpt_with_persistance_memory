import { Thread } from "../../models/thread";
import { PlusCircle, MessageSquare, Trash2 } from "lucide-react";
import clsx from "clsx";

interface SidebarProps {
  threads: Thread[];
  activeThreadId: string | null;
  onSelectThread: (id: string) => void;
  onNewChat: () => void;
  onDeleteThread: (id: string) => void;
}

export function Sidebar({ threads, activeThreadId, onSelectThread, onNewChat, onDeleteThread }: SidebarProps) {
  return (
    <div className="w-64 bg-gray-900 text-white flex flex-col h-full border-r border-gray-800 flex-shrink-0">
      <div className="p-4 border-b border-gray-800">
        <h1 className="text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
          Smart Chat Agent
        </h1>
      </div>
      <div className="p-4">
        <button
          onClick={onNewChat}
          className="flex items-center gap-2 w-full px-4 py-3 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors font-medium text-sm"
        >
          <PlusCircle size={18} />
          New Chat
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        <div className="text-xs font-semibold text-gray-500 mb-4 px-2 uppercase tracking-wider">History</div>
        {threads.map((thread) => (
          <div key={thread.id} className="relative group">
            <button
              onClick={() => onSelectThread(thread.id)}
              className={clsx(
                "flex items-center gap-3 w-full px-3 py-3 rounded-lg text-left text-sm transition-colors pr-10",
                activeThreadId === thread.id
                  ? "bg-gray-800 text-white"
                  : "text-gray-300 hover:bg-gray-800/50 hover:text-white"
              )}
            >
              <MessageSquare size={16} className="flex-shrink-0" />
              <span className="truncate">{thread.title}</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteThread(thread.id);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity rounded-md hover:bg-gray-700"
              title="Delete thread"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
