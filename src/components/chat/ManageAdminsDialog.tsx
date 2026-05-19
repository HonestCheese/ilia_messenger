import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "./types";
import { toast } from "sonner";

type MemberRow = { user_id: string; is_admin: boolean; profile: Profile };

export function ManageAdminsDialog({
  open,
  onOpenChange,
  conversationId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  conversationId: string;
}) {
  const [rows, setRows] = useState<MemberRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    const { data: mem } = await supabase
      .from("conversation_members")
      .select("user_id, is_admin")
      .eq("conversation_id", conversationId);
    const ids = (mem || []).map((m) => m.user_id);
    const { data: profs } = ids.length
      ? await supabase.from("profiles").select("*").in("id", ids)
      : { data: [] as Profile[] };
    const map = new Map((profs || []).map((p) => [p.id, p as Profile]));
    setRows(
      (mem || [])
        .map((m) => ({ user_id: m.user_id, is_admin: m.is_admin, profile: map.get(m.user_id)! }))
        .filter((r) => r.profile)
        .sort((a, b) => a.profile.display_name.localeCompare(b.profile.display_name)),
    );
  };

  useEffect(() => {
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversationId]);

  const toggle = async (userId: string, next: boolean) => {
    setBusy(userId);
    const { error } = await supabase
      .from("conversation_members")
      .update({ is_admin: next })
      .eq("conversation_id", conversationId)
      .eq("user_id", userId);
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    setRows((r) => r.map((x) => (x.user_id === userId ? { ...x, is_admin: next } : x)));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Администраторы канала</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          Администраторы могут публиковать посты в этом канале.
        </p>
        <ScrollArea className="h-80">
          <ul className="space-y-1">
            {rows.map((r) => (
              <li
                key={r.user_id}
                className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent"
              >
                <Avatar className="size-9">
                  <AvatarImage src={r.profile.avatar_url || undefined} />
                  <AvatarFallback>{r.profile.display_name.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{r.profile.display_name}</div>
                  <div className="truncate text-xs text-muted-foreground">@{r.profile.username}</div>
                </div>
                <Switch
                  checked={r.is_admin}
                  disabled={busy === r.user_id}
                  onCheckedChange={(v) => toggle(r.user_id, v)}
                />
              </li>
            ))}
            {rows.length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">Нет участников</li>
            )}
          </ul>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
