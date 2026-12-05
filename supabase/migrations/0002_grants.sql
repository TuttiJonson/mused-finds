-- Table privileges for signed-in users.
-- Without these, Postgres answers "permission denied" (42501) before RLS is even checked.
-- Each grant matches the policies already in 0001_init.sql. RLS (user_id = auth.uid())
-- still decides which rows a user can touch. Nothing is granted to the anon role.

grant select, update                 on public.profiles         to authenticated;
grant select, insert, update, delete on public.finds            to authenticated;
grant select, insert, update, delete on public.collections      to authenticated;
grant select, insert, delete         on public.collection_finds to authenticated;
