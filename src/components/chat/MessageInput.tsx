import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Paperclip, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export function MessageInput({ conversationId }: { conversationId: string }) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const send = async (payload: { content?: string; file?: File }) => {
    if (!user) return;
    setBusy(true);
    try {
      let attachment_url: string | null = null;
      let attachment_type: string | null = null;
      let attachment_name: string | null = null;

      if (payload.file) {
        const f = payload.file;
        if (f.size > 20 * 1024 * 1024) {
          toast.error("Файл больше 20 МБ");
          return;
        }
        const path = `${user.id}/${Date.now()}-${f.name}`;
        const { error: upErr } = await supabase.storage.from("chat-attachments").upload(path, f);
        if (upErr) throw upErr;
        const { data } = supabase.storage.from("chat-attachments").getPublicUrl(path);
        attachment_url = data.publicUrl;
        attachment_type = f.type;
        attachment_name = f.name;
      }

      const content = payload.content?.trim() || null;
      if (!content && !attachment_url) return;

      const { error } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content,
        attachment_url,
        attachment_type,
        attachment_name,
      });
      if (error) throw error;
      setText("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send({ content: text });
    }
  };

  return (
    <div className="border-t border-border bg-card px-3 py-2">
      <div className="mx-auto flex max-w-3xl items-end gap-2">
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) send({ file: f });
            e.target.value = "";
          }}
        />
        <Button variant="ghost" size="icon" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Paperclip className="size-5" />
        </Button>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder="Сообщение"
          rows={1}
          className="max-h-40 min-h-[40px] flex-1 resize-none rounded-2xl bg-muted px-4 py-2"
          disabled={busy}
        />
        <Button
          size="icon"
          onClick={() => send({ content: text })}
          disabled={busy || !text.trim()}
          className="rounded-full"
        >
          <Send className="size-4" />
        </Button>
      </div>
    </div>
  );
}
