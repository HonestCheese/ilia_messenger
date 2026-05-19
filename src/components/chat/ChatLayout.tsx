import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ConversationList } from "./ConversationList";
import { ChatWindow } from "./ChatWindow";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "./types";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export function ChatLayout() {
  const { user } = useAuth();
  const search = useSearch({ from: "/chat" });
  const nav = useNavigate();
  const selected = search.c;
  const [me, setMe] = useState<Profile | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data) setMe(data as Profile);
    });
  }, [user]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const showList = !isMobile || !selected;
  const showChat = !isMobile || !!selected;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {showList && (
        <aside className="flex h-full w-full flex-col border-r border-border md:w-[340px] md:shrink-0">
          <ConversationList me={me} selectedId={selected} onSelect={(id) => nav({ to: "/chat", search: { c: id } })} />
        </aside>
      )}
      {showChat && (
        <main className="flex h-full flex-1 flex-col bg-chat-bg">
          {isMobile && selected && (
            <div className="border-b border-border bg-card px-2 py-1">
              <Button variant="ghost" size="sm" onClick={() => nav({ to: "/chat", search: {} })}>
                <ArrowLeft className="size-4" /> Назад
              </Button>
            </div>
          )}
          {selected ? (
            <ChatWindow conversationId={selected} />
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <div className="text-center">
                <div className="text-lg font-medium">Выберите чат</div>
                <div className="text-sm text-muted-foreground">или начните новую беседу</div>
              </div>
            </div>
          )}
        </main>
      )}
    </div>
  );
}
