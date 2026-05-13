import { z } from "zod";

export const chatRequestSchema = z.object({
  threadId: z.string().min(1, "threadId is required"),
  message: z.string().min(1, "message is required"),
  webSearchEnabled: z.boolean().default(false),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
