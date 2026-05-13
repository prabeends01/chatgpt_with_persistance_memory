import { z } from "zod";

export const createThreadSchema = z.object({}); // Currently no specific body required

export const updateThreadSchema = z.object({
  title: z.string().min(1, "title is required"),
});
