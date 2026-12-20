import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { AuthShell, FullScreenLoader, SetupNotice } from "@/components/chat/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Hasan AI" },
      { name: "description", content: "Sign in or create an account with your email to chat with Hasan AI." },
      { property: "og:title", content: "Sign in — Hasan AI" },
      { property: "og:description", content: "Sign in or create an account with your email to chat with Hasan AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const emailSchema = z.email("Enter a valid email address.").max(255);
const passwordSchema = z
  .string()
  .min(6, "Use at least 6 characters.")
  .max(72, "Use 72 characters or fewer.");

const COPY: Record<Mode, { title: string; subtitle: string; action: string }> = {
  signin: { title: "Welcome back", subtitle: "Sign in to continue your conversations.", action: "Sign in" },
  signup: { title: "Create your account", subtitle: "Your chats are saved to your account.", action: "Create account" },
  forgot: { title: "Reset your password", subtitle: "We'll email you a link to choose a new one.", action: "Send reset link" },
};

function AuthPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const signedIn = auth.status === "signed-in";

  useEffect(() => {
    if (signedIn) void navigate({ to: "/" });
  }, [signedIn, navigate]);

  if (auth.status === "unconfigured") return <SetupNotice />;
  if (auth.status !== "signed-out") return <FullScreenLoader />;
  const { supabase } = auth;

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const parsedEmail = emailSchema.safeParse(email.trim());
    if (!parsedEmail.success) {
      setError(parsedEmail.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    if (mode !== "forgot") {
      const parsedPassword = passwordSchema.safeParse(password);
      if (!parsedPassword.success) {
        setError(parsedPassword.error.issues[0]?.message ?? "Enter a password.");
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        const result = await supabase.auth.signInWithPassword({ email: parsedEmail.data, password });
        if (result.error) setError(result.error.message);
      } else if (mode === "signup") {
        const result = await supabase.auth.signUp({
          email: parsedEmail.data,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (result.error) setError(result.error.message);
        else if (!result.data.session) {
          setNotice("Check your email and open the link to confirm your account.");
        }
      } else {
        const result = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) setError(result.error.message);
        else setNotice("If that email has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  };

  const copy = COPY[mode];

  return (
    <AuthShell title={copy.title} subtitle={copy.subtitle}>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 text-base"
          />
        </div>
        {mode !== "forgot" && (
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-11 text-base"
            />
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">
            {notice}
          </p>
        )}
        <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl text-base">
          {busy ? "Please wait…" : copy.action}
        </Button>
      </form>

      <div className="mt-4 flex flex-col items-center gap-1 text-sm">
        {mode === "signin" && (
          <>
            <Button variant="link" size="sm" onClick={() => switchMode("forgot")}>
              Forgot your password?
            </Button>
            <Button variant="link" size="sm" onClick={() => switchMode("signup")}>
              New here? Create an account
            </Button>
          </>
        )}
        {mode !== "signin" && (
          <Button variant="link" size="sm" onClick={() => switchMode("signin")}>
            Back to sign in
          </Button>
        )}
      </div>
    </AuthShell>
  );
}
