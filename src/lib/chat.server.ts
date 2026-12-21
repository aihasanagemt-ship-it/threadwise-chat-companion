import { createClient } from "@supabase/supabase-js";
import type { Message, SendResult } from "./chat-types";
import { extractReply } from "./reply";

const MESSAGE_COLUMNS = "id, conversation_id, role, content, created_at";

type SendInput = { token: string; conversationId: string | null; message: string };

function fail(error: string, conversationId: string | null = null, messages: Message[] = []) {
  return { conversationId, messages, error } satisfies SendResult;
}

async function askWebhook(webhookUrl: string, payload: Record<string, string>) {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(90_000),
  });
  const body = await response.text();
  if (!response.ok) {
    // Never log the body or request URL: provider errors can echo secrets.
    const missingAuthentication = body.includes("No authentication data defined on node!");
    console.error(`n8n webhook failed [${response.status}]; category: ${missingAuthentication ? "missing-node-authentication" : "provider-error"}`);
    return {
      reply: null,
      error: missingAuthentication
        ? "Your message was saved, but an n8n workflow node is missing authentication credentials. Configure that node in n8n before trying again."
        : `Your message was saved, but n8n returned HTTP ${response.status}. Check the workflow before trying again.`,
    };
  }
  const reply = extractReply(body);
  return { reply, error: reply ? null : "Your message was saved, but n8n returned no reply. Check the workflow's webhook response." };
}

/** Saves the user's message, asks the n8n webhook for a reply and saves that too. */
export async function sendMessage({ token, conversationId, message }: SendInput): Promise<SendResult> {
  const supabaseUrl = process.env["CHAT_SUPABASE_URL"]?.trim();
  const supabaseKey = process.env["CHAT_SUPABASE_PUBLISHABLE_KEY"]?.trim();
  const webhookUrl = process.env["N8N_WEBHOOK_URL"]?.trim();
  if (!supabaseUrl || !supabaseKey) return fail("The chat is not connected to its database yet.");

  // Acts as the signed-in user, so the database's row-level security applies.
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const user = userData.user;
  if (userError || !user) return fail("Your session has expired. Please sign in again.");

  let activeId = conversationId;
  if (activeId) {
    const { data, error } = await supabase
      .from("ai_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", activeId)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("Conversation update failed:", error.message);
      return fail("This conversation could not be found.");
    }
  } else {
    const title = message.replace(/\s+/g, " ").slice(0, 60);
    const { data, error } = await supabase
      .from("ai_conversations")
      .insert({ user_id: user.id, title })
      .select("id")
      .single();
    if (error || !data) {
      console.error("Conversation insert failed:", error?.message);
      return fail("Your message could not be saved. Please try again.");
    }
    activeId = String(data.id);
  }

  const saved: Message[] = [];
  const save = async (role: Message["role"], content: string) => {
    const { data, error } = await supabase
      .from("ai_messages")
      .insert({ conversation_id: activeId, user_id: user.id, role, content })
      .select(MESSAGE_COLUMNS)
      .single();
    if (error || !data) {
      console.error("Message insert failed:", error?.message);
      return false;
    }
    saved.push(data as Message);
    return true;
  };

  if (!(await save("user", message))) {
    return fail("Your message could not be saved. Please try again.", activeId);
  }

  if (!webhookUrl || !/^https?:\/\//i.test(webhookUrl)) {
    return fail("The assistant is not connected yet, so there is no reply.", activeId, saved);
  }

  let reply: string | null = null;
  try {
    const result = await askWebhook(webhookUrl, { message, userId: user.id, conversationId: activeId });
    if (result.error) return fail(result.error, activeId, saved);
    reply = result.reply;
  } catch {
    console.error("n8n webhook request failed; category: connection-or-timeout");
  }
  if (!reply) {
    return fail("The assistant did not answer. Please try again.", activeId, saved);
  }

  if (!(await save("assistant", reply))) {
    return fail("The reply could not be saved. Please try again.", activeId, saved);
  }
  return { conversationId: activeId, messages: saved, error: null };
}
