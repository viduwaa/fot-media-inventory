begin;

create schema if not exists fot_inventory;

create table fot_inventory.people (
  id uuid primary key default gen_random_uuid(),
  registration_number text,
  email text,
  display_name text not null,
  created_at timestamptz not null default now(),
  constraint people_registration_number_key unique (registration_number)
);

create unique index people_email_lower_key
  on fot_inventory.people (lower(email))
  where email is not null;

create table fot_inventory.accounts (
  person_id uuid primary key references fot_inventory.people (id),
  password_hash text,
  office text not null,
  constraint accounts_office_known check (
    office in (
      'technical_officer',
      'president',
      'vice_president',
      'department_head',
      'board_member'
    )
  )
);

comment on column fot_inventory.accounts.password_hash is
  'Hash written by the application at sign-up. Never copy a hash in from outside this database.';

create table fot_inventory.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  constraint departments_name_key unique (name)
);

create table fot_inventory.memberships (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references fot_inventory.people (id),
  department_id uuid not null references fot_inventory.departments (id),
  role text not null,
  started_on date not null default current_date,
  ended_on date,
  constraint memberships_role_known check (role in ('head', 'member')),
  constraint memberships_dates_ordered check (
    ended_on is null
    or ended_on >= started_on
  )
);

comment on column fot_inventory.memberships.role is
  'head or member of one department. Sign-in office lives on accounts, not here.';

create unique index memberships_one_open_per_person_department
  on fot_inventory.memberships (person_id, department_id)
  where ended_on is null;

alter table fot_inventory.memberships
  add column year integer,
  add constraint memberships_year_known check (
    year is null
    or year between 2000 and 2100
  );

comment on column fot_inventory.memberships.year is
  'Calendar year of a head term. One department has one head in a year. Members leave this null.';

create unique index memberships_one_head_per_year
  on fot_inventory.memberships (department_id, year)
  where role = 'head';

create index memberships_person_id_idx
  on fot_inventory.memberships (person_id);

create table fot_inventory.audit_entries (
  id uuid primary key default gen_random_uuid(),
  actor_person_id uuid references fot_inventory.people (id),
  entity text not null,
  entity_id uuid not null,
  action text not null,
  old_value jsonb,
  new_value jsonb,
  recorded_at timestamptz not null default now()
);

create index audit_entries_entity_idx
  on fot_inventory.audit_entries (entity, entity_id);

commit;
