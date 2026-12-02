begin;

create schema if not exists fot_inventory;

create table fot_inventory.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  constraint categories_name_key unique (name)
);

create table fot_inventory.units (
  id uuid primary key default gen_random_uuid(),
  sticker text not null,
  manufacturer_serial text,
  short_name text not null,
  category_id uuid references fot_inventory.categories (id),
  availability text not null,
  condition text not null,
  constraint units_sticker_key unique (sticker),
  constraint units_sticker_format check (sticker ~ '^FOT[0-9]{3,}$'),
  constraint units_availability_known check (
    availability in ('in_room', 'out', 'withheld')
  ),
  constraint units_condition_known check (
    condition in ('good', 'has_issues')
  )
);

comment on column fot_inventory.units.availability is
  'in_room, out, or withheld. A condition write does not update this column.';

comment on column fot_inventory.units.condition is
  'good or has_issues, stored beside availability.';

create index units_category_id_idx
  on fot_inventory.units (category_id);

create unique index units_manufacturer_serial_key
  on fot_inventory.units (manufacturer_serial)
  where manufacturer_serial is not null;

create index units_availability_idx
  on fot_inventory.units (availability);

create table fot_inventory.unit_history (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references fot_inventory.units (id),
  actor_person_id uuid references fot_inventory.people (id),
  kind text not null,
  body text not null default '',
  recorded_at timestamptz not null default now(),
  constraint unit_history_kind_known check (
    kind in (
      'added',
      'condition',
      'withhold',
      'release',
      'repair',
      'note',
      'issued',
      'returned'
    )
  )
);

create index unit_history_unit_id_idx
  on fot_inventory.unit_history (unit_id, recorded_at);

commit;
