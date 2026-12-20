import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { Menu, SquarePen } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { FullScreenLoader, SetupNotice } from "@/components/chat/AuthShell";
import { Composer } from "@/components/chat/Composer";
import { ConversationList } from "@/components/chat/ConversationList";
import { MessageList } from "@/components/chat/MessageList";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import type { Conversation, Message } from "@/lib/chat-types";
import { sendChatMessage } from "@/lib/chat.functions";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { c?: string } => {
    const c = search["c"];
    return typeof c === "string" && c ? { c } : {};
  },
  head: () => ({
    meta: [
      { title: "Hasan AI — Chat" },
      { name: "description", content: "Chat with Hasan AI and pick up any past conversation where you left off." },
      { property: "og:title", content: "Hasan AI — Chat" },
      { property: "og:description", content: "Chat with Hasan AI and pick up any past conversation where you left off." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { c } = Route.useSearch();
  const navigate = Route.useNavigate();
  const auth = useAuth();
  const signedOut = auth.status === "signed-out";

  useEffect(() => {
    if (signedOut) void navigate({ to: "/auth" });
  }, [signedOut, navigate]);

  if (auth.status === "unconfigured") return <SetupNotice />;
  if (auth.status !== "signed-in") return <FullScreenLoader />;
  return <Chat supabase={auth.supabase} session={auth.session} activeId={c ?? null} />;
}

type ChatProps = { supabase: SupabaseClient; session: Session; activeId: string | null };

function Chat({ supabase, session, activeId }: ChatProps) {
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const send = useServerFn(sendChatMessage);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const userId = session.user.id;

  const conversations = useQuery({
    queryKey: ["conversations", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Conversation[];
    },
  });

  const messages = useQuery({
    queryKey: ["messages", activeId],
    enabled: activeId !== null,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, conversation_id, role, content, created_at")
        .eq("conversation_id", activeId ?? "")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Message[];
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Please sign in again.");
            const response = await supabase.functions.invoke("workflow-proxy", {
        body: { conversationId: activeId, message: text },
      });
      if (response.error) throw response.error;
      return response.data;
    },
    onMutate: (text) => setPendingText(text),
    onSuccess: async (result) => {
      const id = result.conversationId;
      if (id) {
        queryClient.setQueryData<Message[]>(["messages", id], (old = []) => {
          const known = new Set(old.map((message) => message.id));
          return [...old, ...result.messages.filter((message) => !known.has(message.id))];
        });
        void queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
        if (id !== activeId) await navigate({ to: "/", search: { c: id } });
      }
      if (result.error) toast.error(result.error);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Your message could not be sent.");
    },
    onSettled: () => setPendingText(null),
  });

  const signOut = async () => {
    await supabase.auth.signOut();
    queryClient.clear();
  };

  const list = conversations.data ?? [];
  const title = list.find((conversation) => conversation.id === activeId)?.title ?? "New chat";
  const shown = activeId ? (messages.data ?? []) : [];
  const empty = shown.length === 0 && pendingText === null;

  const sidebar = (
    <ConversationList
      conversations={list}
      loading={conversations.isPending}
      failed={conversations.isError}
      activeId={activeId}
      email={session.user.email ?? ""}
      onNavigate={() => setMenuOpen(false)}
      onSignOut={() => void signOut()}
    />
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <aside className="hidden w-72 shrink-0 border-r border-sidebar-border md:block">{sidebar}</aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[85%] max-w-xs gap-0 p-0">
          <SheetTitle className="sr-only">Conversations</SheetTitle>
          <SheetDescription className="sr-only">Start a new chat or open a past one.</SheetDescription>
          {sidebar}
        </SheetContent>
      </Sheet>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-2 py-2 md:px-5 md:py-3">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open conversations"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
          <span className="hidden md:block" />
          <h1 className="min-w-0 truncate text-center text-base font-medium md:text-left">{title}</h1>
          <Button asChild variant="ghost" size="icon" className="md:hidden" aria-label="New chat">
            <Link to="/" search={{}}>
              <SquarePen className="size-5" />
            </Link>
          </Button>
          <span className="hidden md:block" />
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {activeId !== null && messages.isPending ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading messages…</p>
          ) : activeId !== null && messages.isError ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              This conversation could not be loaded.
            </p>
          ) : empty ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <h2 className="font-display text-4xl leading-tight sm:text-5xl">How can I help today?</h2>
              <p className="mt-3 max-w-xs text-sm text-muted-foreground">
                Ask anything. Every message is saved, so you can come back to it later.
              </p>
            </div>
          ) : (
            <MessageList messages={shown} pendingText={pendingText} />
          )}
        </div>

        <Composer disabled={sendMutation.isPending} onSend={(text) => sendMutation.mutate(text)} />
      </main>
    </div>
  );
}
