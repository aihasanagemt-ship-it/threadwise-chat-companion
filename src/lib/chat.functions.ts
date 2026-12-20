import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { MAX_MESSAGE_LENGTH, type SendResult } from "./chat-types";
import { sendMessage } from "./chat.server";

const sendSchema = z.object({
  conversationId: z.uuid().nullable(),
  message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

/** Called with the signed-in user's access token in the Authorization header. */
export const sendChatMessage = createServerFn({ method: "POST" })
  .inputValidator((data) => sendSchema.parse(data))
  .handler(async ({ data }): Promise<SendResult> => {
    const header = getRequestHeader("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token) {
      return { conversationId: null, messages: [], error: "Please sign in again." };
    }
    return sendMessage({ token, conversationId: data.conversationId, message: data.message });
  });
