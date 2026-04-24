"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/calendar",
].join(" ");

export function LoginForm() {
  const search = useSearchParams();
  const next = search.get("next") ?? "/dashboard";
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [googlePending, setGooglePending] = useState(false);

  function origin() {
    return (
      process.env.NEXT_PUBLIC_SITE_URL ??
      (typeof window !== "undefined" ? window.location.origin : "")
    );
  }

  function signInWithGoogle() {
    setGooglePending(true);
    const supabase = createClient();
    supabase.auth
      .signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin()}/auth/callback?next=${encodeURIComponent(next)}`,
          scopes: GOOGLE_SCOPES,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      })
      .catch((err) => {
        setGooglePending(false);
        setStatus("error");
        setErrorMsg(err.message ?? "Google sign-in failed");
      });
  }

  function submitMagic(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    startTransition(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${origin()}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) {
        setStatus("error");
        setErrorMsg(error.message);
        return;
      }
      setStatus("sent");
      setErrorMsg(null);
    });
  }

  if (status === "sent") {
    return (
      <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4">
        <p className="text-sm text-white">Check your email.</p>
        <p className="mt-1 text-xs text-white/50">
          We sent a sign-in link to {email}. Click it to continue.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-3">
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={googlePending}
        className={cn(
          "inline-flex items-center justify-center gap-3 rounded-xl",
          "border border-white/15 bg-white text-black",
          "py-2.5 text-sm font-medium hover:bg-white/90",
          "disabled:opacity-60 transition-colors",
        )}
      >
        {googlePending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            <GoogleG />
            Continue with Google
          </>
        )}
      </button>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-white/10" />
        <span className="text-[10px] uppercase tracking-[0.22em] text-white/30">
          or
        </span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      <form onSubmit={submitMagic} className="flex flex-col gap-3">
        <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 focus-within:border-white/25">
          <Mail className="h-4 w-4 text-white/40" />
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none"
          />
        </label>

        {errorMsg ? <p className="text-xs text-red-300">{errorMsg}</p> : null}

        <button
          type="submit"
          disabled={pending || !email.trim()}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-xl",
            "border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-white",
            "hover:bg-white/10 disabled:opacity-60 transition-colors",
          )}
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Send magic link"
          )}
        </button>
      </form>

      <p className="mt-1 text-center text-[11px] text-white/30">
        Google sign-in connects your inbox for drafts. Nothing is sent without your approval.
      </p>
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2.5 24 .5 14.7.5 6.7 5.8 2.8 13.5l7.8 6.1C12.4 14 17.8 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.5 24.5c0-1.5-.1-3-.4-4.5H24v8.5h12.7c-.5 2.9-2.2 5.4-4.7 7l7.5 5.8c4.4-4 6.9-10.1 6.9-16.8z"
      />
      <path
        fill="#FBBC05"
        d="M10.6 28.8A14.5 14.5 0 0 1 9.5 24c0-1.7.3-3.3.8-4.8l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.6 2.5 10.9l8.1-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 47.5c6.2 0 11.4-2 15.2-5.5l-7.5-5.8c-2.1 1.4-4.8 2.3-7.7 2.3-6.2 0-11.6-4.5-13.4-10.6l-8.1 6.1C6.7 42.2 14.7 47.5 24 47.5z"
      />
    </svg>
  );
}
