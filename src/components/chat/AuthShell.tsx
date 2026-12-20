import type { ReactNode } from "react";
import { Logo } from "./Logo";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo className="size-12" />
          <h1 className="mt-5 font-display text-4xl leading-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">{children}</div>
      </div>
    </main>
  );
}

export function SetupNotice() {
  return (
    <AuthShell title="Hasan AI" subtitle="Almost ready">
      <p className="text-sm leading-relaxed text-muted-foreground">
        The chat is not connected to its Supabase project yet. Once the project address and key are
        added, sign-in and your conversations will appear here.
      </p>
    </AuthShell>
  );
}

export function FullScreenLoader() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-dvh items-center justify-center bg-background">
      <Logo className="size-10 animate-pulse" />
    </div>
  );
}
