# Roles and separation of duties

Accepted. Supersedes ADR 0001 on who may issue, who may edit inventory, who a new slip is accountable to, and the unit states `damaged` and `lost`.

ADR 0001 stays in force for Next.js, TypeScript, Postgres, one row per physical unit, and slip status derived from lines.

## Context

The dump let anyone in `technical_officers` issue, and it left every slip status on `issued`. The crew now runs the room with technical officers. UAT identified the need to process returns when the issuing officer is the only technical officer on duty. Department heads read, report, and add their own members. President and vice president open accounts and appoint heads. They do not edit units.

Condition at the counter is Good or Has issues. That is a different fact from in room, out, or withheld.

The dump's PHP bcrypt hashes must not become this app's password store.

## Decision

Offices are technical officer, president, vice president, department head, and board member. Members have no account.

Technical officers and the president may issue gear, edit the event details, and add units to a departmental issuance for an event. Only technical officers may receive gear. They may receive gear they issued.

A live slip snapshots the department's head for the current calendar year. A head appointed for another year stays a record until that year. Added loan lines keep the same issuance and accountable person, and record the officer and time of the additional checkout. Attendance is a list on that issuance and lends nothing. Issue and return store separate condition snapshots. The receiver is recorded on the line.

Inventory writes are technical-officer commands. Postgres is the system of record (`db/migrations`). The pure rules in `modules/` are what the tests call.

Imported slips keep the named person, including the 475 that name a member rather than a head. They get a null event, a null manufacturer serial, a null receiver, and a null issue condition. Accounts from the dump are created disabled, with no password. A seed script creates the first president with a new password. Officers whose old status was `to` are technical officers. `admin`, `faculty`, and `union` become board members.

## Consequences

A department with no current head cannot take a new loan. Old slips stay named to the person on the dump. The event sheet shows people and stickers together and does not assign a sticker to an attendee.
