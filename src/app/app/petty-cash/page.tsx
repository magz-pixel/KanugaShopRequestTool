import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/data/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatZar } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PettyCashTopupRequestForm } from "./ui/topup-request-form";
import { OwnerTopupInbox } from "./ui/owner-topup-inbox";
import { getPettyCashBalance, listPendingTopups } from "@/lib/actions/petty-cash";

export const dynamic = "force-dynamic";

type LedgerRow = {
  id: string;
  created_at: string;
  entry_type: "topup" | "payout" | "adjustment";
  amount: number;
  note: string | null;
  actor: { full_name: string | null; email: string } | null;
};

export default async function PettyCashPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "employee") redirect("/app");

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("petty_cash_ledger")
    .select("id,created_at,entry_type,amount,note, actor:profiles(full_name,email)")
    .order("created_at", { ascending: false })
    .limit(50);

  const rows = (data ?? []) as unknown as LedgerRow[];
  const balanceRes = await getPettyCashBalance();
  const balance = balanceRes.ok ? balanceRes.balance : rows.reduce((s, r) => s + Number(r.amount), 0);

  const pendingTopups =
    profile.role === "owner"
      ? await listPendingTopups()
      : ({ ok: true, rows: [] } as const);

  const LOW_BALANCE_THRESHOLD = 500;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Petty cash</h1>
          <p className="text-sm text-muted-foreground">
            Track the petty cash float, top-ups, and payouts.
          </p>
        </div>
        <Badge variant="secondary" className="capitalize">
          {profile.role === "office_manager" ? "office manager" : profile.role}
        </Badge>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between gap-3 text-base">
            <span>Current balance</span>
            <span className="tabular-nums">{formatZar(balance)}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Balance is computed as the sum of all ledger entries (top-ups minus payouts).
          {Number.isFinite(balance) && balance < LOW_BALANCE_THRESHOLD ? (
            <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
              Low balance. Consider requesting a top-up to avoid delays on approved purchases.
            </div>
          ) : null}
        </CardContent>
      </Card>

      {profile.role === "office_manager" ? <PettyCashTopupRequestForm /> : null}
      {profile.role === "owner" && pendingTopups.ok ? (
        <OwnerTopupInbox pending={pendingTopups.rows as never} />
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Latest ledger entries</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-border/70 bg-card/40 p-4 text-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {r.entry_type === "topup"
                      ? "Top-up"
                      : r.entry_type === "payout"
                        ? "Payout"
                        : "Adjustment"}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    By{" "}
                    <span className="text-foreground/90">
                      {r.actor?.full_name || r.actor?.email || "System"}
                    </span>{" "}
                    · {new Date(r.created_at).toLocaleString()}
                  </div>
                  {r.note ? (
                    <div className="mt-2 text-xs text-muted-foreground">{r.note}</div>
                  ) : null}
                </div>
                <div className="shrink-0 text-right font-semibold tabular-nums">
                  {formatZar(Number(r.amount))}
                </div>
              </div>
            </div>
          ))}

          {rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No petty cash activity yet.
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

