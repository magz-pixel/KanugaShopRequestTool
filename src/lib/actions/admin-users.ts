"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentProfile } from "@/lib/data/profile";

const inviteSchema = z.object({
  email: z.string().email(),
  full_name: z.string().min(2).max(120).optional(),
  role: z.enum(["employee", "office_manager", "owner"]),
});

export async function inviteUser(formData: FormData) {
  const me = await getCurrentProfile();
  if (!me || me.role !== "owner") return { ok: false, message: "Forbidden." };

  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    full_name: (formData.get("full_name") as string | null) ?? undefined,
    role: formData.get("role"),
  });
  if (!parsed.success) return { ok: false, message: "Invalid input." };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(
    parsed.data.email,
    {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/auth/callback`,
      data: { full_name: parsed.data.full_name ?? "" },
    },
  );
  if (error) return { ok: false, message: error.message };

  if (data.user?.id) {
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("profiles")
      .update({
        role: parsed.data.role,
        full_name: parsed.data.full_name ?? null,
        email: parsed.data.email,
      })
      .eq("id", data.user.id);
  }

  revalidatePath("/app/admin/users");
  return { ok: true, message: "Invite sent." };
}

const updateSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["employee", "office_manager", "owner"]),
  full_name: z.string().min(2).max(120).optional(),
});

export async function updateUserRole(formData: FormData) {
  const me = await getCurrentProfile();
  if (!me || me.role !== "owner") return { ok: false, message: "Forbidden." };

  const parsed = updateSchema.safeParse({
    id: formData.get("id"),
    role: formData.get("role"),
    full_name: (formData.get("full_name") as string | null) ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "Invalid input." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      role: parsed.data.role,
      full_name: parsed.data.full_name ?? null,
    })
    .eq("id", parsed.data.id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/app/admin/users");
  return { ok: true, message: "Saved." };
}

