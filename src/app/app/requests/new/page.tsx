import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/data/profile";
import { RequestForm } from "./ui/request-form";

export const dynamic = "force-dynamic";

export default async function NewRequestPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">New request</h1>
        <p className="text-sm text-muted-foreground">
          Select a category, enter what you need, and explain why it’s needed.
        </p>
      </div>

      <RequestForm />
    </div>
  );
}

