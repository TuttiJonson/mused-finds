-- Notes: a short private note the user can add to a find (Eva's second user test).
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Adds one nullable column on finds. No new table and no policy changes: the existing
-- "finds: update own" and "finds: read own" policies (user_id = auth.uid()) already cover it.

alter table public.finds
  add column note text check (note is null or char_length(note) <= 1000);
