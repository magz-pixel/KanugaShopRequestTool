import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data/profile";
import { formatZar } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ApprovalCard } from "./ui/approval-card";

export const dynamic = "force-dynamic";

type PendingRow = {
  id: string;
  created_at: string;
  quantity: number;
  total_cost: number;
  status: "pending_manager" | "pending_owner";
  reason: string;
  category: string;
  item_name: string;
  requester: { full_name: string | null; email: string };
};

export default async function ApprovalsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "employee") redirect("/app");

  const supabase = await createSupabaseServerClient();

  const status = profile.role === "office_manager" ? "pending_manager" : "pending_owner";
  const { data } = await supabase
    .from("requests")
    .select(
      "id,created_at,quantity,total_cost,status,reason,category,item_name, requester:profiles!requests_requester_id_fkey(full_name,email)",
    )
    .eq("status", status)
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (data ?? []) as unknown as PendingRow[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Approvals</h1>
        <p className="text-sm text-muted-foreground">
          {profile.role === "office_manager"
            ? "Approve or reject employee requests before they go to the owner."
            : "Final approval step for all requests."}
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between gap-3 text-base">
            <span>Pending</span>
            <Badge variant="secondary">{rows.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.map((r) => (
            <ApprovalCard
              key={r.id}
              role={profile.role === "owner" ? "owner" : "office_manager"}
              req={r}
            />
          ))}

          {rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Nothing pending right now.
              <div className="mt-2">
                <Link href="/app/requests" className="text-primary underline underline-offset-4">
                  View requests
                </Link>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {profile.role === "owner" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Quick totals</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Total pending value:{" "}
            <span className="text-foreground font-medium tabular-nums">
              {formatZar(rows.reduce((s, r) => s + Number(r.total_cost), 0))}
            </span>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

