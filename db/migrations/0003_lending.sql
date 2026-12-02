begin;

create schema if not exists fot_inventory;

create table fot_inventory.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  constraint events_dates_ordered check (
    ends_at is null
    or starts_at is null
    or ends_at >= starts_at
  )
);

comment on column fot_inventory.events.starts_at is
  'When the event starts, with a clock time. A legacy date is stored at 00:00 Asia/Colombo.';

create table fot_inventory.issuances (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references fot_inventory.departments (id),
  accountable_person_id uuid not null references fot_inventory.people (id),
  issuer_person_id uuid not null references fot_inventory.people (id),
  event_id uuid references fot_inventory.events (id),
  issued_at timestamptz not null,
  expected_back_on date,
  note text not null default '',
  accountability_kind text not null,
  constraint issuances_accountability_known check (
    accountability_kind in ('head', 'legacy_named')
  )
);

comment on table fot_inventory.issuances is
  'One slip. The receiver is not stored here. Status is fot_inventory.issuance_statuses.';

create index issuances_issuer_person_id_idx
  on fot_inventory.issuances (issuer_person_id);

create index issuances_department_id_idx
  on fot_inventory.issuances (department_id);

create index issuances_event_id_idx
  on fot_inventory.issuances (event_id);

create table fot_inventory.attendance (
  issuance_id uuid not null references fot_inventory.issuances (id),
  person_id uuid not null references fot_inventory.people (id),
  constraint attendance_pkey primary key (issuance_id, person_id)
);

comment on table fot_inventory.attendance is
  'People who went. An attendance row is not a loan line.';

create table fot_inventory.loan_lines (
  id uuid primary key default gen_random_uuid(),
  issuance_id uuid not null references fot_inventory.issuances (id),
  unit_id uuid not null references fot_inventory.units (id),
  issued_by_person_id uuid not null references fot_inventory.people (id),
  condition_at_issue text,
  condition_at_return text,
  returned_at timestamptz,
  received_by_person_id uuid references fot_inventory.people (id),
  note text not null default '',
  constraint loan_lines_one_unit_per_slip unique (issuance_id, unit_id),
  constraint loan_lines_issue_condition_known check (
    condition_at_issue is null
    or condition_at_issue in ('good', 'has_issues')
  ),
  constraint loan_lines_return_condition_known check (
    condition_at_return is null
    or condition_at_return in ('good', 'has_issues')
  ),
  constraint loan_lines_return_shape check (
    (
      returned_at is null
      and condition_at_return is null
      and received_by_person_id is null
    )
    or (
      returned_at is not null
      and condition_at_return is not null
      and received_by_person_id is not null
    )
  ),
  constraint loan_lines_receiver_differs check (
    received_by_person_id is null
    or received_by_person_id <> issued_by_person_id
  )
);

create unique index loan_lines_one_open_unit
  on fot_inventory.loan_lines (unit_id)
  where returned_at is null;

create index loan_lines_issuance_id_idx
  on fot_inventory.loan_lines (issuance_id);

create view fot_inventory.issuance_statuses as
select
  i.id as issuance_id,
  case
    when bool_and(l.returned_at is not null) then 'returned'
    when bool_or(l.returned_at is not null) then 'partially_returned'
    else 'issued'
  end as status
from fot_inventory.issuances as i
join fot_inventory.loan_lines as l on l.issuance_id = i.id
group by i.id;

comment on view fot_inventory.issuance_statuses is
  'issued when every line is open, partially_returned when some are back, returned when every line is back.';

commit;
