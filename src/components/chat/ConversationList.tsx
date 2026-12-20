import { Link } from "@tanstack/react-router";
import { LogOut, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Conversation } from "@/lib/chat-types";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

type Props = {
  conversations: Conversation[];
  loading: boolean;
  failed: boolean;
  activeId: string | null;
  email: string;
  onNavigate: () => void;
  onSignOut: () => void;
};

export function ConversationList({
  conversations,
  loading,
  failed,
  activeId,
  email,
  onNavigate,
  onSignOut,
}: Props) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-4 pt-5 pb-4">
        <Logo />
        <span className="font-display text-2xl leading-none">Hasan AI</span>
      </div>

      <div className="px-3">
        <Button asChild className="h-11 w-full justify-start gap-2 rounded-xl shadow-soft">
          <Link to="/" search={{}} onClick={onNavigate}>
            <Plus className="size-4" />
            New chat
          </Link>
        </Button>
      </div>

      <p className="px-5 pt-6 pb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Past conversations
      </p>

      <nav aria-label="Past conversations" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {loading ? (
          <p className="px-2 py-2 text-sm text-muted-foreground">Loading…</p>
        ) : failed ? (
          <p className="px-2 py-2 text-sm text-muted-foreground">
            Your conversations could not be loaded.
          </p>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-2 text-sm text-muted-foreground">
            Nothing here yet. Your chats will show up as you go.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <Link
                  to="/"
                  search={{ c: conversation.id }}
                  onClick={onNavigate}
                  aria-current={conversation.id === activeId ? "page" : undefined}
                  className={cn(
                    "block truncate rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-sidebar-accent",
                    conversation.id === activeId &&
                      "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                  )}
                >
                  {conversation.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-sidebar-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <span className="min-w-0 truncate text-sm text-muted-foreground">{email}</span>
        <Button variant="ghost" size="sm" onClick={onSignOut} className="shrink-0 gap-1.5">
          <LogOut className="size-4" />
          Sign out
        </Button>
      </div>
    </div>
  );
}
