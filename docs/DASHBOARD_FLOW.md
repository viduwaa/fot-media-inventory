# Dashboard flow

Source of truth for screens. Words are in `CONTEXT.md`. Roles and import are in `docs/adr/0002-roles-and-separation-of-duties.md`.

An agent implements one screen id and stops when that screen's done-when line is true. Permission checks call `can` in `modules/identity/permissions.ts`. Issue and receive call `canConfirmIssue` and `canReceive`.

## Design

**Cage.** The interface is an open flight case. A green rim holds the wordmark and the role-specific links. The desktop sidebar becomes a menu on narrow screens. The cool bench holds light work panels and ruled ledgers. Lime label tape marks the current menu and lending step. The Board puts the unit stickers in compartments by availability. Use IBM Plex Sans for the interface and monospace for stickers and ledger labels. Give each workflow step one primary action.

See [Flight-case UI rollout](UI-ROLLOUT.md) for each screen's update and verification status.

**Check.** Issue and receive end on a summary. Confirm is the only lending write. Change returns to the earlier step with the answers kept.

**Returns.** Only a technical officer can receive a slip. A technical officer can receive gear they issued. Each return records who received the unit.

**Head.** A new slip is accountable to the department's current head. There is no step that picks a member as the borrower.

**Attendance.** Names from that department's roster. They do not create loan lines.

**Derived status.** `issued`, `partially returned`, or `returned` comes from the lines.

## Roles

| Office | Issue and receive | Edit events and add issued units | Edit units | Read and reports | Accounts and appoint head | Own department members |
| --- | --- | --- | --- | --- | --- | --- |
| technical officer | yes | yes | yes | yes | no | no |
| president | issue only | yes | no | yes | yes | no |
| vice president | no | no | no | yes | yes | no |
| department head | no | no | no | yes | no | yes |
| board member | no | no | no | yes | no | no |

Members do not sign in.

## Sign in — `S-signin`

The sign-in screen shows the FOT Media logo and the full system name. Enter a name, registration number, or email and a password. The password is hidden by default and can be revealed from the field. A failed sign-in leaves the password field empty and shows a general error.

Done when the board is open, or the form shows the failure and the password field is empty.

## Settings — `S-settings`

The account controls show the signed-in person's name and role alongside Settings and Sign out. On narrow screens these controls are in the Menu. Settings shows the person's account, appearance preferences, and the password change form. Appearance changes apply immediately and are saved in the current browser.

Done when an officer can change their password, reload with the selected appearance, and sign out to the sign-in screen.

## Board — `S-board`

Counts: units out, open issuances, events this month.

Each open issuance is two columns on a wide screen. The first names the event, shows up to three units and gives one count of units still out. Flag units that left with issues, using a count when only some of the outstanding units were affected. The second names the department, the accountable person, and the issuer. The row opens the issuance record. Any signed-in office can read that record and export it. The Return action is offered only when `canReceive` is ok.

Done when a fully returned slip is absent.

## Inventory — `S-inventory`, `S-inventory-add`, `S-inventory-unit`

List stickers, names, equipment categories, condition, and availability. Search the inventory and combine category, condition, and availability filters. Paginate the matching results and keep the filter context when returning from a unit record. Technical officers see Add, category, condition, withhold, release, repair, and note. Other offices get the same pages without those commands.

Add starts availability at `in_room` or `withheld`, never `out`. Manufacturer serial may be blank.

Update condition is refused while availability is `out`.

Done when a withheld unit is missing from the issue picker, and a Has issues unit that is in the room is still pickable.

## Issue

| Screen | What happens |
| --- | --- |
| `S-issue-department` | The president or a technical officer picks a department. The current head is shown. No head: stop. |
| `S-issue-event` | Pick an event, create one, or leave none. |
| `S-issue-attendance` | Mark people from that roster. |
| `S-issue-units` | Search equipment and filter by category. Select in-room units across searches and categories. Show units still out with their open issuance and accountable person. Record the condition of each selected unit and an optional note for the issuance. |
| `S-issue-check` | Review the note and issuance details, including each unit's sticker, name, and condition. Flag unavailable units, link their open issuances where applicable, and keep the rest of the draft when editing. Confirm calls `canConfirmIssue`, then writes the slip, lines, attendance, and sets units `out`. |
| `S-issue-done` | Slip id. The board lists it as issued. |

## Receive

| Screen | What happens |
| --- | --- |
| `S-receive-find` | Open issuances with one outstanding count per slip. Return opens inspection for an eligible officer. |
| `S-receive-inspect` | The receiving officer sees the issuance details and one row per outstanding unit. If `canReceive` fails, stop. Otherwise mark each returning unit Good or Has issues and add a note for issues. Unmarked stays out. |
| `S-receive-check` | Review the units coming back and those staying out. Edit preserves the draft. Confirm writes return snapshots and sets marked units `in_room`. Has issues does not withhold. |
| `S-receive-done` | Status from the lines. Partial slips stay on the board. |

## Event — `S-event`

Groups each departmental issuance: head, issuer, attendance, stickers, both condition snapshots. The event shows its date and time. Each slip shows when it was issued. Each returned line shows when it came back. Adding a name inserts attendance only.

The technical officer and president can edit the event name and start time and add units to a departmental issuance, including one whose earlier units have all returned. Use the same equipment picker and require review before confirming. The issuance keeps its original accountable person. Each added loan line records its issuer, issue time, and condition. A sticker already on the slip requires a new issuance for another checkout.

Done when a permitted officer can edit the event or add overlooked in-room units, a concurrent checkout leaves those units on only one slip, and the event shows who added each unit and when.

## Reports

`S-report-event`, `S-report-member`, `S-report-outstanding`. Reports opens by event. Its report navigation switches between all three views. Every office that can `report` may open them. They do not write a slip.

`S-report-outstanding` lists open lines with the sticker, slip, department, accountable person, issue time, and event. Search across those records, filter by department and issue date, and order oldest or newest first. After a faithful import that is the 28 units on slips 431, 489, 536, 558, and 561.

`S-report-event` lets users find events by name and date. Each event report shows its date and time and lets users filter departmental issuances by department and status. Expand an issuance for attendance, stickers, both condition snapshots, and return times.

`S-report-member` lets users find a person by name or registration number. Their report shows attended and accountable issuances and supports relationship and department filters. Attendance does not assign a unit. Report result pages preserve applied criteria while paging and returning from a selected event or person.

## Accounts — `S-accounts`, `S-department-members`

`S-accounts` is for the president and vice president. They create a technical officer or a board member with a name and a password the two of them choose. They appoint a department head for a calendar year. The head used for a new issue, for adding members, and for attendance is the head of the current year. A later year is a record until that year arrives. They do not add ordinary members. The president can also add departments.

Find accounts by name, registration number, and role. Browse head appointments by year and department, or search by head. Review the selected department, year, recorded head, and proposed head before confirming an appointment.

`S-department-members` is for the current year's head of a department. They add members of that department only. A member has no login. A technical officer who is also the head keeps the technical officer office, and the head permissions add.

Search the department roster by name or registration number. Keep the search and page when opening the add form or returning to the roster. The form keeps entered values when validation fails and supports adding another member after saving.

## Import

`scripts/import-legacy.ts` reads `docs/if0_38952671_inventory.sql`. It keeps old ids for categories, departments, units, issuances, and lines. It does not copy password hashes and does not create events from reason text.
