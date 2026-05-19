import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Conversation, Message, Profile } from "./types";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MessageInput } from "./MessageInput";
import { ManageAdminsDialog } from "./ManageAdminsDialog";
import { Megaphone, Settings, Users } from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";
import { ru } from "date-fns/locale";

export function ChatWindow({ conversationId }: { conversationId: string }) {
  const { user } = useAuth();
  const [conv, setConv] = useState<Conversation | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [adminIds, setAdminIds] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Message[]>([]);
  const [manageOpen, setManageOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: c } = await supabase.from("conversations").select("*").eq("id", conversationId).maybeSingle();
      if (!active) return;
      setConv(c as Conversation | null);
      const { data: mem } = await supabase
        .from("conversation_members")
        .select("user_id, is_admin")
        .eq("conversation_id", conversationId);
      const ids = (mem || []).map((m) => m.user_id);
      setAdminIds(new Set((mem || []).filter((m) => m.is_admin).map((m) => m.user_id)));
      const { data: profs } = ids.length ? await supabase.from("profiles").select("*").in("id", ids) : { data: [] };
      if (!active) return;
      setMembers((profs || []) as Profile[]);
      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(200);
      if (!active) return;
      setMessages((msgs || []) as Message[]);
    })();

    const ch = supabase
      .channel(`conv-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          setMessages((prev) =>
            prev.some((m) => m.id === (payload.new as Message).id) ? prev : [...prev, payload.new as Message],
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => setMessages((prev) => prev.filter((m) => m.id !== (payload.old as Message).id)),
      )
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, [conversationId, manageOpen]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const isChannel = conv?.type === "channel";
  const isAdmin = !!user && adminIds.has(user.id);
  const canPost = !isChannel || isAdmin;

  const title =
    conv?.type === "group" || isChannel
      ? conv?.name || (isChannel ? "Канал" : "Группа")
      : members.find((m) => m.id !== user?.id)?.display_name || "Чат";
  const subtitle = isChannel
    ? `${members.length} подписчиков · ${adminIds.size} админ.`
    : conv?.type === "group"
      ? `${members.length} участников`
      : "@" + (members.find((m) => m.id !== user?.id)?.username || "");
  const headAvatar =
    conv?.type === "group" || isChannel ? conv?.avatar_url : members.find((m) => m.id !== user?.id)?.avatar_url;

  const memberMap = new Map(members.map((m) => [m.id, m]));

  // Group messages by day
  const groups: { date: string; msgs: Message[] }[] = [];
  for (const m of messages) {
    const d = new Date(m.created_at);
    const key = isToday(d) ? "Сегодня" : isYesterday(d) ? "Вчера" : format(d, "d MMMM yyyy", { locale: ru });
    const last = groups[groups.length - 1];
    if (last && last.date === key) last.msgs.push(m);
    else groups.push({ date: key, msgs: [m] });
  }

  return (
    <>
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-2.5">
        <Avatar className="size-10">
          <AvatarImage src={headAvatar || undefined} />
          <AvatarFallback>
            {isChannel ? (
              <Megaphone className="size-5" />
            ) : conv?.type === "group" ? (
              <Users className="size-5" />
            ) : (
              title.charAt(0).toUpperCase()
            )}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{title}</div>
          <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
        </div>
        {isChannel && isAdmin && (
          <Button variant="ghost" size="icon" title="Управление админами" onClick={() => setManageOpen(true)}>
            <Settings className="size-5" />
          </Button>
        )}
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-1 px-3 py-4">
          {groups.map((g, gi) => (
            <div key={gi} className="flex flex-col gap-1">
              <div className="my-2 flex justify-center">
                <span className="rounded-full bg-card/80 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">
                  {g.date}
                </span>
              </div>
              {g.msgs.map((m, i) => {
                const mine = m.sender_id === user?.id;
                const sender = memberMap.get(m.sender_id);
                const prev = g.msgs[i - 1];
                const showName =
                  (conv?.type === "group" || isChannel) && !mine && (!prev || prev.sender_id !== m.sender_id);
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[78%] rounded-2xl px-3 py-1.5 shadow-sm ${
                        mine
                          ? "rounded-br-md bg-bubble-out text-foreground"
                          : "rounded-bl-md bg-bubble-in text-foreground"
                      }`}
                    >
                      {showName && (
                        <div className="mb-0.5 text-xs font-semibold text-primary">
                          {sender?.display_name || "Пользователь"}
                        </div>
                      )}
                      {m.attachment_url && m.attachment_type?.startsWith("image/") && (
                        <a href={m.attachment_url} target="_blank" rel="noreferrer">
                          <img
                            src={m.attachment_url}
                            alt={m.attachment_name || ""}
                            className="mb-1 max-h-80 rounded-lg object-cover"
                          />
                        </a>
                      )}
                      {m.attachment_url && !m.attachment_type?.startsWith("image/") && (
                        <a
                          href={m.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mb-1 flex items-center gap-2 rounded-lg bg-background/40 px-2 py-1.5 text-sm hover:bg-background/60"
                        >
                          📎 <span className="truncate">{m.attachment_name || "Файл"}</span>
                        </a>
                      )}
                      {m.content && <div className="whitespace-pre-wrap break-words text-sm">{m.content}</div>}
                      <div className="mt-0.5 text-right text-[10px] text-muted-foreground">
                        {format(new Date(m.created_at), "HH:mm")}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          {messages.length === 0 && (
            <div className="py-20 text-center text-sm text-muted-foreground">Сообщений пока нет</div>
          )}
        </div>
      </div>

      {canPost ? (
        <MessageInput conversationId={conversationId} />
      ) : (
        <div className="border-t border-border bg-card px-4 py-3 text-center text-xs text-muted-foreground">
          В этом канале писать могут только администраторы
        </div>
      )}
      {isChannel && (
        <ManageAdminsDialog open={manageOpen} onOpenChange={setManageOpen} conversationId={conversationId} />
      )}
    </>
  );
}
