import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { AuthShell, FullScreenLoader, SetupNotice } from "@/components/chat/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Hasan AI" },
      { name: "description", content: "Set a new password for your Hasan AI account." },
      { property: "og:title", content: "Choose a new password — Hasan AI" },
      { property: "og:description", content: "Set a new password for your Hasan AI account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (auth.status === "unconfigured") return <SetupNotice />;
  if (auth.status === "loading") return <FullScreenLoader />;

  if (auth.status === "signed-out") {
    return (
      <AuthShell title="Link expired" subtitle="This reset link is no longer valid.">
        <Button asChild className="h-11 w-full rounded-xl text-base">
          <Link to="/auth">Back to sign in</Link>
        </Button>
      </AuthShell>
    );
  }

  const { supabase } = auth;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 6 || password.length > 72) {
      setError("Use between 6 and 72 characters.");
      return;
    }
    setBusy(true);
    const result = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    toast.success("Your password has been updated.");
    await navigate({ to: "/" });
  };

  return (
    <AuthShell title="Choose a new password" subtitle="Pick something you'll remember.">
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 text-base"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl text-base">
          {busy ? "Please wait…" : "Save new password"}
        </Button>
      </form>
    </AuthShell>
  );
}
