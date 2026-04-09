import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data/profile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UsersTable } from "./ui/users-table";

export const dynamic = "force-dynamic";

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: "employee" | "office_manager" | "owner";
  created_at: string;
};

export default async function UsersAdminPage() {
  const me = await getCurrentProfile();
  if (!me) redirect("/login");
  if (me.role !== "owner") redirect("/app");

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("id,email,full_name,role,created_at")
    .order("created_at", { ascending: false });

  const users = (data ?? []) as unknown as ProfileRow[];

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const { data: reqData } = await supabase
    .from("requests")
    .select("requester_id,total_cost,status,created_at")
    .gte("created_at", monthStart.toISOString())
    .limit(5000);

  const stats = new Map<
    string,
    { total: number; approvedSpend: number; paidOutSpend: number; lastAt: string | null }
  >();

  for (const r of (reqData ?? []) as unknown as {
    requester_id: string;
    total_cost: number;
    status: string;
    created_at: string;
  }[]) {
    const s =
      stats.get(r.requester_id) ?? { total: 0, approvedSpend: 0, paidOutSpend: 0, lastAt: null };
    s.total += 1;
    if (r.status === "approved") s.approvedSpend += Number(r.total_cost);
    if (r.status === "paid_out") s.paidOutSpend += Number(r.total_cost);
    if (!s.lastAt || new Date(r.created_at) > new Date(s.lastAt)) s.lastAt = r.created_at;
    stats.set(r.requester_id, s);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Users</h1>
        <p className="text-sm text-muted-foreground">
          Invite staff and assign roles.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Directory</CardTitle>
        </CardHeader>
        <CardContent>
          <UsersTable
            users={users.map((u) => ({
              ...u,
              stats: stats.get(u.id) ?? {
                total: 0,
                approvedSpend: 0,
                paidOutSpend: 0,
                lastAt: null,
              },
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}

