"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";
import { closeRequest, rejectReceipt } from "@/lib/actions/requests";
import type { UserRole } from "@/lib/data/profile";
import { Button } from "@/components/ui/button";

export function ReceiptReviewActions({
  requestId,
  role,
  hasReceipt,
}: {
  requestId: string;
  role: UserRole;
  hasReceipt: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const canAct = role === "office_manager" || role === "owner";

  function onApproveClose() {
    const fd = new FormData();
    fd.set("request_id", requestId);
    startTransition(async () => {
      const res = await closeRequest(fd);
      if (!res.ok) toast.error(res.message);
      else {
        toast.success(res.message);
        router.refresh();
      }
    });
  }

  function onReject() {
    if (
      !window.confirm(
        "Reject this receipt? The employee will be asked to upload a new photo.",
      )
    ) {
      return;
    }
    const fd = new FormData();
    fd.set("request_id", requestId);
    startTransition(async () => {
      const res = await rejectReceipt(fd);
      if (!res.ok) toast.error(res.message);
      else {
        toast.success(res.message);
        router.refresh();
      }
    });
  }

  const disabled = pending || !canAct || !hasReceipt;

  return (
    <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
      <Button
        type="button"
        size="sm"
        variant="default"
        disabled={disabled}
        onClick={onApproveClose}
        title={
          !canAct
            ? "Only office managers and owners can verify receipts."
            : !hasReceipt
              ? "No receipt on file."
              : "Verify receipt matches the request and close"
        }
      >
        <CheckCircle2 className="mr-2 h-4 w-4" />
        Approve receipt and close
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="border-destructive/30 text-destructive hover:bg-destructive/10"
        disabled={disabled}
        onClick={onReject}
        title="Reject receipt"
      >
        <XCircle className="mr-2 h-4 w-4" />
        Reject receipt
      </Button>
    </div>
  );
}
