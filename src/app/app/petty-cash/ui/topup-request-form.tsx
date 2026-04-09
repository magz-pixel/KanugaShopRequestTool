"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { requestTopup } from "@/lib/actions/petty-cash";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function PettyCashTopupRequestForm() {
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Request a top-up</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          action={(fd) => {
            startTransition(async () => {
              const res = await requestTopup(fd);
              if (!res.ok) toast.error(res.message);
              else {
                toast.success(res.message);
                setAmount("");
                setNote("");
              }
            });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="requested_amount">Amount (ZAR)</Label>
              <Input
                id="requested_amount"
                name="requested_amount"
                inputMode="decimal"
                placeholder="e.g. 2000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Note (optional)</Label>
              <Textarea
                id="note"
                name="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What is this top-up for?"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              <Plus className="mr-2 h-4 w-4" />
              Send request
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

