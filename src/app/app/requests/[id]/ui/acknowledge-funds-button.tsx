"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HandCoins } from "lucide-react";
import { acknowledgeFunds } from "@/lib/actions/requests";
import { Button } from "@/components/ui/button";

export function AcknowledgeFundsButton({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      disabled={pending}
      onClick={() => {
        const fd = new FormData();
        fd.set("request_id", requestId);
        startTransition(async () => {
          const res = await acknowledgeFunds(fd);
          if (!res.ok) toast.error(res.message);
          else {
            toast.success(res.message);
            router.refresh();
          }
        });
      }}
    >
      <HandCoins className="mr-2 h-4 w-4" />
      I received the funds
    </Button>
  );
}

