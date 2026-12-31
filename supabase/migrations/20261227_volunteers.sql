begin;
-- Only explicitly authorized staff can review applications.
create table public.volunteer_reviewers (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.volunteers (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 full_name text not null check(length(trim(full_name)) between 2 and 100),
 email text not null check(email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' and length(email)<=254),
 phone text not null check(phone ~ '^[+]?[0-9]{7,15}$'),
 city text not null check(length(trim(city)) between 1 and 80),
 category text not null check(category in ('Student','Professional','Group or institution','Other')),
 activity text not null check(activity in ('Tutoring','Sports','Creative workshops','Digital skills','Events','Fundraising')),
 availability text not null check(length(trim(availability)) between 1 and 180),
 experience text not null check(length(experience)<=600),
 consent boolean not null check(consent),
 status text not null default 'Pending' check(status in ('Pending','Shortlisted','Active','Rejected','Completed')),
 verified boolean not null default false,
 assignment text check(length(assignment)<=160),
 supervisor text check(length(supervisor)<=100),
 start_date date,
 check(status not in ('Active','Completed') or
 (verified and coalesce(trim(assignment),'')<>'' and coalesce(trim(supervisor),'')<>'' and start_date is not null))
);
create table public.volunteer_attendance (
 volunteer_id uuid references public.volunteers on delete cascade,
 service_date date not null,
 hours numeric(4,2) not null check(hours>0 and hours<=24),
 primary key(volunteer_id, service_date)
);
alter table public.volunteer_reviewers enable row level security;
alter table public.volunteers enable row level security;
alter table public.volunteer_attendance enable row level security;
revoke all on public.volunteer_reviewers, public.volunteers, public.volunteer_attendance from public, anon, authenticated;
grant select on public.volunteer_reviewers, public.volunteers, public.volunteer_attendance to authenticated;
grant insert(full_name,email,phone,city,category,activity,availability,experience,consent) on public.volunteers to anon,authenticated;
grant update(status,verified,assignment,supervisor,start_date) on public.volunteers to authenticated;
grant insert,delete on public.volunteer_attendance to authenticated;
create policy reviewer_self on public.volunteer_reviewers for select to authenticated using(user_id=auth.uid());
create policy apply_only on public.volunteers for insert to anon, authenticated with check(status='Pending' and not verified);
create policy reviewer_read on public.volunteers for select to authenticated using(exists(select from public.volunteer_reviewers));
create policy reviewer_update on public.volunteers for update to authenticated using(exists(select from public.volunteer_reviewers));
create policy hours_read on public.volunteer_attendance for select to authenticated using(exists(select from public.volunteer_reviewers));
create policy hours_add on public.volunteer_attendance for insert to authenticated with check(
 exists(select from public.volunteers v where v.id=volunteer_id and v.status='Active' and service_date between v.start_date and (now() at time zone 'Asia/Karachi')::date));
create policy hours_remove on public.volunteer_attendance for delete to authenticated using(
 exists(select from public.volunteers v where v.id=volunteer_id and v.status='Active'));
commit;
