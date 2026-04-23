import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { LoginForm } from "./LoginForm";

export const metadata = {
  title: "Sign in · Aura",
};

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-16">
      <div className="mb-10 flex items-center justify-center">
        <Logo />
      </div>
      <div className="glass-strong aura-ring rounded-3xl p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Welcome to Aura
        </h1>
        <p className="mt-1.5 text-sm text-white/55">
          Sign in to start delegating the admin.
        </p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
      <p className="mt-8 text-center text-xs text-white/30">
        By continuing you agree to let Aura act on your behalf — with your
        explicit approval for every external action.
      </p>
    </div>
  );
}
