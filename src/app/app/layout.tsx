import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logout } from "@/lib/actions/auth";
import { getCurrentProfile } from "@/lib/data/profile";
import { AppNav } from "./ui/app-nav";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");
  const profile = await getCurrentProfile();

  return (
    <div className="min-h-[100svh] bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/app" className="flex items-center gap-3">
            <Image
              src="/kanuga-logo.png"
              alt="Kanuga Innovation & Trade Center"
              width={36}
              height={36}
              className="h-8 w-8"
            />
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight">
                ShopRequest
              </div>
              <div className="text-xs text-muted-foreground">
                Kanuga Innovation &amp; Trade Center
              </div>
            </div>
          </Link>

          <div className="hidden flex-1 justify-center md:flex">
            <AppNav role={profile?.role ?? "employee"} />
          </div>

          <form action={logout}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </form>
        </div>

        <div className="mx-auto flex w-full max-w-6xl px-4 pb-3 md:hidden">
          <AppNav role={profile?.role ?? "employee"} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}

