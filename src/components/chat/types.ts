export type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
};

export type Conversation = {
  id: string;
  type: "direct" | "group" | "channel";
  name: string | null;
  avatar_url: string | null;
  created_by: string | null;
  last_message_at: string;
};

export type ConversationMember = {
  conversation_id: string;
  user_id: string;
  is_admin: boolean;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  attachment_url: string | null;
  attachment_type: string | null;
  attachment_name: string | null;
  created_at: string;
};
