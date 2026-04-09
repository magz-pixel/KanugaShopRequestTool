"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { managerDecision, ownerDecision } from "@/lib/actions/requests";
import { formatZar } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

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

export function ApprovalCard({
  role,
  req,
}: {
  role: "office_manager" | "owner";
  req: PendingRow;
}) {
  const [pending, startTransition] = useTransition();
  const [comment, setComment] = useState("");

  const action = role === "office_manager" ? managerDecision : ownerDecision;

  function decide(decision: "approved" | "rejected") {
    const fd = new FormData();
    fd.set("request_id", req.id);
    fd.set("decision", decision);
    if (comment.trim()) fd.set("comment", comment.trim());

    startTransition(async () => {
      const res = await action(fd);
      if (!res.ok) toast.error(res.message);
      else toast.success(decision === "approved" ? "Approved." : "Rejected.");
      setComment("");
    });
  }

  return (
    <div className="rounded-xl border border-border/70 bg-card/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">
            {req.category} · {req.item_name}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Qty {req.quantity} · By{" "}
            <span className="text-foreground/90">
              {req.requester.full_name || req.requester.email}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-sm font-semibold tabular-nums">
            {formatZar(Number(req.total_cost))}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {new Date(req.created_at).toLocaleString()}
          </div>
        </div>
      </div>

      <div className="mt-3 line-clamp-2 text-xs text-muted-foreground">
        {req.reason}
      </div>

      <div className="mt-3">
        <Link
          href={`/app/requests/${req.id}`}
          className="text-xs text-primary underline underline-offset-4"
        >
          View details & history
        </Link>
      </div>

      <Separator className="my-4" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional comment…"
        />
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={() => decide("rejected")}
            disabled={pending}
          >
            <X className="mr-2 h-4 w-4" />
            Reject
          </Button>
          <Button
            type="button"
            className="flex-1"
            onClick={() => decide("approved")}
            disabled={pending}
          >
            <Check className="mr-2 h-4 w-4" />
            Approve
          </Button>
        </div>
      </div>
    </div>
  );
}

