import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type UserRole = "employee" | "office_manager" | "owner";

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
};

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id,email,full_name,role")
    .eq("id", user.id)
    .maybeSingle();

  if (data) return data as Profile;

  // Fallback: if a Supabase DB trigger wasn't installed, the profile row might not exist.
  // When the service role is configured, we can safely bootstrap a minimal profile server-side.
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createSupabaseAdminClient();
      await admin.from("profiles").upsert(
        {
          id: user.id,
          email: user.email ?? "",
          full_name: null,
          role: "employee",
        },
        { onConflict: "id" },
      );

      const { data: created } = await supabase
        .from("profiles")
        .select("id,email,full_name,role")
        .eq("id", user.id)
        .maybeSingle();

      return (created as Profile | null) ?? null;
    } catch {
      // If admin isn't configured, just fall through.
    }
  }

  return null;
});

