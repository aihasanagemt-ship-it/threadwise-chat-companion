import { useEffect, useRef } from "react";
import type { Message } from "@/lib/chat-types";
import { cn } from "@/lib/utils";

function Bubble({ role, children }: { role: Message["role"]; children: React.ReactNode }) {
  const mine = role === "user";
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap sm:max-w-[75%]",
          mine
            ? "rounded-br-md bg-primary text-primary-foreground"
            : "rounded-bl-md border border-border bg-card text-card-foreground",
        )}
      >
        {children}
      </div>
    </div>
  );
}

type Props = { messages: Message[]; pendingText: string | null };

export function MessageList({ messages, pendingText }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, pendingText]);

  return (
    <div role="log" aria-label="Conversation" className="mx-auto w-full max-w-3xl space-y-3 px-4 py-5">
      {messages.map((message) => (
        <Bubble key={message.id} role={message.role}>
          {message.content}
        </Bubble>
      ))}
      {pendingText !== null && (
        <>
          <Bubble role="user">{pendingText}</Bubble>
          <Bubble role="assistant">
            <span role="status" aria-label="Hasan AI is typing" className="flex items-center gap-1 py-1.5">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="typing-dot size-1.5 rounded-full bg-muted-foreground"
                  style={{ animationDelay: `${dot * 0.15}s` }}
                />
              ))}
            </span>
          </Bubble>
        </>
      )}
      <div ref={endRef} />
    </div>
  );
}
