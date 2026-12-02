begin;

create table fot_inventory.drafts (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  owner_hash text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint drafts_kind_known check (kind in ('issue', 'return')),
  constraint drafts_expiry_ordered check (expires_at > created_at)
);

create index drafts_owner_kind_idx
  on fot_inventory.drafts (owner_hash, kind);

create index drafts_expires_at_idx
  on fot_inventory.drafts (expires_at);

commit;
