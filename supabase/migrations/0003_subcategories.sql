-- Subcategories: user-made labels inside one of the five categories (PRD section 6.8).
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Adds one new table (with Row Level Security) and one new column on finds. No existing policy changes.

-- ============ subcategories ============
create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null
    check (category in ('Clothing', 'Shoes', 'Bags', 'Accessories', 'Furniture')),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  -- lets finds point at a subcategory AND prove it has the same owner and category
  unique (id, user_id, category)
);

-- the same name can't be used twice in one category (Top and top count as the same)
create unique index subcategories_name_idx
  on public.subcategories (user_id, category, lower(btrim(name)));

alter table public.subcategories enable row level security;

create policy "subcategories: read own" on public.subcategories
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "subcategories: insert own" on public.subcategories
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "subcategories: delete own" on public.subcategories
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on public.subcategories to authenticated;

-- ============ finds.subcategory_id ============
alter table public.finds add column subcategory_id uuid;

-- The find's owner and category must match the subcategory's. This stops a find from pointing at
-- someone else's subcategory, or at one from a different category. Deleting a subcategory only
-- clears this column; the find itself stays. (A find with no subcategory is not checked.)
alter table public.finds
  add constraint finds_subcategory_fk
  foreign key (subcategory_id, user_id, category)
  references public.subcategories (id, user_id, category)
  on delete set null (subcategory_id);

create index finds_subcategory_idx on public.finds (subcategory_id);
