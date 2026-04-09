import Link from "next/link";
import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { getCurrentProfile } from "@/lib/data/profile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function OwnerToolsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "owner") redirect("/app");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Owner tools</h1>
        <p className="text-sm text-muted-foreground">
          Exports and administrative actions.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Export</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row">
          <Link href="/app/export/requests.csv" className="block">
            <Button variant="secondary">
              <Download className="mr-2 h-4 w-4" />
              Download requests CSV
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

