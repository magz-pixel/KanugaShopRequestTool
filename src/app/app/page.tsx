import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, Clock } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data/profile";
import { formatZar } from "@/lib/money";
import { getPettyCashBalance } from "@/lib/actions/petty-cash";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

type MonthReqRow = {
  id: string;
  requester_id: string;
  total_cost: number;
  status: string;
  created_at: string;
};

export default async function AppHomePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createSupabaseServerClient();

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const { data: monthRequests } = await supabase
    .from("requests")
    .select("id,requester_id,total_cost,status,created_at")
    .gte("created_at", monthStart.toISOString());

  const reqs = (monthRequests ?? []) as unknown as MonthReqRow[];
  const totalSpend = reqs
    .filter((r) => r.status === "approved")
    .reduce((s, r) => s + Number(r.total_cost), 0);

  const pendingManager = reqs.filter((r) => r.status === "pending_manager").length;
  const pendingOwner = reqs.filter((r) => r.status === "pending_owner").length;

  const pettyCashRes =
    profile.role !== "employee" ? await getPettyCashBalance() : null;
  const pettyCash = pettyCashRes && pettyCashRes.ok ? pettyCashRes.balance : null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {profile.role === "employee"
              ? "Submit requests and track approvals."
              : profile.role === "office_manager"
                ? "Review requests and manage petty cash."
                : "Full visibility: approvals, spend, and trends."}
          </p>
        </div>
        <Badge variant="secondary" className="capitalize">
          {profile.role}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Spend this month
            </CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold tabular-nums">
            {formatZar(totalSpend)}
          </CardContent>
        </Card>

        {profile.role !== "employee" ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Petty cash balance
              </CardTitle>
            </CardHeader>
            <CardContent className="text-lg font-semibold tabular-nums">
              {pettyCash === null ? "—" : formatZar(pettyCash)}
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Clock className="h-4 w-4" /> Pending office manager
            </CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold tabular-nums">
            {pendingManager}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Clock className="h-4 w-4" /> Pending owner
            </CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold tabular-nums">
            {pendingOwner}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Shortcuts</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row">
          <Link href="/app/requests/new" className="block flex-1">
            <Button className="w-full">
              <ArrowRight className="mr-2 h-4 w-4" />
              New request
            </Button>
          </Link>
          <Link href="/app/requests" className="block flex-1">
            <Button variant="secondary" className="w-full">
              <BadgeCheck className="mr-2 h-4 w-4" />
              View requests
            </Button>
          </Link>
          {profile.role !== "employee" ? (
            <Link href="/app/approvals" className="block flex-1">
              <Button variant="secondary" className="w-full">
                <Clock className="mr-2 h-4 w-4" />
                Approvals
              </Button>
            </Link>
          ) : null}
        </CardContent>
      </Card>

      {profile.role === "owner" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Health</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-card/40 px-3 py-2">
              <span>Approved</span>
              <span className="tabular-nums text-foreground">
                {reqs.filter((r) => r.status === "approved").length}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-card/40 px-3 py-2">
              <span>Rejected</span>
              <span className="tabular-nums text-foreground">
                {reqs.filter((r) => r.status === "rejected").length}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-card/40 px-3 py-2">
              <span>Paid out</span>
              <span className="tabular-nums text-foreground">
                {reqs.filter((r) => r.status === "paid_out").length}
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

