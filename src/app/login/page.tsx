import Image from "next/image";
import { LoginForm } from "./ui/login-form";

export default function LoginPage() {
  return (
    <div className="min-h-[100svh] bg-background">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10">
        <div className="flex items-center justify-center">
          <Image
            src="/kanuga-logo.png"
            alt="Kanuga Innovation & Trade Center"
            width={170}
            height={170}
            priority
            className="h-auto w-[150px]"
          />
        </div>

        <div className="mt-7 text-center">
          <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Use your email and password, or request a magic link.
          </p>
        </div>

        <div className="mt-8">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}

