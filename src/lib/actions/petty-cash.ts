"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data/profile";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const topupRequestSchema = z.object({
  requested_amount: z.coerce.number().finite().positive(),
  note: z.string().max(300).optional(),
});

export async function requestTopup(formData: FormData) {
  const me = await getCurrentProfile();
  if (!me || me.role !== "office_manager") return { ok: false, message: "Forbidden." };

  const parsed = topupRequestSchema.safeParse({
    requested_amount: formData.get("requested_amount"),
    note: (formData.get("note") as string | null) ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "Invalid amount." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("petty_cash_topup_requests").insert({
    office_manager_id: me.id,
    requested_amount: parsed.data.requested_amount,
    owner_comment: parsed.data.note ?? null,
    status: "pending",
  });
  if (error) return { ok: false, message: error.message };

  revalidatePath("/app/petty-cash");
  return { ok: true, message: "Top-up request sent." };
}

const ownerDecideSchema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  comment: z.string().max(300).optional(),
});

export async function decideTopup(formData: FormData) {
  const me = await getCurrentProfile();
  if (!me || me.role !== "owner") return { ok: false, message: "Forbidden." };

  const parsed = ownerDecideSchema.safeParse({
    id: formData.get("id"),
    decision: formData.get("decision"),
    comment: (formData.get("comment") as string | null) ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "Invalid input." };

  const admin = createSupabaseAdminClient();

  // Get topup request (service role to avoid RLS surprises).
  const { data: req, error: readErr } = await admin
    .from("petty_cash_topup_requests")
    .select("id,office_manager_id,requested_amount,status")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (readErr) return { ok: false, message: readErr.message };
  if (!req) return { ok: false, message: "Not found." };
  if (req.status !== "pending") return { ok: false, message: "Already decided." };

  const decidedAt = new Date().toISOString();

  const { error: updErr } = await admin
    .from("petty_cash_topup_requests")
    .update({
      status: parsed.data.decision,
      owner_id: me.id,
      owner_comment: parsed.data.comment ?? null,
      decided_at: decidedAt,
    })
    .eq("id", req.id);
  if (updErr) return { ok: false, message: updErr.message };

  if (parsed.data.decision === "approved") {
    const { error: ledErr } = await admin.from("petty_cash_ledger").insert({
      entry_type: "topup",
      amount: Number(req.requested_amount),
      request_id: null,
      actor_id: me.id,
      note: `Top-up approved (request ${req.id})`,
    });
    if (ledErr) return { ok: false, message: ledErr.message };
  }

  revalidatePath("/app/petty-cash");
  return { ok: true, message: "Saved." };
}

export async function listPendingTopups() {
  const me = await getCurrentProfile();
  if (!me || me.role !== "owner") return { ok: false, message: "Forbidden." } as const;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("petty_cash_topup_requests")
    .select(
      "id,created_at,requested_amount,status,owner_comment, office_manager:profiles!petty_cash_topup_requests_office_manager_id_fkey(full_name,email)",
    )
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return { ok: false, message: error.message } as const;
  return { ok: true, rows: (data ?? []) as unknown[] } as const;
}

export async function getPettyCashBalance() {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Not signed in." } as const;
  if (me.role === "employee") return { ok: false, message: "Forbidden." } as const;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("petty_cash_ledger")
    .select("amount");
  if (error) return { ok: false, message: error.message } as const;

  const balance = (data ?? []).reduce((s, r) => s + Number((r as { amount: number }).amount), 0);
  return { ok: true, balance } as const;
}

