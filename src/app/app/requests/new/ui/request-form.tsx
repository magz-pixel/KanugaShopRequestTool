"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Upload, Send } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { createRequest } from "@/lib/actions/requests";
import { formatZar } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CATEGORIES = [
  "Office supplies & stationery",
  "Printing & photocopying",
  "Groceries & staff welfare",
  "Cleaning & hygiene",
  "Utilities & airtime/data",
  "Transport & delivery",
  "Repairs & maintenance",
  "Safety & PPE",
  "IT & software subscriptions",
  "Bank fees & charges",
  "Marketing & advertising",
  "Training",
  "Licenses & compliance",
  "Customer goodwill",
  "Other",
] as const;

export function RequestForm() {
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);

  const [category, setCategory] = useState<string>(CATEGORIES[0] ?? "");
  const [itemName, setItemName] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("1");
  const [reason, setReason] = useState<string>("");
  const [totalCost, setTotalCost] = useState<string>("");
  const [receiptUrl, setReceiptUrl] = useState<string>("");

  const effectiveTotal = useMemo(() => {
    const manual = Number(totalCost);
    if (Number.isFinite(manual) && manual >= 0) return manual;
    return 0;
  }, [totalCost]);

  async function onUpload(file: File) {
    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;

      const { error } = await supabase.storage
        .from("receipts")
        .upload(path, file, { upsert: false, contentType: file.type });

      if (error) throw error;
      setReceiptUrl(path);
      toast.success("Receipt uploaded.");
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message: unknown }).message)
          : "Upload failed.";
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Request details</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-5"
          action={(fd) => {
            startTransition(async () => {
              fd.set("category", category);
              fd.set("item_name", itemName);
              if (receiptUrl) fd.set("receipt_url", receiptUrl);
              const res = await createRequest(fd);
              if (!res.ok) toast.error(res.message);
              else {
                toast.success(res.message);
                window.location.href = "/app/requests";
              }
            });
          }}
        >
          <div className="space-y-2">
            <Label>Category</Label>
            <Select
              name="category"
              value={category}
              onValueChange={(v) => setCategory(v ?? "")}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="item_name">What do you need to buy?</Label>
            <Input
              id="item_name"
              name="item_name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Brake pads for Toyota Hilux (front)"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                name="quantity"
                inputMode="decimal"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="total_cost">Total cost (ZAR)</Label>
              <Input
                id="total_cost"
                name="total_cost"
                inputMode="decimal"
                value={totalCost}
                onChange={(e) => setTotalCost(e.target.value)}
                placeholder="e.g. 1250.00"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Reason</Label>
            <Textarea
              id="reason"
              name="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="What is this needed for?"
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Receipt photo (optional)</Label>
            <div className="flex items-center gap-3">
              <Input
                type="file"
                accept="image/*"
                disabled={uploading || pending}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onUpload(f);
                }}
              />
              <Button type="button" variant="secondary" disabled>
                <Upload className="mr-2 h-4 w-4" />
                {receiptUrl ? "Uploaded" : "Upload"}
              </Button>
            </div>
            {receiptUrl ? (
              <div className="text-xs text-muted-foreground">
                Stored as <span className="text-foreground/90">{receiptUrl}</span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="text-sm text-muted-foreground">
              Total: <span className="text-foreground">{formatZar(effectiveTotal)}</span>
            </div>
            <Button type="submit" disabled={pending || uploading || !category || !itemName.trim()}>
              <Send className="mr-2 h-4 w-4" />
              Submit
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

