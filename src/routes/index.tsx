import { useState, useEffect } from "react";
import { createFileRoute, Link, redirect, useMutation, useQuery, useQueryClient } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Menu, SquarePen } from "lucide-react";
import { toast } from "sonner";

import { FullScreenLoader, SetupNotice } from "@/components/chat/Composer";
import { useAuth } from "@/hooks/use-auth";
import { validateSearch } from "./index.config";

export const Route = createFileRoute("/")({
  validator: typeof validateSearch,
  head: () => ({
    title: "Hasan AI - Chat",
    og: {
      title: "Hasan AI - Chat",
      description: "Chat with Hasan AI",
      type: "website",
      url: "https://threadwise-chat-companion.netlify.app/",
    },
  }),
  beforeLoad: async ({ context }) => {
    if (context.auth.status === "unconfigured") throw redirect({ to: "/auth" });
  },
  component: ChatPage,
});

function ChatPage() {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const { activeId } = Route.useSearch();
  const queryClient = useQueryClient();
  const send = useServerFn(sendChatMesssage);

  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);

  const userId = auth.session?.user.id;

  const conversations = useQuery({
    queryKey: ["conversations", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await auth.supabase
        .from("conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false);
      if (error) throw error;
      return (data ?? []) as Conversation[];
    },
    enabled: !!userId,
  });

  const messages = useQuery({
    queryKey: ["messages", activeId],
    queryFn: async () => {
      if (!activeId) return [];
      const { data, error } = await auth.supabase
        .from("messages")
        .select("id, conversation_id, role, content, created_at")
        .eq("conversation_id", activeId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Message[];
    },
    enabled: activeId !== null,
  });

  const mutation = useMutation({
    mutationFn: async (text: string) => {
      const {
        data: { user },
      } = await auth.supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");

      const response = await fetch("/api/workflow-proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: activeId, message: text }),
      });
      if (!response.ok) throw new Error("Failed to send message.");
      return response.json();
    },
    onSuccess: async (result) => {
      const id = result.conversationId;
      if (id) {
        await queryClient.invalidateQueries({ queryKey: ["conversations"] });
        if (id !== activeId) await navigate({ to: "/", search: { activeId: id } });
      }
      if (result.error) toast.error(result.error.message || "Error");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to send");
    },
  });

  const shown = pendingText !== null
    ? [...async (text: string) => {
      const {
        data: { user },
      } = await auth.supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");

      const response = await fetch("/api/workflow-proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: activeId, message: text }),
      });
      if (!response.ok) throw new Error("Failed to send message.");
      return response.json();
    },
    onSuccess: async (result) => {
      const id = result.conversationId;
      if (id) {
        await queryClient.invalidateQueries({ queryKey: ["conversations"] });
        if (id !== activeId) await navigate({ to: "/", search: { activeId: id } });
      }
      if (result.error) toast.error(result.error.message || "Error");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to send");
    },
  });

  const shown = pendingText !== null
    ? [...(messages.data ?? []), { id: "temp", conversation_id: activeId ?? "", role: "user" as const, content: pendingText, created_at: new Date().toISOString() }]
    : (messages.data ?? []);

  const empty = conversations.data?.length === 0;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <FullScreenLoader />

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-background border-r transition-transform duration-200 ease-in-out md:relative md:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex flex-col h-full p-4">
          <Link to="/" onClick={() => setMenuOpen(false)} search={{ activeId: undefined }} className="flex items-center gap-2 font-bold mb-6">
            <SquarePen className="h-5 w-5" />
            <span>Hasan AI</span>
          </Link>

          { conversaciones.data?.map(c => (
            <Link key={c.id} to="/" search={{ activeId: c.id }} onClick={() => setMenuOpen(false)} className={`p-2 rounded-lg text-sm truncate ${activeId === c.id ? "bg-accent font-semibold" : "hover:bg-accent/50"}`}>
              {c.title || "New Chat"}
            </Link>
          )) }
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="flex items-center justify-between p-4 border-b">
          <button onClick={() => setMenuOpen(!menuOpen)} className="p-2 md:hidden">
            <Menu className="h-5 w-5" />
          </button>
          
          <Link to="/" search={{ activeId: undefined }}><Button variant="ghost" size="icon"><SquarePen className="h-5 w-5" /></Button></Link>
        </header>

        <div className="flex-1 overflow-y-auto">
          {empty ? (
            <SetupNotice />
          ) : (
            <div className="flex h-full flex-col items-center">
              <div className="mx-auto w-full max-w-4xl p-4 flex-1">
                <MessageList messages={shown} pendingText={pendingText} />
              </div>
            </div>
          )}
        </div>

        <Composer
            disabled={mutation.isPending || auth.status !== "signed-in"}
            onSend={(text) => {
                if (activeId) mutation.mutate(text);
            }}
            prompt={null}
        />
      </main>
    </div>
  );
}
