import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data/profile";
import { formatZar } from "@/lib/money";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RequestsRealtimeRefresh } from "./ui/requests-realtime-refresh";

export const dynamic = "force-dynamic";

type RequestRow = {
  id: string;
  created_at: string;
  quantity: number;
  total_cost: number;
  status: string;
  reason: string;
  receipt_url: string | null;
  category: string;
  item_name: string;
  requester: { full_name: string | null; email: string };
};

export default async function RequestsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createSupabaseServerClient();

  const base = supabase
    .from("requests")
    .select(
      "id,created_at,quantity,total_cost,status,reason,receipt_url,category,item_name, requester:profiles!requests_requester_id_fkey(full_name,email)",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  const { data } =
    profile.role === "employee"
      ? await base.eq("requester_id", profile.id)
      : await base;

  const rows = (data ?? []) as unknown as RequestRow[];

  return (
    <div className="space-y-6">
      <RequestsRealtimeRefresh />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {profile.role === "employee" ? "My requests" : "Requests"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {profile.role === "employee"
              ? "Track the status of what you’ve requested."
              : "View and audit requests across the shop."}
          </p>
        </div>

        <Link href="/app/requests/new" className="block">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Latest</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.map((r) => (
            <Link
              key={r.id}
              href={`/app/requests/${r.id}`}
              className="block rounded-xl border border-border/70 bg-card/40 p-4 transition-colors hover:bg-card/60"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {r.category} · {r.item_name}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Qty {r.quantity}
                    {profile.role !== "employee" ? (
                      <>
                        {" "}
                        · By{" "}
                        <span className="text-foreground/90">
                          {r.requester.full_name || r.requester.email}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <RequestStatusBadge status={r.status} receiptUrl={r.receipt_url} />
                  <div className="text-sm font-semibold tabular-nums">
                    {formatZar(Number(r.total_cost))}
                  </div>
                </div>
              </div>

              <div className="mt-3 line-clamp-2 text-xs text-muted-foreground">
                {r.reason}
              </div>
            </Link>
          ))}

          {rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No requests yet. Create your first request.
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

