import { useState } from "react";
import { Check, X, RefreshCw, Send, Mail } from "lucide-react";

interface EmailDraft {
  id: string;
  subject: string;
  body: string;
  status: string;
}

interface EmailDraftCardProps {
  draft: EmailDraft;
  onApprove: (draftId: string, email: string, subject?: string, body?: string) => Promise<void>;
  onReject: (draftId: string) => Promise<void>;
  onRegenerate: (draftId: string, feedback: string) => Promise<void>;
}

export function EmailDraftCard({ draft, onApprove, onReject, onRegenerate }: EmailDraftCardProps) {
  const [status, setStatus] = useState(draft.status);
  const [recipient, setRecipient] = useState("");
  const [feedback, setFeedback] = useState("");
  const [showApproveForm, setShowApproveForm] = useState(false);
  const [showRegenerateForm, setShowRegenerateForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedSubject, setEditedSubject] = useState(draft.subject || "");
  const [editedBody, setEditedBody] = useState(draft.body || "");
  const [isLoading, setIsLoading] = useState(false);

  const handleApprove = async () => {
    if (!recipient) return;
    setIsLoading(true);
    await onApprove(draft.id, recipient, editedSubject, editedBody);
    setStatus("sent");
    setIsLoading(false);
    setShowApproveForm(false);
  };

  const handleReject = async () => {
    setIsLoading(true);
    await onReject(draft.id);
    setStatus("rejected");
    setIsLoading(false);
  };

  const handleRegenerate = async () => {
    setIsLoading(true);
    await onRegenerate(draft.id, feedback);
    setStatus("regenerated");
    setIsLoading(false);
    setShowRegenerateForm(false);
  };

  return (
    <div className="mt-4 bg-gray-800 rounded-xl border border-gray-700 overflow-hidden w-full max-w-lg">
      <div className="bg-gray-700/50 px-4 py-3 border-b border-gray-700 flex justify-between items-center">
        <div className="flex items-center gap-2 font-medium text-sm text-gray-200">
          <Mail size={16} className="text-blue-400" />
          Email Draft
        </div>
        <div className="text-xs px-2 py-1 rounded-full bg-gray-800 border border-gray-600 capitalize text-gray-300">
          {status.replace(/_/g, " ")}
        </div>
      </div>
      
      <div className="p-4 flex flex-col gap-3">
        <div className="text-sm flex justify-between items-center">
          <div>
            <span className="text-gray-400 font-semibold mr-2">Subject:</span>
            {!isEditing ? (
              <span className="text-gray-100">{editedSubject || "(No Subject)"}</span>
            ) : (
              <input
                type="text"
                value={editedSubject}
                onChange={(e) => setEditedSubject(e.target.value)}
                className="bg-gray-900 border border-gray-600 rounded px-2 py-1 text-white focus:outline-none w-64"
              />
            )}
          </div>
          {status === "draft_pending_approval" && !isEditing && !showApproveForm && !showRegenerateForm && (
            <button
              onClick={() => setIsEditing(true)}
              className="text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded transition text-gray-200"
            >
              Edit Draft
            </button>
          )}
          {isEditing && (
            <button
              onClick={() => setIsEditing(false)}
              className="text-xs bg-blue-600 hover:bg-blue-500 px-2 py-1 rounded transition text-white"
            >
              Done
            </button>
          )}
        </div>
        
        {!isEditing ? (
          <div className="text-sm bg-gray-900/50 p-3 rounded-lg text-gray-200 whitespace-pre-wrap font-mono">
            {editedBody}
          </div>
        ) : (
          <textarea
            value={editedBody}
            onChange={(e) => setEditedBody(e.target.value)}
            className="text-sm bg-gray-900 border border-gray-600 p-3 rounded-lg text-gray-200 font-mono w-full min-h-[150px] focus:outline-none focus:border-blue-500"
          />
        )}
      </div>

      {status === "draft_pending_approval" && !showApproveForm && !showRegenerateForm && !isEditing && (
        <div className="p-3 bg-gray-750 border-t border-gray-700 flex gap-2">
          <button
            onClick={() => setShowApproveForm(true)}
            disabled={isLoading}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-1.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 transition"
          >
            <Check size={16} /> Approve
          </button>
          <button
            onClick={() => setShowRegenerateForm(true)}
            disabled={isLoading}
            className="flex-1 bg-gray-700 hover:bg-gray-600 text-gray-200 py-1.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 transition"
          >
            <RefreshCw size={16} /> Regenerate
          </button>
          <button
            onClick={handleReject}
            disabled={isLoading}
            className="flex-1 bg-red-900/40 hover:bg-red-900/60 text-red-400 py-1.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 transition border border-red-900"
          >
            <X size={16} /> Reject
          </button>
        </div>
      )}

      {showApproveForm && status === "draft_pending_approval" && (
        <div className="p-4 bg-gray-750 border-t border-gray-700 flex flex-col gap-3">
          <div className="text-sm font-medium text-gray-300 mb-1">Enter Recipient Email:</div>
          <input
            type="email"
            placeholder="recipient@example.com"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className="w-full bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
          />
          <div className="flex gap-2 mt-1">
            <button
              onClick={handleApprove}
              disabled={isLoading || !recipient}
              className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:opacity-50 text-white py-1.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 transition"
            >
              {isLoading ? <RefreshCw size={16} className="animate-spin" /> : <Send size={16} />} 
              Send Email
            </button>
            <button
              onClick={() => setShowApproveForm(false)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-400 hover:bg-gray-700 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showRegenerateForm && status === "draft_pending_approval" && (
        <div className="p-4 bg-gray-750 border-t border-gray-700 flex flex-col gap-3">
          <div className="text-sm font-medium text-gray-300 mb-1">Any feedback for regeneration? (Optional)</div>
          <input
            type="text"
            placeholder="e.g., Make it more professional"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            className="w-full bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-gray-400"
          />
          <div className="flex gap-2 mt-1">
            <button
              onClick={handleRegenerate}
              disabled={isLoading}
              className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-1.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 transition"
            >
              {isLoading ? <RefreshCw size={16} className="animate-spin" /> : <RefreshCw size={16} />} 
              Regenerate
            </button>
            <button
              onClick={() => setShowRegenerateForm(false)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-400 hover:bg-gray-700 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
