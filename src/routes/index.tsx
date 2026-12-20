import { useState } from "react";
import { createFileRoute, redirect, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Menu, SquarePen } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Composer, SetupNotice } from "@/components/chat/Composer";
import { ConversationList } from "@/components/chat/ConversationList";
import { MessageList } from "@/components/chat/MessageList";
import { useAuth } from "@/hooks/use-auth";

import { validateSearch } from "./index.config";

type Conversation = { id: string; title: string | null; updated_at: string };
type Message = {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

const TITLE = "Hasan AI – Chat";
const DESCRIPTION = "Chat with Hasan AI";
const URL = "https://threadwise-chat-companion.netlify.app/";

export const Route = createFileRoute("/")({
  validateSearch,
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
  beforeLoad: ({ context }) => {
    // Covers both "unconfigured" and any other non-signed-in state.
    if (context.auth.status !== "signed-in") throw redirect({ to: "/auth" });
  },
  component: ChatPage,
});

function ChatPage() {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { activeId } = Route.useSearch();

  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);

  const userId = auth.session?.user.id;

  const conversations = useQuery({
    queryKey: ["conversations", userId],
    queryFn: async () => {
      const { data, error } = await auth.supabase
        .from("conversations")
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
      const { data, error } = await auth.supabase
        .from("messages")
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
      const {
        data: { user },
      } = await auth.supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");

      const response = await auth.supabase.functions.invoke("workflow-proxy", {
        body: { conversationId: activeId ?? null, message: text },
      });
      if (response.error) throw response.error;
      return response.data;
    },
    onMutate: (text) => setPendingText(text),
    onSuccess: async (result) => {
      const id: string | undefined = result?.conversationId;
      if (id) {
        queryClient.setQueryData<Message[]>(["messages", id], (old) => {
          const known = new Set(old?.map((m) => m.id) ?? []);
          const incoming: Message[] = (result.messages ?? []).filter(
            (m: Message) => !known.has(m.id),
          );
          return [...(old ?? []), ...incoming];
        });
        void queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
        if (id !== activeId) await navigate({ to: "/", search: { activeId: id } });
      }
      if (result?.error) toast.error(result.error);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : String(error));
    },
    onSettled: () => setPendingText(null),
  });

  const handleSignOut = async () => {
    await auth.supabase.auth.signOut();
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
      email={auth.session?.user.email ?? ""}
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
            <Link to="/" search={{ activeId: undefined }}>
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
          disabled={mutation.isPending || auth.status !== "signed-in"}
          onSend={(text) => mutation.mutate(text)}
          prompt={null}
        />
      </main>
    </div>
  );
}
