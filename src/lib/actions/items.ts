"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const itemSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(120),
  category: z.string().min(2).max(60),
  unit: z.string().min(1).max(20),
  unit_price: z.coerce.number().finite().min(0),
});

export async function upsertItem(formData: FormData) {
  const parsed = itemSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    category: formData.get("category"),
    unit: formData.get("unit"),
    unit_price: formData.get("unit_price"),
  });
  if (!parsed.success) return { ok: false, message: "Please fill all fields correctly." };

  const supabase = await createSupabaseServerClient();
  const { id, ...rest } = parsed.data;

  const { error } = await supabase.from("items").upsert(
    id
      ? { id, ...rest }
      : rest,
  );
  if (error) return { ok: false, message: error.message };

  revalidatePath("/app/catalog");
  return { ok: true, message: "Saved." };
}

export async function deleteItem(formData: FormData) {
  const id = formData.get("id");
  if (typeof id !== "string") return { ok: false, message: "Missing item id." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/app/catalog");
  return { ok: true, message: "Deleted." };
}

