import { ChatView } from "@/components/ChatView";

export const metadata = {
  title: "Chat · Nexus",
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ChatView conversationId={id} />;
}
