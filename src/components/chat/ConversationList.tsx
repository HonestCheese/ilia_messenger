import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Conversation, Profile } from "./types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LogOut, Megaphone, Plus, Search, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { NewChatDialog } from "./NewChatDialog";
import { formatDistanceToNowStrict } from "date-fns";
import { ru } from "date-fns/locale";

type ConvWithMeta = Conversation & {
  members: Profile[];
  lastMessage?: { content: string | null; attachment_type: string | null; created_at: string } | null;
};

export function ConversationList({
  me,
  selectedId,
  onSelect,
}: {
  me: Profile | null;
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  const { user, signOut } = useAuth();
  const [convs, setConvs] = useState<ConvWithMeta[]>([]);
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState(false);

  const load = async () => {
    if (!user) return;
    const { data: rows } = await supabase
      .from("conversations")
      .select("*")
      .order("last_message_at", { ascending: false });
    if (!rows) return;

    const enriched: ConvWithMeta[] = await Promise.all(
      (rows as Conversation[]).map(async (c) => {
        const { data: mem } = await supabase
          .from("conversation_members")
          .select("user_id")
          .eq("conversation_id", c.id);
        const ids = (mem || []).map((m) => m.user_id);
        const { data: profiles } = ids.length
          ? await supabase.from("profiles").select("*").in("id", ids)
          : { data: [] as Profile[] };
        const { data: lastMsg } = await supabase
          .from("messages")
          .select("content, attachment_type, created_at")
          .eq("conversation_id", c.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        return { ...c, members: (profiles || []) as Profile[], lastMessage: lastMsg };
      }),
    );
    setConvs(enriched);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("conv-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const display = (c: ConvWithMeta) => {
    if (c.type === "channel")
      return { name: c.name || "Канал", avatar: c.avatar_url, isGroup: false, isChannel: true };
    if (c.type === "group")
      return { name: c.name || "Группа", avatar: c.avatar_url, isGroup: true, isChannel: false };
    const other = c.members.find((m) => m.id !== user?.id) || c.members[0];
    return { name: other?.display_name || "Чат", avatar: other?.avatar_url, isGroup: false, isChannel: false };
  };

  const filtered = convs.filter((c) => {
    const d = display(c);
    return d.name.toLowerCase().includes(filter.toLowerCase());
  });

  return (
    <>
      <header className="flex items-center gap-2 border-b border-border bg-card px-3 py-3">
        <Avatar className="size-9">
          <AvatarImage src={me?.avatar_url || undefined} />
          <AvatarFallback>{(me?.display_name || "?").charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="flex-1 truncate">
          <div className="truncate text-sm font-semibold">{me?.display_name || "..."}</div>
          <div className="truncate text-xs text-muted-foreground">@{me?.username}</div>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} title="Новый чат">
          <Plus className="size-5" />
        </Button>
        <Button variant="ghost" size="icon" onClick={signOut} title="Выйти">
          <LogOut className="size-5" />
        </Button>
      </header>

      <div className="border-b border-border bg-card px-3 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Поиск"
            className="h-9 rounded-full bg-muted pl-8"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        {filtered.length === 0 && (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">
            Нет чатов. Нажмите «+», чтобы начать.
          </div>
        )}
        <ul>
          {filtered.map((c) => {
            const d = display(c);
            const last = c.lastMessage;
            const preview = last?.content || (last?.attachment_type ? "📎 Вложение" : "Нет сообщений");
            const time = last
              ? formatDistanceToNowStrict(new Date(last.created_at), { locale: ru, addSuffix: false })
              : "";
            return (
              <li key={c.id}>
                <button
                  onClick={() => onSelect(c.id)}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-sidebar-accent ${
                    selectedId === c.id ? "bg-sidebar-accent" : ""
                  }`}
                >
                  <Avatar className="size-12 shrink-0">
                    <AvatarImage src={d.avatar || undefined} />
                    <AvatarFallback className={d.isGroup || d.isChannel ? "bg-primary/20" : ""}>
                      {d.isChannel ? (
                        <Megaphone className="size-5" />
                      ) : d.isGroup ? (
                        <Users className="size-5" />
                      ) : (
                        d.name.charAt(0).toUpperCase()
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{d.name}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{time}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{preview}</div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </ScrollArea>

      <NewChatDialog open={open} onOpenChange={setOpen} onCreated={(id) => { setOpen(false); onSelect(id); load(); }} />
    </>
  );
}
