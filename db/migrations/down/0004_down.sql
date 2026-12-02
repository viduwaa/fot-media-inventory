begin;

-- Revert 0004_legacy_sessions_and_indexes.sql

drop index if exists fot_inventory.loan_lines_received_by_person_id_idx;
drop index if exists fot_inventory.loan_lines_issued_by_person_id_idx;
drop index if exists fot_inventory.loan_lines_open_issuance_idx;

alter table fot_inventory.loan_lines
  drop constraint if exists loan_lines_return_shape;

alter table fot_inventory.loan_lines
  add constraint loan_lines_return_shape check (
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
  );

alter table fot_inventory.loan_lines
  drop column if exists is_legacy,
  drop column if exists legacy_id;

drop index if exists fot_inventory.attendance_person_id_idx;
drop index if exists fot_inventory.issuances_department_issued_at_idx;
drop index if exists fot_inventory.issuances_issued_at_idx;
drop index if exists fot_inventory.issuances_accountable_person_id_idx;

alter table fot_inventory.issuances
  drop column if exists legacy_id,
  drop column if exists slip_number;

drop index if exists fot_inventory.events_starts_at_idx;

alter table fot_inventory.events
  drop column if exists slug;

drop index if exists fot_inventory.unit_history_actor_person_id_idx;
drop index if exists fot_inventory.unit_history_issuance_id_idx;

alter table fot_inventory.unit_history
  drop column if exists issuance_id;

drop index if exists fot_inventory.units_filter_idx;

alter table fot_inventory.units
  drop column if exists description,
  drop column if exists legacy_id;

alter table fot_inventory.categories
  drop column if exists description,
  drop column if exists legacy_id;

drop index if exists fot_inventory.audit_entries_recorded_at_idx;
drop index if exists fot_inventory.audit_entries_actor_person_id_idx;

drop table if exists fot_inventory.sessions;

drop index if exists fot_inventory.memberships_department_active_idx;
drop index if exists fot_inventory.memberships_one_department_per_head_year;
drop index if exists fot_inventory.departments_name_normalized_key;

alter table fot_inventory.departments
  drop constraint if exists departments_slug_key,
  drop column if exists legacy_id,
  drop column if exists is_active,
  drop column if exists slug;

drop index if exists fot_inventory.people_registration_key_idx;

alter table fot_inventory.people
  drop column if exists legacy_member_ids,
  drop column if exists legacy_officer_id;

commit;
