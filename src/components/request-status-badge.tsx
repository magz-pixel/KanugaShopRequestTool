import { Badge } from "@/components/ui/badge";

/** True when a receipt is uploaded and manager/owner should verify (or legacy DB row still `funds_received`). */
export function isAwaitingReceiptReview(
  status: string,
  receiptUrl: string | null | undefined,
): boolean {
  if (status === "receipt_submitted") return true;
  if (status === "funds_received" && Boolean(receiptUrl)) return true;
  return false;
}

export function RequestStatusBadge({
  status,
  receiptUrl,
}: {
  status: string;
  receiptUrl?: string | null;
}) {
  switch (status) {
    case "pending_manager":
      return <Badge variant="secondary">Pending manager</Badge>;
    case "pending_owner":
      return (
        <Badge className="bg-primary/15 text-primary border border-primary/30">
          Pending owner
        </Badge>
      );
    case "approved":
      return (
        <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          Approved
        </Badge>
      );
    case "paid_out":
      return (
        <Badge className="bg-sky-500/15 text-sky-300 border border-sky-500/30">
          Paid out
        </Badge>
      );
    case "funds_received":
      if (receiptUrl) {
        return (
          <Badge className="bg-violet-500/15 text-violet-200 border border-violet-500/35">
            Receipt — awaiting verification
          </Badge>
        );
      }
      return (
        <Badge className="bg-amber-500/15 text-amber-200 border border-amber-500/30">
          Employee funded
        </Badge>
      );
    case "receipt_submitted":
      return (
        <Badge className="bg-violet-500/15 text-violet-200 border border-violet-500/35">
          Receipt — awaiting verification
        </Badge>
      );
    case "closed":
      return (
        <Badge className="bg-muted text-foreground border border-border/70">Closed</Badge>
      );
    case "rejected":
      return (
        <Badge className="bg-destructive/15 text-destructive border border-destructive/30">
          Rejected
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}
