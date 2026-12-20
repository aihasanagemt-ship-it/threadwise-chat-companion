export type Conversation = { id: string; title: string; updated_at: string };

export type Message = {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export type SendResult = {
  /** The conversation the message was saved to, or null when nothing could be saved. */
  conversationId: string | null;
  /** Messages saved during this send, oldest first. */
  messages: Message[];
  /** A message for the person chatting when something went wrong. */
  error: string | null;
};

export const MAX_MESSAGE_LENGTH = 4000;
