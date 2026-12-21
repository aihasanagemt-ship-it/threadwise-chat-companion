import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Menu, SquarePen } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Composer } from "@/components/chat/Composer";
import { FullScreenLoader, SetupNotice } from "@/components/chat/AuthShell";
import { useServerFn } from "@tanstack/react-start";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { sendChatMessage } from "@/lib/chat.functions";
import type { Conversation, Message } from "@/lib/chat-types";
import { ConversationList } from "@/components/chat/ConversationList";
import { MessageList } from "@/components/chat/MessageList";
import { useAuth } from "@/hooks/use-auth";

const TITLE = "Hasan AI – Chat";
const DESCRIPTION = "Chat with Hasan AI";
const URL = "https://threadwise-chat-companion.netlify.app/";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { c?: string } => {
    const c = search["c"];
    return typeof c === "string" && c ? { c } : {};
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const auth = useAuth();
  const navigate = Route.useNavigate();
  const { c } = Route.useSearch();
  const signedOut = auth.status === "signed-out";
  useEffect(() => {
    if (signedOut) void navigate({ to: "/auth" });
  }, [signedOut, navigate]);
  if (auth.status === "unconfigured") return <SetupNotice />;
  if (auth.status !== "signed-in") return <FullScreenLoader />;
  return <Chat supabase={auth.supabase} session={auth.session} activeId={c ?? null} />;
}

function Chat({ supabase, session, activeId }: {
  supabase: SupabaseClient; session: Session; activeId: string | null;
}) {
  const send = useServerFn(sendChatMessage);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);

  const userId = session.user.id;

  const conversations = useQuery({
    queryKey: ["conversations", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_conversations")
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
      const { data, error } = await supabase
        .from("ai_messages")
        .select("id, conversation_id, role, content, created_at")
        .eq("conversation_id", activeId as string)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Message[];
    },
    enabled: !!activeId && !!userId,
  });

  const mutation = useMutation({
    mutationFn: async (text: string) => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Please sign in again.");
      return send({
        data: { conversationId: activeId, message: text },
        headers: { Authorization: `Bearer ${token}` },
      });
    },
    onMutate: (text) => setPendingText(text),
    onSuccess: async (result) => {
      const id = result.conversationId;
      if (id) {
        queryClient.setQueryData<Message[]>(["messages", id], (old) => {
          const known = new Set(old?.map((m) => m.id) ?? []);
          const incoming: Message[] = (result.messages ?? []).filter(
            (m: Message) => !known.has(m.id),
          );
          return [...(old ?? []), ...incoming];
        });
        void queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
        if (id !== activeId) await navigate({ to: "/", search: { c: id } });
      }
      if (result?.error) toast.error(result.error);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : String(error));
    },
    onSettled: () => setPendingText(null),
  });

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    queryClient.clear();
    await navigate({ to: "/auth" });
  };

  const list = conversations.data ?? [];
  const loading = conversations.isPending;
  const failed = conversations.isError;
  const shown = messages.data ?? [];
  const empty = shown.length === 0 && pendingText === null;
  const activeTitle = list.find((c) => c.id === activeId)?.title ?? "New chat";

  const sidebar = (
    <ConversationList
      conversations={list}
      loading={loading}
      failed={failed}
      activeId={activeId}
      email={session.user.email ?? ""}
      onNavigate={() => setMenuOpen(false)}
      onSignOut={handleSignOut}
    />
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col border-r bg-muted/40 md:flex">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[85%] p-0">
          <SheetTitle className="sr-only">Conversations</SheetTitle>
          <SheetDescription className="sr-only">Conversation history</SheetDescription>
          {sidebar}
        </SheetContent>
      </Sheet>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center border-b px-4">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMenuOpen(true)}
            aria-label="Open conversations"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex min-w-0 flex-1 items-center gap-2 px-2">
            <span className="truncate font-semibold">{activeTitle}</span>
          </div>

          <Button variant="ghost" size="icon" asChild aria-label="New chat">
            <Link to="/" search={{}}>
              <SquarePen className="h-5 w-5" />
            </Link>
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {empty ? (
            <div className="flex h-full items-center justify-center p-4">
              <SetupNotice />
            </div>
          ) : (
            <div className="mx-auto w-full max-w-4xl p-4">
              <MessageList messages={shown} pendingText={pendingText} />
            </div>
          )}
        </div>

        <Composer
          disabled={mutation.isPending}
          onSend={(text) => mutation.mutate(text)}
        />
      </main>
    </div>
  );
}
