begin;

alter table fot_inventory.loan_lines drop constraint if exists loan_lines_receiver_differs;

alter table fot_inventory.loan_lines add column issued_at timestamptz;

create function fot_inventory.equipment_category(unit_name text)
returns text language sql immutable strict as $$
  select case
    when unit_name ~* '\m(chargers?|power adapters?)\M' then 'Chargers & Power'
    when unit_name ~* '\m(batter(y|ies))\M' then 'Batteries'
    when unit_name ~* '\m(sd cards?|card readers?|memory cards?|ssd)\M' then 'Storage & Card Readers'
    when unit_name ~* '\m(lens(es)?|uv filters?)\M' then 'Lenses & Filters'
    when unit_name ~* '\m(mics?|microphones?|lavier|lavaliers?|rode wireless)\M' then 'Microphones'
    when unit_name ~* '\m(tripods?|gimbals?|stabili[sz]ers?|stands?)\M' then 'Tripods & Stabilizers'
    when unit_name ~* '\m(flash(es)?|flash kits?|lights?|lighting)\M' then 'Lighting & Flash'
    when unit_name ~* '\m(backpacks?|bags?|cases?)\M' then 'Bags & Cases'
    when unit_name ~* '\m(controllers?|cleaning kits?)\M' then 'Accessories'
    when unit_name ~* '\m(drones?|mavic|avata)\M' then 'Drones'
    when unit_name ~* '\m(cameras?|gopro|camcorders?)\M' then 'Cameras'
    when unit_name ~* '\m(transmitters?|switchers?|capture cards?)\M' then 'Streaming Equipment'
    when unit_name ~* '\m(laptops?|computers?)\M' then 'Computers'
    when unit_name ~* '\m(cables?|converters?|adapters?)\M' then 'Cables & Adapters'
    else 'Other'
  end
$$;

insert into fot_inventory.categories (name) values
  ('Accessories'), ('Bags & Cases'), ('Batteries'), ('Cables & Adapters'),
  ('Cameras'), ('Chargers & Power'), ('Computers'), ('Drones'),
  ('Lenses & Filters'), ('Lighting & Flash'), ('Microphones'), ('Other'),
  ('Storage & Card Readers'), ('Streaming Equipment'), ('Tripods & Stabilizers')
on conflict (name) do nothing;

update fot_inventory.units u
set category_id = category.id
from fot_inventory.categories category
where category.name = fot_inventory.equipment_category(u.short_name)
  and (
    u.category_id is null
    or u.category_id in (
      select id from fot_inventory.categories where legacy_id is not null
        or name in ('Photography', 'Videography', 'Announcing', 'Live Streaming',
                    'Graphic Designing', 'Storages', 'Drones & Accessories', 'Computers')
    )
  );

commit;
