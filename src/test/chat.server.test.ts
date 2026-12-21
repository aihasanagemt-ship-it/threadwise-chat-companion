import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendMessage } from "@/lib/chat.server";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), from: vi.fn(), getUser: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("CHAT_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("CHAT_SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("N8N_WEBHOOK_URL", "");
  mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
  mocks.createClient.mockReturnValue({ auth: { getUser: mocks.getUser }, from: mocks.from });
});

describe("existing chat tables", () => {
  it("saves a new conversation and user message only to the supplied tables", async () => {
    const insert = vi.fn().mockReturnThis();
    const single = vi.fn()
      .mockResolvedValueOnce({ data: { id: "chat-1" }, error: null })
      .mockResolvedValueOnce({ data: { id: "message-1", conversation_id: "chat-1", role: "user", content: "Hello" }, error: null });
    mocks.from.mockReturnValue({ insert, select: vi.fn().mockReturnValue({ single }) });
    const result = await sendMessage({ token: "test-token", conversationId: null, message: "Hello" });
    expect(mocks.from.mock.calls.map(([table]) => table)).toEqual(["ai_conversations", "ai_messages"]);
    expect(insert).toHaveBeenNthCalledWith(1, { user_id: "user-1", title: "Hello" });
    expect(insert).toHaveBeenNthCalledWith(2, { conversation_id: "chat-1", user_id: "user-1", role: "user", content: "Hello" });
    expect(result.conversationId).toBe("chat-1");
    expect(result.messages).toHaveLength(1);
  });

  it("updates the existing ai_conversations row and saves both roles in ai_messages", async () => {
    vi.stubEnv("N8N_WEBHOOK_URL", "https://example.test/webhook");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"reply":"Hi"}')));
    const single = vi.fn()
      .mockResolvedValueOnce({ data: { id: "message-1", role: "user" }, error: null })
      .mockResolvedValueOnce({ data: { id: "message-2", role: "assistant" }, error: null });
    const insert = vi.fn().mockReturnThis();
    const chain = { update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), insert,
      select: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { id: "chat-1" }, error: null }), single };
    mocks.from.mockReturnValue(chain);
    const result = await sendMessage({ token: "test-token", conversationId: "chat-1", message: "Hello" });
    expect(mocks.from.mock.calls.map(([table]) => table)).toEqual(["ai_conversations", "ai_messages", "ai_messages"]);
    expect(chain.eq).toHaveBeenCalledWith("id", "chat-1");
    expect(insert).toHaveBeenLastCalledWith({ conversation_id: "chat-1", user_id: "user-1", role: "assistant", content: "Hi" });
    expect(result.error).toBeNull();
    expect(result.messages).toHaveLength(2);
    vi.unstubAllGlobals();
  });

  it.each([
    [500, "No authentication data defined on node!", "missing authentication credentials"],
    [503, "Provider unavailable", "n8n returned HTTP 503"],
    [200, "", "n8n returned no reply"],
  ])("keeps the saved message and explains webhook failure %s without saving an assistant error", async (status, body, expected) => {
    vi.stubEnv("N8N_WEBHOOK_URL", "https://example.test/webhook");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status })));
    const single = vi.fn()
      .mockResolvedValueOnce({ data: { id: "chat-1" }, error: null })
      .mockResolvedValueOnce({ data: { id: "message-1", role: "user", content: "Hello" }, error: null });
    const insert = vi.fn().mockReturnThis();
    mocks.from.mockReturnValue({ insert, select: vi.fn().mockReturnValue({ single }) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await sendMessage({ token: "test-token", conversationId: null, message: "Hello" });
    expect(result.error).toContain(expected);
    expect(result.conversationId).toBe("chat-1");
    expect(result.messages).toEqual([{ id: "message-1", role: "user", content: "Hello" }]);
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it("does not expose echoed webhook secrets in errors or logs", async () => {
    const webhook = "https://example.test/private-webhook";
    vi.stubEnv("N8N_WEBHOOK_URL", webhook);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(`Failed request to ${webhook}`, { status: 500 })));
    const single = vi.fn()
      .mockResolvedValueOnce({ data: { id: "chat-1" }, error: null })
      .mockResolvedValueOnce({ data: { id: "message-1", role: "user" }, error: null });
    mocks.from.mockReturnValue({ insert: vi.fn().mockReturnThis(), select: vi.fn().mockReturnValue({ single }) });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await sendMessage({ token: "test-token", conversationId: null, message: "Hello" });
    expect(result.error).toContain("n8n returned HTTP 500");
    expect(result.error).not.toContain(webhook);
    expect(log).toHaveBeenCalledExactlyOnceWith("n8n webhook failed [500]; category: provider-error");
  });
});
