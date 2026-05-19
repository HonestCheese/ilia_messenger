
-- 2. is_admin column on members
ALTER TABLE public.conversation_members
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

-- 3. Helper: is user admin of conversation
CREATE OR REPLACE FUNCTION public.is_conversation_admin(_conv uuid, _user uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = _conv AND user_id = _user AND is_admin = true
  );
$$;

-- 4. Helper: can user post in conversation
CREATE OR REPLACE FUNCTION public.can_post_in_conversation(_conv uuid, _user uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_conversation_member(_conv, _user)
    AND (
      (SELECT type FROM public.conversations WHERE id = _conv) <> 'channel'
      OR public.is_conversation_admin(_conv, _user)
    );
$$;

-- 5. Replace messages INSERT policy to enforce channel posting rules
DROP POLICY IF EXISTS "Members can send messages" ON public.messages;
CREATE POLICY "Members can send messages"
  ON public.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = sender_id AND public.can_post_in_conversation(conversation_id, auth.uid()));

-- 6. Allow admins to update members (toggle is_admin)
DROP POLICY IF EXISTS "Admins can update members" ON public.conversation_members;
CREATE POLICY "Admins can update members"
  ON public.conversation_members
  FOR UPDATE
  TO authenticated
  USING (public.is_conversation_admin(conversation_id, auth.uid()))
  WITH CHECK (public.is_conversation_admin(conversation_id, auth.uid()));

-- 7. Create the shared channel and add all existing users
DO $$
DECLARE
  v_conv_id uuid;
  v_first_user uuid;
BEGIN
  -- Pick the first registered user as initial admin
  SELECT id INTO v_first_user FROM public.profiles ORDER BY created_at ASC LIMIT 1;

  -- Create channel only if not already exists
  SELECT id INTO v_conv_id FROM public.conversations
    WHERE type = 'channel' AND name = 'Мессенджер Илюха' LIMIT 1;

  IF v_conv_id IS NULL THEN
    INSERT INTO public.conversations (type, name, created_by)
    VALUES ('channel', 'Мессенджер Илюха', v_first_user)
    RETURNING id INTO v_conv_id;
  END IF;

  -- Add all existing users as members (non-admin by default)
  INSERT INTO public.conversation_members (conversation_id, user_id, is_admin)
  SELECT v_conv_id, p.id, (p.id = v_first_user)
  FROM public.profiles p
  ON CONFLICT DO NOTHING;
END $$;

-- 8. Update handle_new_user to also auto-join the shared channel
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_conv_id uuid;
BEGIN
  INSERT INTO public.profiles (id, username, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || substr(NEW.id::text,1,8)),
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email)
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO v_conv_id FROM public.conversations
    WHERE type = 'channel' AND name = 'Мессенджер Илюха' LIMIT 1;

  IF v_conv_id IS NOT NULL THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, is_admin)
    VALUES (v_conv_id, NEW.id, false)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

-- 9. Ensure trigger exists on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
