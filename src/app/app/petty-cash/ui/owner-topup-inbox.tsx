"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { decideTopup } from "@/lib/actions/petty-cash";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatZar } from "@/lib/money";

type PendingTopup = {
  id: string;
  created_at: string;
  requested_amount: number;
  owner_comment: string | null;
  office_manager: { full_name: string | null; email: string } | null;
};

export function OwnerTopupInbox({ pending }: { pending: PendingTopup[] }) {
  const [isSubmitting, startTransition] = useTransition();
  const [commentById, setCommentById] = useState<Record<string, string>>({});

  const total = useMemo(
    () => pending.reduce((s, r) => s + Number(r.requested_amount), 0),
    [pending],
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between gap-3 text-base">
          <span>Top-up requests</span>
          <span className="text-sm font-medium tabular-nums">{formatZar(total)}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {pending.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No pending top-up requests.
          </div>
        ) : (
          pending.map((r) => {
            const who = r.office_manager?.full_name || r.office_manager?.email || "Office manager";
            const comment = commentById[r.id] ?? "";
            return (
              <div
                key={r.id}
                className="rounded-xl border border-border/70 bg-card/40 p-4 text-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium">{who}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleString()}
                    </div>
                    {r.owner_comment ? (
                      <div className="mt-2 text-xs text-muted-foreground">{r.owner_comment}</div>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right font-semibold tabular-nums">
                    {formatZar(Number(r.requested_amount))}
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Input
                    placeholder="Optional comment"
                    value={comment}
                    onChange={(e) =>
                      setCommentById((m) => ({ ...m, [r.id]: e.target.value }))
                    }
                  />

                  <div className="flex gap-2">
                    <form
                      action={(fd) => {
                        startTransition(async () => {
                          const res = await decideTopup(fd);
                          if (!res.ok) toast.error(res.message);
                          else toast.success(res.message);
                        });
                      }}
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="comment" value={comment} />
                      <input type="hidden" name="decision" value="rejected" />
                      <Button
                        type="submit"
                        variant="secondary"
                        disabled={isSubmitting}
                      >
                        <X className="mr-2 h-4 w-4" />
                        Reject
                      </Button>
                    </form>

                    <form
                      action={(fd) => {
                        startTransition(async () => {
                          const res = await decideTopup(fd);
                          if (!res.ok) toast.error(res.message);
                          else toast.success(res.message);
                        });
                      }}
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="comment" value={comment} />
                      <input type="hidden" name="decision" value="approved" />
                      <Button type="submit" disabled={isSubmitting}>
                        <Check className="mr-2 h-4 w-4" />
                        Approve
                      </Button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}

