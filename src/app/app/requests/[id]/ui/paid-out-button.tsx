"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { markPaidOut } from "@/lib/actions/requests";
import type { UserRole } from "@/lib/data/profile";
import { Button } from "@/components/ui/button";

export function PaidOutButton({
  requestId,
  role,
  status,
}: {
  requestId: string;
  role: UserRole;
  status: string;
}) {
  const [pending, startTransition] = useTransition();

  const canPayout = role === "office_manager" && status === "approved";
  const disabled = pending || !canPayout;

  return (
    <Button
      type="button"
      size="sm"
      variant={canPayout ? "secondary" : "ghost"}
      disabled={disabled}
      onClick={() => {
        const fd = new FormData();
        fd.set("request_id", requestId);
        startTransition(async () => {
          const res = await markPaidOut(fd);
          if (!res.ok) toast.error(res.message);
          else toast.success(res.message);
        });
      }}
      title={
        !canPayout
          ? "Only office managers can pay out approved requests."
          : "Mark paid out"
      }
    >
      <Wallet className="mr-2 h-4 w-4" />
      Mark paid out
    </Button>
  );
}

