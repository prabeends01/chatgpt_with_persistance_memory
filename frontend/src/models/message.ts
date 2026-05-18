export interface Message {
  id: string;
  threadId: string;
  role: string;
  content: string;
  webSearchEnabled: number;
  createdAt: number;
  emailDraft?: {
    id: string;
    subject: string;
    body: string;
    status: string;
  };
}
