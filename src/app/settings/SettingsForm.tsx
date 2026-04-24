"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, LogOut, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MODELS } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  profile: { full_name: string | null } | null;
  preferences: {
    default_model: string;
    custom_instructions: string | null;
  } | null;
  userEmail: string;
}

export function SettingsForm({ profile, preferences, userEmail }: Props) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [defaultModel, setDefaultModel] = useState(
    preferences?.default_model ?? "claude-3-5-sonnet-latest",
  );
  const [customInstructions, setCustomInstructions] = useState(
    preferences?.custom_instructions ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await Promise.all([
      supabase
        .from("profiles")
        .update({ full_name: fullName || null })
        .eq("id", user.id),
      supabase.from("user_preferences").upsert({
        user_id: user.id,
        default_model: defaultModel,
        custom_instructions: customInstructions || null,
        updated_at: new Date().toISOString(),
      }),
    ]);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8">
      <button
        onClick={() => router.push("/chat")}
        className="flex items-center gap-2 text-sm text-white/50 hover:text-white/70 transition-colors w-fit"
      >
        <ArrowLeft className="h-4 w-4" /> Back to chat
      </button>

      {/* Profile */}
      <section className="glass rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Profile</h2>
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-white/50 mb-1 block">Email</label>
            <p className="text-sm text-white/70">{userEmail}</p>
          </div>
          <div>
            <label className="text-xs text-white/50 mb-1 block">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white focus:outline-none focus:border-white/25"
              placeholder="Your name"
            />
          </div>
        </div>
      </section>

      {/* Default Model */}
      <section className="glass rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Default Model</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setDefaultModel(m.id)}
              className={cn(
                "flex flex-col gap-0.5 rounded-xl p-3.5 text-left transition-colors border",
                m.id === defaultModel
                  ? "border-blue-500/40 bg-blue-600/10 text-white"
                  : "border-white/8 text-white/60 hover:bg-white/5",
              )}
            >
              <span className="text-sm font-medium">{m.label}</span>
              <span className="text-xs text-white/40">{m.description}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Custom Instructions */}
      <section className="glass rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-2">
          Custom Instructions
        </h2>
        <p className="text-xs text-white/40 mb-4">
          Nexus will follow these instructions in every conversation.
        </p>
        <textarea
          value={customInstructions}
          onChange={(e) => setCustomInstructions(e.target.value)}
          rows={5}
          className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/25 resize-none"
          placeholder="e.g., Always respond in a casual tone. Prefer Python over JavaScript. Include code examples whenever possible."
        />
      </section>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className={cn(
            "flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition-colors",
            saved
              ? "bg-green-600/20 text-green-400 border border-green-500/30"
              : "bg-blue-600 text-white hover:bg-blue-500",
          )}
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saved ? (
            "Saved!"
          ) : (
            <>
              <Save className="h-4 w-4" /> Save
            </>
          )}
        </button>
      </div>
    </div>
  );
}
