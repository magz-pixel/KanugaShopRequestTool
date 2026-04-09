"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { AtSign, KeyRound, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  loginWithMagicLink,
  loginWithPassword,
  sendPasswordReset,
  signupWithPassword,
} from "@/lib/actions/auth";

export function LoginForm() {
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const emailOk = useMemo(() => email.includes("@") && email.includes("."), [email]);

  return (
    <Card className="bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/50">
      <CardContent className="pt-6">
        <form
          action={(fd) => {
            startTransition(async () => {
              const res = await loginWithPassword(fd);
              if (res && !res.ok) toast.error(res.message);
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="name@kanugaauto.co.ke"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
                minLength={6}
                required
              />
            </div>
          </div>

          <Button className="w-full" type="submit" disabled={pending}>
            Sign in
          </Button>
        </form>

        <form
          action={(fd) => {
            startTransition(async () => {
              const res = await sendPasswordReset(fd);
              if (!res.ok) toast.error(res.message);
              else toast.success(res.message);
            });
          }}
          className="mt-3"
        >
          <input type="hidden" name="email" value={email} />
          <Button
            type="submit"
            variant="link"
            className="h-auto w-full justify-center px-0 text-xs text-muted-foreground"
            disabled={pending || !emailOk}
          >
            Forgot password? Email me a reset link
          </Button>
        </form>

        <div className="my-6">
          <div className="relative">
            <Separator />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-2 text-xs text-muted-foreground">
              or
            </span>
          </div>
        </div>

        <form
          action={(fd) => {
            startTransition(async () => {
              const res = await loginWithMagicLink(fd);
              if (!res.ok) toast.error(res.message);
              else toast.success(res.message);
            });
          }}
          className="space-y-3"
        >
          <input type="hidden" name="email" value={email} />
          <Button
            type="submit"
            variant="secondary"
            className="w-full"
            disabled={pending || !emailOk}
          >
            <LinkIcon className="mr-2 h-4 w-4" />
            Email me a magic link
          </Button>
          <p className="text-xs text-muted-foreground">
            Magic links and reset emails require SMTP in Supabase. For local dev, prefer password login.
          </p>
        </form>

        <div className="my-6">
          <div className="relative">
            <Separator />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-2 text-xs text-muted-foreground">
              new here?
            </span>
          </div>
        </div>

        <form
          action={(fd) => {
            startTransition(async () => {
              const res = await signupWithPassword(fd);
              if (!res.ok) toast.error(res.message);
              else toast.success(res.message);
            });
          }}
          className="space-y-3"
        >
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="password" value={password} />
          <Button type="submit" variant="outline" className="w-full" disabled={pending || !emailOk}>
            Create account with this email
          </Button>
          <p className="text-xs text-muted-foreground">
            For local dev, disable Supabase email confirmations (Auth → Providers → Email) so sign-up works instantly.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

