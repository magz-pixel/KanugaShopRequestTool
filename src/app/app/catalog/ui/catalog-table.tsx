"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { deleteItem } from "@/lib/actions/items";
import { formatZar } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UpsertItemDialog, type ItemRow } from "./upsert-item-dialog";
import { Input } from "@/components/ui/input";

export function CatalogTable({ items }: { items: ItemRow[] }) {
  const [q, setQ] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return items;
    return items.filter((i) =>
      [i.name, i.category, i.unit].some((x) => x.toLowerCase().includes(query)),
    );
  }, [items, q]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search items..."
          className="max-w-sm"
        />
        <div className="text-xs text-muted-foreground">
          {filtered.length} item{filtered.length === 1 ? "" : "s"}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border/70">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden sm:table-cell">Category</TableHead>
              <TableHead className="hidden sm:table-cell">Unit</TableHead>
              <TableHead className="text-right">Unit price</TableHead>
              <TableHead className="w-[52px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">
                  <div className="flex flex-col">
                    <span>{item.name}</span>
                    <span className="text-xs text-muted-foreground sm:hidden">
                      {item.category} · {item.unit}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{item.category}</TableCell>
                <TableCell className="hidden sm:table-cell">{item.unit}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatZar(Number(item.unit_price))}
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center gap-1">
                    <UpsertItemDialog
                      item={item}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label="Edit item">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    />

                    <form
                      action={(fd) => {
                        startTransition(async () => {
                          const res = await deleteItem(fd);
                          if (!res.ok) toast.error(res.message);
                          else toast.success(res.message);
                        });
                      }}
                    >
                      <input type="hidden" name="id" value={item.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Delete item"
                        className="text-destructive hover:text-destructive"
                        disabled={pending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </form>
                  </div>
                </TableCell>
              </TableRow>
            ))}

            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                  No items match your search.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

