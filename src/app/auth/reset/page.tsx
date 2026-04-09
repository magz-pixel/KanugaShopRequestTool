"use client";

import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const ok = useMemo(() => password.length >= 6 && password === confirm, [password, confirm]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        if (!cancelled) setReady(true);
        return;
      }

      const code = searchParams.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          toast.error(error.message);
          if (!cancelled) setReady(false);
          return;
        }
        if (!cancelled) setReady(true);
        return;
      }

      toast.error("Auth session missing. Open the latest reset link from your email again.");
      if (!cancelled) setReady(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <div className="min-h-[100svh] bg-background">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10">
        <div className="space-y-2 text-center">
          <h1 className="text-xl font-semibold tracking-tight">Set a new password</h1>
          <p className="text-sm text-muted-foreground">
            Choose a new password for your account.
          </p>
        </div>

        <Card className="mt-8 bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" />
              Password reset
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">New password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm">Confirm password</Label>
              <Input
                id="confirm"
                type="password"
                placeholder="••••••••"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                minLength={6}
                required
              />
            </div>

            <Button
              className="w-full"
              disabled={pending || !ready || !ok}
              onClick={() => {
                startTransition(async () => {
                  const supabase = createSupabaseBrowserClient();
                  const { error } = await supabase.auth.updateUser({ password });
                  if (error) {
                    toast.error(error.message);
                    return;
                  }
                  toast.success("Password updated. You’re signed in.");
                  router.replace("/app");
                });
              }}
            >
              Update password
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100svh] items-center justify-center bg-background text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}

