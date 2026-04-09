import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getReceiptSignedUrl } from "@/lib/supabase/receipt-url";
import { getCurrentProfile } from "@/lib/data/profile";
import { formatZar } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  RequestStatusBadge,
  isAwaitingReceiptReview,
} from "@/components/request-status-badge";
import { ReceiptUploader } from "./ui/receipt-uploader";
import { PaidOutButton } from "./ui/paid-out-button";
import { AcknowledgeFundsButton } from "./ui/acknowledge-funds-button";
import { ReceiptReviewActions } from "./ui/receipt-review-actions";

export const dynamic = "force-dynamic";

type RequestDetail = {
  id: string;
  requester_id: string;
  created_at: string;
  quantity: number;
  total_cost: number;
  status: string;
  reason: string;
  receipt_url: string | null;
  manager_comment: string | null;
  owner_comment: string | null;
  category: string;
  item_name: string;
  requester: { full_name: string | null; email: string };
};

type AuditRow = {
  id: string;
  action: string;
  from_status: string | null;
  to_status: string | null;
  comment: string | null;
  created_at: string;
  actor: { full_name: string | null; email: string } | null;
};

export default async function RequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createSupabaseServerClient();

  const { data: req } = await supabase
    .from("requests")
    .select(
      "id,requester_id,created_at,quantity,total_cost,status,reason,receipt_url, manager_comment, owner_comment, category, item_name, requester:profiles!requests_requester_id_fkey(full_name,email)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!req) redirect("/app/requests");

  const { data: auditData } = await supabase
    .from("request_audit")
    .select("id,action,from_status,to_status,comment,created_at, actor:profiles(full_name,email)")
    .eq("request_id", id)
    .order("created_at", { ascending: false });

  const request = req as unknown as RequestDetail;
  const audit = (auditData ?? []) as unknown as AuditRow[];

  const receiptPath = request.receipt_url;
  const receiptSignedUrl = receiptPath ? await getReceiptSignedUrl(receiptPath) : null;

  const requester = request.requester;
  const isRequester = request.requester_id === profile.id;
  const isManagerOrOwner =
    profile.role === "office_manager" || profile.role === "owner";
  const awaitingReceiptReview = isAwaitingReceiptReview(
    request.status,
    request.receipt_url,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Request</h1>
          <p className="text-sm text-muted-foreground">
            {request.category} · {request.item_name}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <RequestStatusBadge status={request.status} receiptUrl={request.receipt_url} />
          <div className="text-sm font-semibold tabular-nums">
            {formatZar(Number(request.total_cost))}
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <div className="text-xs text-muted-foreground">Quantity</div>
              <div className="font-medium">
                {request.quantity}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Requester</div>
              <div className="font-medium">
                {requester.full_name || requester.email}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Created</div>
              <div className="font-medium">
                {new Date(request.created_at).toLocaleString()}
              </div>
            </div>
          </div>

          <Separator />

          <div>
            <div className="text-xs text-muted-foreground">Reason</div>
            <div className="mt-1 whitespace-pre-wrap">{request.reason}</div>
          </div>

          {request.receipt_url ? (
            <>
              <Separator />
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">
                  Receipt{isManagerOrOwner ? " — confirm against the request, then close when satisfied" : ""}
                </div>
                {receiptSignedUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={receiptSignedUrl}
                    alt="Receipt"
                    className="max-h-[520px] w-full rounded-xl border border-border/70 object-contain bg-black/20"
                  />
                ) : (
                  <p className="rounded-xl border border-border/70 bg-muted/30 px-3 py-4 text-sm text-muted-foreground">
                    Preview unavailable. For managers and owners to see receipt images here, add{" "}
                    <code className="rounded bg-muted px-1 py-0.5 text-xs">SUPABASE_SERVICE_ROLE_KEY</code> to{" "}
                    <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.local</code> and restart the dev
                    server (server-only; never expose in the browser).
                  </p>
                )}
              </div>
            </>
          ) : null}

          <Separator />
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground">Next step</div>

              {request.status === "approved" ? (
                <PaidOutButton requestId={request.id} role={profile.role} status={request.status} />
              ) : request.status === "paid_out" && isRequester ? (
                <AcknowledgeFundsButton requestId={request.id} />
              ) : awaitingReceiptReview && isManagerOrOwner ? (
                <ReceiptReviewActions
                  requestId={request.id}
                  role={profile.role}
                  hasReceipt={Boolean(request.receipt_url)}
                />
              ) : null}
            </div>

            {request.status === "funds_received" && isRequester && !request.receipt_url ? (
              <>
                <div className="text-xs text-muted-foreground">
                  Upload a photo of the receipt (required before the request can be closed).
                </div>
                <ReceiptUploader requestId={request.id} />
              </>
            ) : awaitingReceiptReview && isRequester ? (
              <div className="text-xs text-muted-foreground">
                Receipt uploaded. An office manager or owner will verify it (approve &amp; close) or reject
                it so you can upload again.
              </div>
            ) : request.status === "paid_out" ? (
              <div className="text-xs text-muted-foreground">
                After you receive the funds, acknowledge receipt to unlock receipt upload.
              </div>
            ) : null}
          </div>

          {request.manager_comment ? (
            <>
              <Separator />
              <div>
                <div className="text-xs text-muted-foreground">Office manager comment</div>
                <div className="mt-1 whitespace-pre-wrap">
                  {request.manager_comment}
                </div>
              </div>
            </>
          ) : null}

          {request.owner_comment ? (
            <>
              <Separator />
              <div>
                <div className="text-xs text-muted-foreground">Owner comment</div>
                <div className="mt-1 whitespace-pre-wrap">
                  {request.owner_comment}
                </div>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {audit.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-border/70 bg-card/40 p-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium">
                    {a.action === "create"
                      ? "Created"
                      : a.action === "status_change"
                        ? `Status: ${a.from_status ?? "—"} → ${a.to_status ?? "—"}`
                        : a.action === "manager_comment"
                          ? "Manager comment"
                          : a.action === "owner_comment"
                            ? "Owner comment"
                            : a.action}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    By{" "}
                    <span className="text-foreground/90">
                      {a.actor?.full_name || a.actor?.email || "System"}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 text-xs text-muted-foreground">
                  {new Date(a.created_at).toLocaleString()}
                </div>
              </div>
              {a.comment ? (
                <div className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                  {a.comment}
                </div>
              ) : null}
            </div>
          ))}

          {audit.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No history yet.
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

