-- Mused Finds: initial schema, Row Level Security, and image bucket.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.

-- ============ profiles ============
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Create a profile row automatically when someone signs up (name comes from signUp options.data.name).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ finds ============
create table public.finds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text,
  url_normalized text,
  source text,
  name text not null,
  price numeric(12, 2),
  currency text,
  category text not null default 'Uncategorized'
    check (category in ('Clothing', 'Shoes', 'Bags', 'Accessories', 'Furniture', 'Uncategorized')),
  tags text[] not null default '{}',
  image_path text,
  created_at timestamptz not null default now(),
  -- one saved copy of each link per user (manual finds have no url, so they are not affected)
  unique (user_id, url_normalized)
);

create index finds_user_created_idx on public.finds (user_id, created_at desc);
create index finds_tags_idx on public.finds using gin (tags);

alter table public.finds enable row level security;

create policy "finds: read own" on public.finds
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "finds: insert own" on public.finds
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "finds: update own" on public.finds
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "finds: delete own" on public.finds
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ============ collections ============
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  is_shared boolean not null default false,
  -- unguessable link token, used only by the shared-collection Edge Function
  share_token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

create index collections_user_idx on public.collections (user_id);

alter table public.collections enable row level security;

create policy "collections: read own" on public.collections
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "collections: insert own" on public.collections
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "collections: update own" on public.collections
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "collections: delete own" on public.collections
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ============ collection_finds ============
-- Deleting a collection removes only these links, never the finds themselves.
create table public.collection_finds (
  collection_id uuid not null references public.collections (id) on delete cascade,
  find_id uuid not null references public.finds (id) on delete cascade,
  primary key (collection_id, find_id)
);

create index collection_finds_find_idx on public.collection_finds (find_id);

alter table public.collection_finds enable row level security;

-- A link is only visible or changeable if the user owns BOTH the collection and the find.
create policy "collection_finds: read own" on public.collection_finds
  for select to authenticated using (
    exists (select 1 from public.collections c
            where c.id = collection_id and c.user_id = (select auth.uid()))
  );
create policy "collection_finds: insert own" on public.collection_finds
  for insert to authenticated with check (
    exists (select 1 from public.collections c
            where c.id = collection_id and c.user_id = (select auth.uid()))
    and exists (select 1 from public.finds f
                where f.id = find_id and f.user_id = (select auth.uid()))
  );
create policy "collection_finds: delete own" on public.collection_finds
  for delete to authenticated using (
    exists (select 1 from public.collections c
            where c.id = collection_id and c.user_id = (select auth.uid()))
  );

-- ============ image storage ============
-- Private bucket. Files are stored as <user_id>/<filename>.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', false)
on conflict (id) do nothing;

create policy "images: read own" on storage.objects
  for select to authenticated using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "images: upload own" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "images: update own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "images: delete own" on storage.objects
  for delete to authenticated using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
