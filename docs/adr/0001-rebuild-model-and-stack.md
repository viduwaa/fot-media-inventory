# Rebuild the inventory as units, people, and events on Next.js and Postgres

The Faculty of Technology Media unit is replacing the PHP inventory that lived on InfinityFree (`sql206.byetcluster.com`, database `if0_38952671_inventory`). The PHP source is gone. The MariaDB dump is the record of how lending actually worked, and the dump shows four places where the stored model does not match the counter.

## Decision

The new system is a Next.js App Router application in TypeScript, with Postgres as the system of record.

The public FOT Media site in `C:\Projects\fot-media` is already Next.js 16, React 19, and TypeScript. The inventory stays in that same language so the unit is not maintaining a second stack beside the site.

Hosting moves with the stack. The old host serves PHP and MariaDB. This app needs a host that can run Node and Postgres.

The first version must correct these four behaviors from the dump. They are the lending model in `CONTEXT.md`, not optional cleanup.

1. **Header status follows the lines.** An issuance is `issued` while every unit is still out, `partially returned` when some units are back, and `returned` when every unit is back. In the dump all 532 slips stayed `issued`, including 527 whose lines were fully returned. A filter on that status returned the entire history.

2. **Gear is a unit with a unique serial.** Each physical piece is one row, serial unique, available or not. The old `quantity` / `returned_quantity` / `minimum_quantity` columns described bulk stock. Every one of the 3,154 lines had quantity 1, and on-hand quantity was only 0 or 1. Cables and spare batteries that staff wrote into `reason` ("HDMI 6", "battery only") have to be units, or an explicit note on a loan line, so the database can say what left the room.

3. **An event is its own record.** One convocation, freshers' night, or shoot is one event. Each issuance for that occasion points at it. The note on the slip stays a note. The old `reason` text was the only place the occasion lived, so the same night became many unrelated slips.

4. **A borrower is a person.** The person who takes gear is a stored person, and department membership (head or member) points at that person. Officers are people with a login and a role (admin, technical officer, faculty, union). The old borrower was a name string on `department_members`, unlinked to `technical_officers`, so one student could exist twice and a deleted department would remove the roster old slips still needed.

A return in condition `damaged` or `lost` takes the unit out of the available pool. The dump has one damaged return (line 2550, unit `FOT054` on slip 460) that was marked returned and put back to quantity 1. `lost` was never used. `return_note` was empty on every line.

Loan links are foreign keys: issuance to officer, borrower, and event; loan line to issuance and unit. The dump only indexed those columns. The rows were clean at export time, and the schema did not keep them that way.

## Consequences

- "What is still out?" is the issuances whose status is `issued` or `partially returned`, and it matches units that are not available.
- The same person can issue gear on one slip and borrow it on another, with one record.
- Reports can group slips by event.
- The old host cannot run this app. Deploying means a Node host and a Postgres database, and a one-time import from the dump that maps quantity 0/1 onto unit availability and lifts repeated reason titles into events only where a person confirms they are the same occasion.
- Role-to-screen rules from the PHP app are still unknown (`docs/legacy-source.md`). The new app defines those rules itself. Until then, signing in and issuing are officer actions, and borrowing does not require a separate account.
- `audit_log` in the dump has zero rows. Writes that change an issuance, a loan line, or unit availability record who did it. That log is how the status and the lines stay explainable after the fact.
