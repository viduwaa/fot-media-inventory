begin;

drop index if exists fot_inventory.drafts_expires_at_idx;
drop index if exists fot_inventory.drafts_owner_kind_idx;
drop table if exists fot_inventory.drafts;

commit;
