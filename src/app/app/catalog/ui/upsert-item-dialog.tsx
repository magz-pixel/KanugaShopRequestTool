"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { upsertItem } from "@/lib/actions/items";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type ItemRow = {
  id: string;
  name: string;
  category: string;
  unit: string;
  unit_price: number;
};

const CATEGORIES = [
  "Parts sourcing",
  "Tools & workshop",
  "Consumables & chemicals",
  "Packaging & shipping",
  "Transport & fuel",
  "Repairs & maintenance",
  "Safety & PPE",
  "Cleaning & hygiene",
  "Office & admin",
  "IT & software",
  "Bank fees & charges",
  "Utilities",
  "Rent & premises",
  "Meals & staff welfare",
  "Marketing",
  "Customer goodwill",
] as const;
const UNITS = ["pcs", "kg", "liters"] as const;

export function UpsertItemDialog({
  trigger,
  item,
}: {
  trigger: React.ReactNode;
  item?: ItemRow;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const defaults = useMemo(
    () => ({
      id: item?.id ?? "",
      name: item?.name ?? "",
      category: item?.category ?? CATEGORIES[0],
      unit: item?.unit ?? UNITS[0],
      unit_price: item?.unit_price?.toString?.() ?? "",
    }),
    [item],
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger as never} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? "Edit item" : "Add item"}</DialogTitle>
          <DialogDescription>
            Keep names simple and consistent so staff can find items quickly.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          action={(fd) => {
            startTransition(async () => {
              const res = await upsertItem(fd);
              if (!res.ok) toast.error(res.message);
              else {
                toast.success(res.message);
                setOpen(false);
              }
            });
          }}
        >
          <input type="hidden" name="id" defaultValue={defaults.id} />

          <div className="space-y-2">
            <Label htmlFor="name">Item name</Label>
            <Input id="name" name="name" defaultValue={defaults.name} placeholder="e.g. Brake cleaner" required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select name="category" defaultValue={defaults.category}>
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
              <Label>Unit</Label>
              <Select name="unit" defaultValue={defaults.unit}>
                <SelectTrigger>
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  {UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="unit_price">Unit price (ZAR)</Label>
            <Input
              id="unit_price"
              name="unit_price"
              inputMode="decimal"
              defaultValue={defaults.unit_price}
              placeholder="e.g. 750"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              <Save className="mr-2 h-4 w-4" />
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

