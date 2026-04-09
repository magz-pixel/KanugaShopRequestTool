import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data/profile";

export const dynamic = "force-dynamic";

function csvEscape(v: unknown) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

type CsvRow = {
  id: string;
  created_at: string;
  status: string;
  quantity: number;
  total_cost: number;
  reason: string;
  items: {
    category: string;
    name: string;
    unit: string;
    unit_price: number;
  } | null;
  requester: { full_name: string | null; email: string } | null;
};

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "owner") {
    return new Response("Forbidden", { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("requests")
    .select(
      "id,created_at,quantity,total_cost,status,reason, items(name,category,unit,unit_price), requester:profiles!requests_requester_id_fkey(full_name,email)",
    )
    .order("created_at", { ascending: false })
    .limit(5000);

  const rows = (data ?? []) as unknown as CsvRow[];
  const header = [
    "id",
    "created_at",
    "status",
    "requester",
    "item_category",
    "item_name",
    "unit",
    "unit_price",
    "quantity",
    "total_cost",
    "reason",
  ];

  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.id,
        r.created_at,
        r.status,
        r.requester?.full_name || r.requester?.email,
        r.items?.category,
        r.items?.name,
        r.items?.unit,
        r.items?.unit_price,
        r.quantity,
        r.total_cost,
        r.reason,
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];

  const body = lines.join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="shoprequest-requests.csv"`,
    },
  });
}

