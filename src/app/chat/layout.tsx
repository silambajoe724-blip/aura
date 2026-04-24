"use client";

import { useState } from "react";
import { ChatSidebar } from "@/components/ChatSidebar";
import { usePathname } from "next/navigation";

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const currentId = pathname.startsWith("/chat/")
    ? pathname.split("/chat/")[1]
    : undefined;

  return (
    <div className="flex h-screen overflow-hidden">
      <ChatSidebar
        currentId={currentId}
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
      />
      <main className="flex-1 flex flex-col min-w-0">{children}</main>
    </div>
  );
}
