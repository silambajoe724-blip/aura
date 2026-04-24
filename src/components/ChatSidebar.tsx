"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  MessageSquare,
  Pin,
  Trash2,
  Search,
  Settings,
  PanelLeftClose,
  PanelLeft,
} from "lucide-react";
import { Logo } from "./Logo";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/lib/types";

interface Props {
  currentId?: string;
  collapsed: boolean;
  onToggle: () => void;
}

export function ChatSidebar({ currentId, collapsed, onToggle }: Props) {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 5000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  async function createConversation() {
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      const conv = await res.json();
      setConversations((prev) => [conv, ...prev]);
      router.push(`/chat/${conv.id}`);
    }
  }

  async function deleteConversation(id: string) {
    await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (currentId === id) router.push("/chat");
  }

  async function togglePin(conv: Conversation) {
    const res = await fetch(`/api/conversations/${conv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !conv.pinned }),
    });
    if (res.ok) {
      setConversations((prev) =>
        prev.map((c) => (c.id === conv.id ? { ...c, pinned: !c.pinned } : c)),
      );
    }
  }

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase()),
  );

  const grouped = {
    pinned: filtered.filter((c) => c.pinned),
    today: filtered.filter((c) => {
      if (c.pinned) return false;
      const d = new Date(c.updated_at);
      const now = new Date();
      return d.toDateString() === now.toDateString();
    }),
    older: filtered.filter((c) => {
      if (c.pinned) return false;
      const d = new Date(c.updated_at);
      const now = new Date();
      return d.toDateString() !== now.toDateString();
    }),
  };

  if (collapsed) {
    return (
      <div className="flex flex-col items-center py-4 gap-3 w-14 border-r border-white/5 bg-black/20">
        <button onClick={onToggle} className="p-2 text-white/40 hover:text-white/70 transition-colors">
          <PanelLeft className="h-5 w-5" />
        </button>
        <button onClick={createConversation} className="p-2 text-white/40 hover:text-white/70 transition-colors">
          <Plus className="h-5 w-5" />
        </button>
      </div>
    );
  }

  return (
    <aside className="flex flex-col w-[280px] border-r border-white/5 bg-black/20 h-full">
      <div className="flex items-center justify-between px-4 py-4">
        <Logo size="sm" />
        <button
          onClick={onToggle}
          className="p-1.5 text-white/40 hover:text-white/70 transition-colors rounded-lg hover:bg-white/5"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 mb-2">
        <button
          onClick={createConversation}
          className={cn(
            "w-full flex items-center gap-2 rounded-xl px-3 py-2.5",
            "bg-white/5 border border-white/8 text-white/80 text-sm",
            "hover:bg-white/10 hover:text-white transition-colors",
          )}
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      <div className="px-3 mb-2">
        <label className="flex items-center gap-2 rounded-lg bg-white/3 px-2.5 py-1.5 border border-white/5">
          <Search className="h-3.5 w-3.5 text-white/30" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="flex-1 bg-transparent text-xs text-white placeholder:text-white/30 focus:outline-none"
          />
        </label>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4">
        {loading && conversations.length === 0 && (
          <p className="text-center text-xs text-white/30 mt-8">Loading...</p>
        )}

        {grouped.pinned.length > 0 && (
          <SectionLabel label="Pinned" />
        )}
        {grouped.pinned.map((c) => (
          <ConvItem
            key={c.id}
            conv={c}
            active={c.id === currentId}
            onSelect={() => router.push(`/chat/${c.id}`)}
            onDelete={() => deleteConversation(c.id)}
            onPin={() => togglePin(c)}
          />
        ))}

        {grouped.today.length > 0 && <SectionLabel label="Today" />}
        {grouped.today.map((c) => (
          <ConvItem
            key={c.id}
            conv={c}
            active={c.id === currentId}
            onSelect={() => router.push(`/chat/${c.id}`)}
            onDelete={() => deleteConversation(c.id)}
            onPin={() => togglePin(c)}
          />
        ))}

        {grouped.older.length > 0 && <SectionLabel label="Previous" />}
        {grouped.older.map((c) => (
          <ConvItem
            key={c.id}
            conv={c}
            active={c.id === currentId}
            onSelect={() => router.push(`/chat/${c.id}`)}
            onDelete={() => deleteConversation(c.id)}
            onPin={() => togglePin(c)}
          />
        ))}

        {!loading && conversations.length === 0 && (
          <p className="text-center text-xs text-white/30 mt-8">No conversations yet</p>
        )}
      </nav>

      <div className="border-t border-white/5 px-3 py-3">
        <button
          onClick={() => router.push("/settings")}
          className="flex items-center gap-2 w-full rounded-lg px-3 py-2 text-sm text-white/50 hover:text-white/70 hover:bg-white/5 transition-colors"
        >
          <Settings className="h-4 w-4" />
          Settings
        </button>
      </div>
    </aside>
  );
}

function SectionLabel({ label }: { label: string }) {
  return (
    <p className="px-2 pt-4 pb-1 text-[10px] uppercase tracking-widest text-white/25 font-medium">
      {label}
    </p>
  );
}

function ConvItem({
  conv,
  active,
  onSelect,
  onDelete,
  onPin,
}: {
  conv: Conversation;
  active: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onPin: () => void;
}) {
  const [hover, setHover] = useState(false);

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={cn(
        "group flex items-center gap-2 rounded-lg px-2.5 py-2 cursor-pointer transition-colors",
        active
          ? "bg-white/8 text-white"
          : "text-white/60 hover:bg-white/4 hover:text-white/80",
      )}
      onClick={onSelect}
    >
      <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-50" />
      <span className="flex-1 truncate text-sm">{conv.title}</span>
      {(hover || active) && (
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPin();
            }}
            className={cn(
              "p-1 rounded transition-colors",
              conv.pinned ? "text-blue-400" : "text-white/30 hover:text-white/60",
            )}
          >
            <Pin className="h-3 w-3" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-1 rounded text-white/30 hover:text-red-400 transition-colors"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
