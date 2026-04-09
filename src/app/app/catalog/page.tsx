import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/data/profile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CatalogTable } from "./ui/catalog-table";
import { UpsertItemDialog, type ItemRow } from "./ui/upsert-item-dialog";

export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "owner") redirect("/app");

  const supabase = await createSupabaseServerClient();
  const { data: items } = await supabase
    .from("items")
    .select("id,name,category,unit,unit_price,created_at")
    .order("category", { ascending: true })
    .order("name", { ascending: true });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Supplies Catalog</h1>
          <p className="text-sm text-muted-foreground">
            Manage items employees can request.
          </p>
        </div>

        <UpsertItemDialog
          trigger={
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add item
            </Button>
          }
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Items</CardTitle>
        </CardHeader>
        <CardContent>
          <CatalogTable
            items={
              (items ?? []).map((i) => ({
                id: i.id as string,
                name: i.name as string,
                category: i.category as string,
                unit: i.unit as string,
                unit_price: Number(i.unit_price),
              })) satisfies ItemRow[]
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}

