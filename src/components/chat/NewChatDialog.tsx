import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { Profile } from "./types";
import { Check } from "lucide-react";
import { toast } from "sonner";

export function NewChatDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (conversationId: string) => void;
}) {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [groupName, setGroupName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setQ(""); setResults([]); setPicked(new Set()); setGroupName("");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
        .neq("id", user?.id || "")
        .limit(30);
      setResults((data || []) as Profile[]);
    }, 200);
    return () => clearTimeout(t);
  }, [q, open, user?.id]);

  const togglePick = (id: string) => {
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const startDirect = async (other: Profile) => {
    if (!user) return;
    setBusy(true);
    try {
      // Find existing direct
      const { data: mine } = await supabase
        .from("conversation_members")
        .select("conversation_id")
        .eq("user_id", user.id);
      const ids = (mine || []).map((r) => r.conversation_id);
      let existing: string | null = null;
      if (ids.length) {
        const { data: theirs } = await supabase
          .from("conversation_members")
          .select("conversation_id, conversations!inner(type)")
          .eq("user_id", other.id)
          .in("conversation_id", ids);
        const direct = (theirs || []).find((r: any) => r.conversations?.type === "direct");
        if (direct) existing = direct.conversation_id;
      }
      if (existing) { onCreated(existing); return; }

      const { data: c, error } = await supabase
        .from("conversations")
        .insert({ type: "direct", created_by: user.id })
        .select()
        .single();
      if (error) throw error;
      const { error: mErr } = await supabase.from("conversation_members").insert([
        { conversation_id: c.id, user_id: user.id },
        { conversation_id: c.id, user_id: other.id },
      ]);
      if (mErr) throw mErr;
      onCreated(c.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const createGroup = async () => {
    if (!user) return;
    if (picked.size < 1) { toast.error("Выберите хотя бы одного участника"); return; }
    if (!groupName.trim()) { toast.error("Введите название"); return; }
    setBusy(true);
    try {
      const { data: c, error } = await supabase
        .from("conversations")
        .insert({ type: "group", name: groupName.trim(), created_by: user.id })
        .select()
        .single();
      if (error) throw error;
      const members = [user.id, ...Array.from(picked)].map((uid) => ({ conversation_id: c.id, user_id: uid }));
      const { error: mErr } = await supabase.from("conversation_members").insert(members);
      if (mErr) throw mErr;
      onCreated(c.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Новый чат</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="direct">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="direct">Личный</TabsTrigger>
            <TabsTrigger value="group">Группа</TabsTrigger>
          </TabsList>

          <TabsContent value="direct" className="space-y-3 pt-3">
            <Input placeholder="Поиск по имени или @username" value={q} onChange={(e) => setQ(e.target.value)} />
            <ScrollArea className="h-72">
              <ul className="space-y-1">
                {results.map((p) => (
                  <li key={p.id}>
                    <button
                      disabled={busy}
                      onClick={() => startDirect(p)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent disabled:opacity-50"
                    >
                      <Avatar className="size-9">
                        <AvatarImage src={p.avatar_url || undefined} />
                        <AvatarFallback>{p.display_name.charAt(0).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 text-left">
                        <div className="truncate text-sm font-medium">{p.display_name}</div>
                        <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
                      </div>
                    </button>
                  </li>
                ))}
                {results.length === 0 && (
                  <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                    {q ? "Ничего не найдено" : "Начните вводить для поиска"}
                  </li>
                )}
              </ul>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="group" className="space-y-3 pt-3">
            <Input placeholder="Название группы" value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            <Input placeholder="Поиск участников" value={q} onChange={(e) => setQ(e.target.value)} />
            <ScrollArea className="h-56">
              <ul className="space-y-1">
                {results.map((p) => {
                  const sel = picked.has(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        onClick={() => togglePick(p.id)}
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent"
                      >
                        <Avatar className="size-9">
                          <AvatarImage src={p.avatar_url || undefined} />
                          <AvatarFallback>{p.display_name.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 text-left">
                          <div className="truncate text-sm font-medium">{p.display_name}</div>
                          <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
                        </div>
                        <div className={`flex size-5 items-center justify-center rounded-full border ${sel ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                          {sel && <Check className="size-3" />}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
            <Button onClick={createGroup} disabled={busy} className="w-full">
              Создать группу ({picked.size})
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
