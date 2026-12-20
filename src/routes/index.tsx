import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { Menu, SquarePen } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { FullScreenLoader, SetupNotice } from "@/components/chat/Composer";

import { useAuth } from "@/hooks/use-auth";

import { validateSearch } from "./index.config";

export const Route = createFileRoute("/")(_validator: typeof validateSearch,
  head: () => ({
    title: "Hasan AI – Chat",
    description: "Chat with Hasan AI",
    og: { title: "Hasan AI – Chat", description: "Chat with Hasan AI", type: "website", url: "https://threadwise-chat-companion.netlify.app/" },
  }),
  beforeLoad: async ({ context }) => {
    if (context.auth.status === "unconfigured") throw Route.navigate({ to: "/auth" });
    if (context.auth.status !== "signed-in") throw Route.navigate({ to: "/auth" });
  },
  component: ChatPage,
});

function ChatPage() {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const send = useServerFn(sendChatMessage);

  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);

  const userId = auth.session?.user.id;

  const conversations = useQuery({
    queryKey: ["conversations", userId],
    queryFn: async () => {
      const { data, error } = await auth.supabase.from("conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false });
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
        .eq("conversation_id", activeId ?? "")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Message[];
    },
    enabled: activeId !== null,
  });

  const mutation = useMutation({
    mutationFn: async (text: string) => {
      const { data: { user }, } = await auth.supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");

      const response = await auth.supabase.functions.invoke("workflow-proxy", {
        body: { conversationId: activeId, message: text },
      });

      if (response.error) throw response.error;
      return response.data;
    },
    onMutate: (text) => setPendingText(text),
    onSuccess: async (result) => {
      const id = result.conversationId;
      if (id) {
        queryClient.setQueryData<Message[]>(["messages", id], (old) => {
          const known = new Set(old?.map((m) => m.id) ?? []);
          return [...(old ?? []), ...(result.messages?.filter((m: Message) => !known.has(m.id)) ?? [])];
        });
        void queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
        if (id !== activeId) await navigate({ to: "/", search: { activeId: id } });
      }
      if (result.error) toast.error(result.error);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : String(error));
    },
    onSettled: () => setPendingText(null),
  });

  const signOut = async () => {
    await auth.supabase.auth.signOut();
    queryClient.clear();
  };

  const list = conversations.data ?? [];
  const loading = conversations.isPending;
  const failed = conversations.isError;
  const shown = messages.data ?? [];
  const empty = shown.length === 0 && pendingText === null;

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <aside className={`hidden w-72 shrink-0 flex-col border-r bg-muted/40 md:flex ${menuOpen ? "fixed inset-y-0 left-0 z-50 flex border-r-0 shadow-lg bg-background" : ""}`}>
        <ConversationList
          conversations={list}
          loading={loading}
          failed={failed}
          activeId={activeId}
          email={auth.session?.user.email ?? ""}
          onNavigate={() => setMenuOpen(false)}
          onSignOut={async () => {
            await signOut();
            await navigate({ to: "/auth" });
          }}
        />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[85%] p-0">
          <SheetTitle className="sr-only">Conversations</SheetTitle>
          <SheetDescription className="sr-only">Conversation history</SheetDescription>
          <ConversationList
            conversations={list}
            loading={loading}
            failed={failed}
            activeId={activeId}
            email={auth.session?.user.email ?? ""}
            onNavigate={() => setMenuOpen(false)}
            onSignOut={async () => {
              await signOut();
              await navigate({ to: "/auth" });
            }}
          />
        </SheetContent>
      </Sheet>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center border-b px-4">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMenuOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex flex-1 items-center gap-2">
            <span className="font-semibold">{shown.find((m) => m.role === "assistant")?.content}</span>
          </div>

          <Link to="/" search={{ activeId: undefined }}>
            <Button variant="ghost" size="icon">
              <SquarePen className="h-5 w-5" />
            </Button>
          </Link>
        </header>

        <div className="flex-1 overflow-y-auto">
          {empty ? (
            <SetupNotice />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-4">
              <div className="mx-auto w-full max-w-4xl flex-1 py-4">
                <MessageList
                  messages={shown}
                  pendingText={pendingText}
                />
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
