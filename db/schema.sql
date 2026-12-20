-- Hasan AI: run this once in your Supabase project (SQL Editor -> New query -> Run).
-- It creates the tables that hold conversations and messages, and makes sure
-- each person can only see and change their own.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'New chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.messages to authenticated;

drop policy if exists "Own conversations: read" on public.conversations;
create policy "Own conversations: read" on public.conversations
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Own conversations: create" on public.conversations;
create policy "Own conversations: create" on public.conversations
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Own conversations: update" on public.conversations;
create policy "Own conversations: update" on public.conversations
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Own conversations: delete" on public.conversations;
create policy "Own conversations: delete" on public.conversations
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Own messages: read" on public.messages;
create policy "Own messages: read" on public.messages
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Own messages: create" on public.messages;
create policy "Own messages: create" on public.messages
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Own messages: delete" on public.messages;
create policy "Own messages: delete" on public.messages
  for delete to authenticated using (auth.uid() = user_id);
