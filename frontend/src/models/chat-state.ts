export type ChatGraphState = {
  threadId: string;
  userMessage: string;
  webSearchEnabled: boolean;
  history: Array<{
    role: "user" | "assistant" | "system" | "tool";
    content: string;
  }>;
  webResults?: string;
  assistantResponse?: string;
};
