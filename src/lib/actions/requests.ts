"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { deleteReceiptStorageObject } from "@/lib/supabase/receipt-url";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const createSchema = z.object({
  category: z.string().min(2).max(60),
  item_name: z.string().min(2).max(120),
  quantity: z.coerce.number().finite().positive(),
  reason: z.string().min(3).max(500),
  total_cost: z.coerce.number().finite().min(0),
  receipt_url: z.string().optional(),
});

export async function createRequest(formData: FormData) {
  const parsed = createSchema.safeParse({
    category: formData.get("category"),
    item_name: formData.get("item_name"),
    quantity: formData.get("quantity"),
    reason: formData.get("reason"),
    total_cost: formData.get("total_cost"),
    receipt_url: (formData.get("receipt_url") as string | null) ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "Please fill the form correctly." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  // Initial flow: submitted -> pending_manager (office manager review)
  const { error } = await supabase.from("requests").insert({
    requester_id: user.id,
    category: parsed.data.category,
    item_name: parsed.data.item_name,
    quantity: parsed.data.quantity,
    reason: parsed.data.reason,
    total_cost: parsed.data.total_cost,
    status: "pending_manager",
    receipt_url: parsed.data.receipt_url ?? null,
  });

  if (error) return { ok: false, message: error.message };

  revalidatePath("/app");
  revalidatePath("/app/requests");
  return { ok: true, message: "Request submitted." };
}

const decisionSchema = z.object({
  request_id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  comment: z.string().max(500).optional(),
});

export async function managerDecision(formData: FormData) {
  const parsed = decisionSchema.safeParse({
    request_id: formData.get("request_id"),
    decision: formData.get("decision"),
    comment: (formData.get("comment") as string | null) ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "Invalid decision." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  const status = parsed.data.decision === "approved" ? "pending_owner" : "rejected";

  const { error } = await supabase
    .from("requests")
    .update({
      status,
      manager_id: user.id,
      manager_comment: parsed.data.comment ?? null,
      manager_approved_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.request_id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/app");
  revalidatePath("/app/approvals");
  revalidatePath("/app/requests");
  return { ok: true, message: "Saved." };
}

export async function ownerDecision(formData: FormData) {
  const parsed = decisionSchema.safeParse({
    request_id: formData.get("request_id"),
    decision: formData.get("decision"),
    comment: (formData.get("comment") as string | null) ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "Invalid decision." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  const status = parsed.data.decision;

  const { error } = await supabase
    .from("requests")
    .update({
      status,
      owner_id: user.id,
      owner_comment: parsed.data.comment ?? null,
      owner_approved_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.request_id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/app");
  revalidatePath("/app/approvals");
  revalidatePath("/app/requests");
  return { ok: true, message: "Saved." };
}

export async function attachReceiptToRequest({
  requestId,
  receiptPath,
}: {
  requestId: string;
  receiptPath: string;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  const { data: req } = await supabase
    .from("requests")
    .select("requester_id,status")
    .eq("id", requestId)
    .maybeSingle();

  const requesterId = (req as { requester_id?: string } | null)?.requester_id;
  const status = (req as { status?: string } | null)?.status ?? null;
  const isRequester = requesterId === user.id;
  if (!isRequester) return { ok: false, message: "Forbidden." };
  if (status !== "funds_received") {
    return { ok: false, message: "Receipt can be uploaded after funds are received." };
  }

  const { error } = await supabase
    .from("requests")
    .update({
      receipt_url: receiptPath,
      status: "receipt_submitted",
    })
    .eq("id", requestId);
  if (error) return { ok: false, message: error.message };

  revalidatePath(`/app/requests/${requestId}`);
  revalidatePath("/app/requests");
  return { ok: true, message: "Receipt uploaded." };
}

const payoutSchema = z.object({
  request_id: z.string().uuid(),
});

export async function markPaidOut(formData: FormData) {
  const parsed = payoutSchema.safeParse({
    request_id: formData.get("request_id"),
  });
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  // Only office manager can do payouts.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if ((profile as { role?: string } | null)?.role !== "office_manager") {
    return { ok: false, message: "Forbidden." };
  }

  // Fetch request and enforce it is approved.
  const { data: req, error: reqErr } = await supabase
    .from("requests")
    .select("id,status,total_cost")
    .eq("id", parsed.data.request_id)
    .maybeSingle();
  if (reqErr) return { ok: false, message: reqErr.message };
  if (!req) return { ok: false, message: "Request not found." };

  const r = req as unknown as { id: string; status: string; total_cost: number };
  if (r.status !== "approved") return { ok: false, message: "Only approved requests can be paid out." };

  // Write ledger entry (negative payout) and update request status.
  const amount = -Math.abs(Number(r.total_cost));

  const { error: ledErr } = await supabase.from("petty_cash_ledger").insert({
    entry_type: "payout",
    amount,
    request_id: r.id,
    actor_id: user.id,
    note: "Petty cash payout",
  });
  if (ledErr) return { ok: false, message: ledErr.message };

  const { error: updErr } = await supabase
    .from("requests")
    .update({ status: "paid_out" })
    .eq("id", r.id);
  if (updErr) return { ok: false, message: updErr.message };

  revalidatePath("/app");
  revalidatePath("/app/requests");
  revalidatePath("/app/approvals");
  revalidatePath("/app/petty-cash");
  return { ok: true, message: "Marked as paid out." };
}

const ackSchema = z.object({
  request_id: z.string().uuid(),
});

export async function acknowledgeFunds(formData: FormData) {
  const parsed = ackSchema.safeParse({
    request_id: formData.get("request_id"),
  });
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  const { data: req, error } = await supabase
    .from("requests")
    .select("id,status,requester_id")
    .eq("id", parsed.data.request_id)
    .maybeSingle();
  if (error) return { ok: false, message: error.message };
  if (!req) return { ok: false, message: "Request not found." };

  const r = req as unknown as { id: string; status: string; requester_id: string };
  if (r.requester_id !== user.id) return { ok: false, message: "Forbidden." };
  if (r.status !== "paid_out") return { ok: false, message: "Not ready to acknowledge yet." };

  const { error: updErr } = await supabase
    .from("requests")
    .update({ status: "funds_received" })
    .eq("id", r.id);
  if (updErr) return { ok: false, message: updErr.message };

  revalidatePath(`/app/requests/${r.id}`);
  revalidatePath("/app/requests");
  return { ok: true, message: "Funds received." };
}

export async function closeRequest(formData: FormData) {
  const parsed = ackSchema.safeParse({
    request_id: formData.get("request_id"),
  });
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const role = (profile as { role?: string } | null)?.role;
  if (role !== "office_manager" && role !== "owner") {
    return { ok: false, message: "Forbidden." };
  }

  const { data: req, error } = await supabase
    .from("requests")
    .select("id,status,receipt_url")
    .eq("id", parsed.data.request_id)
    .maybeSingle();
  if (error) return { ok: false, message: error.message };
  if (!req) return { ok: false, message: "Request not found." };

  const r = req as unknown as { id: string; status: string; receipt_url: string | null };
  const readyToVerifyClose =
    r.status === "receipt_submitted" ||
    (r.status === "funds_received" && Boolean(r.receipt_url));
  if (!readyToVerifyClose) {
    return {
      ok: false,
      message: "Approve & close is only available after a receipt is uploaded.",
    };
  }
  if (!r.receipt_url) return { ok: false, message: "Receipt required to close." };

  const { error: updErr } = await supabase
    .from("requests")
    .update({ status: "closed" })
    .eq("id", r.id);
  if (updErr) return { ok: false, message: updErr.message };

  revalidatePath(`/app/requests/${r.id}`);
  revalidatePath("/app/requests");
  return { ok: true, message: "Receipt verified and request closed." };
}

export async function rejectReceipt(formData: FormData) {
  const parsed = ackSchema.safeParse({
    request_id: formData.get("request_id"),
  });
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const role = (profile as { role?: string } | null)?.role;
  if (role !== "office_manager" && role !== "owner") {
    return { ok: false, message: "Forbidden." };
  }

  const { data: req, error } = await supabase
    .from("requests")
    .select("id,status,receipt_url")
    .eq("id", parsed.data.request_id)
    .maybeSingle();
  if (error) return { ok: false, message: error.message };
  if (!req) return { ok: false, message: "Request not found." };

  const r = req as unknown as { id: string; status: string; receipt_url: string | null };
  const canReject =
    r.status === "receipt_submitted" ||
    (r.status === "funds_received" && Boolean(r.receipt_url));
  if (!canReject || !r.receipt_url) {
    return { ok: false, message: "Nothing to reject, or receipt not in review." };
  }

  const path = r.receipt_url;
  await deleteReceiptStorageObject(path);

  const { error: updErr } = await supabase
    .from("requests")
    .update({
      receipt_url: null,
      status: "funds_received",
    })
    .eq("id", r.id);
  if (updErr) return { ok: false, message: updErr.message };

  revalidatePath(`/app/requests/${r.id}`);
  revalidatePath("/app/requests");
  return {
    ok: true,
    message: "Receipt rejected. The employee can upload a new receipt.",
  };
}

