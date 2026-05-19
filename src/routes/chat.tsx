import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { ChatLayout } from "@/components/chat/ChatLayout";

export const Route = createFileRoute("/chat")({
  validateSearch: (s: Record<string, unknown>) => ({ c: typeof s.c === "string" ? s.c : undefined }),
  component: ChatPage,
});

function ChatPage() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) nav({ to: "/auth" });
    else setReady(true);
  }, [user, loading, nav]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-muted-foreground">Загрузка...</div>
      </div>
    );
  }
  return <ChatLayout />;
}
