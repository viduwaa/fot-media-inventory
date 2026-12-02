import { createPool, withTransaction } from "../modules/db/client.ts";
import { registrationKey } from "../modules/identity/accounts.ts";
import { hashPassword } from "../modules/identity/passwords.ts";
import { normalizeRegistrationNumber } from "../modules/import/legacy.ts";
import { loadProjectEnv } from "./env.ts";

loadProjectEnv();

async function main() {
  const name = (process.env.PRESIDENT_NAME ?? "").trim();
  const rawReg = (process.env.PRESIDENT_REG ?? "").trim();
  const password = process.env.PRESIDENT_PASSWORD ?? "";
  const email = (process.env.PRESIDENT_EMAIL ?? "").trim().toLowerCase() || null;

  if (!name) {
    throw new Error("PRESIDENT_NAME is required.");
  }
  const registrationNumber = normalizeRegistrationNumber(rawReg);
  if (!registrationNumber) {
    throw new Error("PRESIDENT_REG is required.");
  }
  if (password.length < 8) {
    throw new Error("PRESIDENT_PASSWORD must be at least 8 characters.");
  }

  const passwordHash = hashPassword(password);
  const regKey = registrationKey(registrationNumber);
  const connectionString = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  const pool = createPool(connectionString);

  try {
    const personId = await withTransaction(async (client) => {
      const existing = await client.query<{ id: string }>(
        `
          select id
          from fot_inventory.people
          where upper(regexp_replace(coalesce(registration_number, ''), '\\s+', '', 'g')) = $1
             or ($2::text is not null and lower(coalesce(email, '')) = $2::text)
          limit 1
        `,
        [regKey, email],
      );

      let id: string;
      if (existing.rows.length > 0) {
        id = existing.rows[0].id;
        await client.query(
          `
            update fot_inventory.people
            set
              display_name = case
                when btrim(display_name) = '' or lower(btrim(display_name)) in ('president', 'admin')
                  then $2
                else display_name
              end,
              registration_number = coalesce(registration_number, $3),
              email = coalesce(email, $4)
            where id = $1
          `,
          [id, name, registrationNumber, email],
        );
      } else {
        const inserted = await client.query<{ id: string }>(
          `
            insert into fot_inventory.people (display_name, registration_number, email)
            values ($1, $2, $3)
            returning id
          `,
          [name, registrationNumber, email],
        );
        id = inserted.rows[0].id;
      }

      await client.query(
        `
          insert into fot_inventory.accounts (person_id, password_hash, office)
          values ($1, $2, 'president')
          on conflict (person_id) do update set
            office = 'president',
            password_hash = excluded.password_hash
        `,
        [id, passwordHash],
      );

      return id;
    }, pool);

    console.log(`President account ready (${name}, ${registrationNumber}, id=${personId}).`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Seed president failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
