import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Home() {
  return (
    <div className="flex min-h-[100svh] flex-col bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="flex items-center justify-center">
          <Image
            src="/kanuga-logo.png"
            alt="Kanuga Innovation & Trade Center"
            width={180}
            height={180}
            priority
            className="h-auto w-[160px]"
          />
        </div>

        <div className="mt-8 space-y-3 text-center">
          <h1 className="text-balance text-2xl font-semibold tracking-tight">
            ShopRequest
          </h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Mobile-first office purchase requests, approvals, and spending visibility
            for Kanuga Innovation &amp; Trade Center.
          </p>
        </div>

        <Card className="mt-8 bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Secure, role-based workflow
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Employees request office purchases with clear reasons and totals.</p>
              <p>Office managers review, owners approve, everything is logged.</p>
            </div>

            <Link href="/login" className="block">
              <Button className="w-full">
                Continue to login <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Kanuga Innovation &amp; Trade Center
        </p>
      </main>
    </div>
  );
}
