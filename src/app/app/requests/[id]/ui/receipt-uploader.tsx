"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Upload } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { attachReceiptToRequest } from "@/lib/actions/requests";
import { Button } from "@/components/ui/button";

export function ReceiptUploader({
  requestId,
  disabled,
}: {
  requestId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  function openPicker() {
    fileRef.current?.click();
  }

  async function onFileSelected(file: File) {
    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;

      const { error } = await supabase.storage
        .from("receipts")
        .upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;

      const res = await attachReceiptToRequest({
        requestId,
        receiptPath: path,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message: unknown }).message)
          : "Upload failed.";
      toast.error(msg);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const isDisabled = disabled || uploading;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Attach a clear photo of the receipt. The office manager or owner will review it and close the
        request when satisfied.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={isDisabled}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFileSelected(f);
        }}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="default"
          disabled={isDisabled}
          onClick={() => openPicker()}
        >
          {uploading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Uploading…
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              Choose receipt photo
            </>
          )}
        </Button>
        <span className="text-xs text-muted-foreground">Opens camera or gallery on your device.</span>
      </div>
    </div>
  );
}
