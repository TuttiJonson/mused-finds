-- Test for 0003_subcategories.sql. Run in the Supabase SQL Editor AFTER the migration.
-- It makes two throwaway users inside a transaction and rolls everything back at the end,
-- so nothing is kept. Every line that prints "PASS" is a check that worked; any "FAIL" is a problem.

begin;

insert into auth.users (id, instance_id, aud, role, email)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-a@example.test'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-b@example.test');

create temp table results (check_name text, outcome text);
grant all on results to authenticated;

-- ---- User A ----
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into public.subcategories (id, category, name)
values ('aaaaaaaa-1111-0000-0000-000000000001', 'Clothing', 'Top');
insert into public.finds (id, name, category, subcategory_id)
values ('aaaaaaaa-2222-0000-0000-000000000001', 'A test top', 'Clothing', 'aaaaaaaa-1111-0000-0000-000000000001');

insert into results select 'A can read own subcategory',
  case when (select count(*) from public.subcategories) = 1 then 'PASS' else 'FAIL' end;

do $$ begin
  insert into public.subcategories (category, name) values ('Clothing', ' top ');
  insert into results values ('duplicate name in same category is refused', 'FAIL');
exception when unique_violation then
  insert into results values ('duplicate name in same category is refused', 'PASS');
end $$;

do $$ begin
  update public.finds set category = 'Shoes' where id = 'aaaaaaaa-2222-0000-0000-000000000001';
  insert into results values ('changing category without clearing subcategory is refused', 'FAIL');
exception when foreign_key_violation then
  insert into results values ('changing category without clearing subcategory is refused', 'PASS');
end $$;

do $$ begin
  insert into public.subcategories (user_id, category, name)
  values ('bbbbbbbb-0000-0000-0000-000000000002', 'Shoes', 'Boots');
  insert into results values ('A cannot create a subcategory owned by B', 'FAIL');
exception when insufficient_privilege then
  insert into results values ('A cannot create a subcategory owned by B', 'PASS');
end $$;

-- ---- User B ----
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);

insert into results select 'B cannot see A''s subcategories',
  case when (select count(*) from public.subcategories) = 0 then 'PASS' else 'FAIL' end;

do $$ begin
  insert into public.finds (name, category, subcategory_id)
  values ('B sneaks into A''s subcategory', 'Clothing', 'aaaaaaaa-1111-0000-0000-000000000001');
  insert into results values ('B cannot file a find under A''s subcategory', 'FAIL');
exception when foreign_key_violation then
  insert into results values ('B cannot file a find under A''s subcategory', 'PASS');
end $$;

delete from public.subcategories where id = 'aaaaaaaa-1111-0000-0000-000000000001';
reset role;
insert into results select 'B cannot delete A''s subcategory',
  case when exists (select 1 from public.subcategories where id = 'aaaaaaaa-1111-0000-0000-000000000001')
       then 'PASS' else 'FAIL' end;

-- ---- User A again: deleting a subcategory keeps the find ----
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
delete from public.subcategories where id = 'aaaaaaaa-1111-0000-0000-000000000001';
insert into results select 'deleting a subcategory keeps the find, with no subcategory',
  case when exists (select 1 from public.finds
                    where id = 'aaaaaaaa-2222-0000-0000-000000000001' and subcategory_id is null)
       then 'PASS' else 'FAIL' end;

reset role;
select * from results order by 1;
rollback;
