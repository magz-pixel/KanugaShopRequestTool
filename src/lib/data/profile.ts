import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

  return (data as Profile | null) ?? null;
});

