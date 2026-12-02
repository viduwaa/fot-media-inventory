# Flight-case UI rollout

Verify each screen in the development build. **Pending** means the design update is outstanding. **Updated** means the change is in source. **Verified** means the updated screen was opened and checked in the browser.

All 23 screens were checked in the development build at 1440px and 375px. Checks used the technical officer, issuing officer, president, and department-head demo accounts. Issue and return tests used a separate development instance.

| Screen | Route | Status | Check |
| --- | --- | --- | --- |
| S-signin · Sign in | `/sign-in` | Verified | Signed-out form and demo sign-in |
| Password | `/password` | Verified | Password form and active account link |
| S-board · Equipment board | `/board` | Verified | Five seeded stickers and shared navigation |
| S-inventory · Inventory | `/inventory` | Verified | Mobile menu and withheld filter |
| S-inventory-add · Add a unit | `/inventory/new` | Verified | Technical officer form and president redirect |
| S-inventory-unit · Unit record | `/inventory/[sticker]` | Verified | FOT054 record and withheld label |
| S-issue-department · Department | `/issue` | Verified | Department and accountable head selection |
| S-issue-event · Event | `/issue/event` | Verified | Continue without an event |
| S-issue-attendance · Attendance | `/issue/attendance` | Verified | Attendance step and draft progression |
| S-issue-units · Units | `/issue/units` | Verified | Sticker selection and condition |
| S-issue-check · Check issue | `/issue/check` | Verified | Issue summary and confirmation |
| S-issue-done · Issue receipt | `/issue/done` | Verified | Slip 559 receipt and Board update |
| S-receive-find · Open slips | `/receive` | Verified | Open slips and eligible handoff |
| S-receive-inspect · Inspect return | `/receive/[slipId]` | Verified | Condition and issue note; own-slip restriction |
| S-receive-check · Check return | `/receive/[slipId]/check` | Verified | Return summary and issue note |
| S-receive-done · Return receipt | `/receive/[slipId]/done` | Verified | Partial-return receipt and Board update |
| S-event · Event detail | `/event/[eventId]` | Verified | Batch photo day and slip records |
| Reports index | `/reports` | Verified | Report destinations |
| S-report-outstanding · Outstanding units | `/reports/outstanding` | Verified | Outstanding gear ledger |
| S-report-event · Event report | `/reports/event` | Verified | Event selector and report output |
| S-report-member · Person report | `/reports/member` | Verified | Person selector and accountability output |
| S-accounts · Accounts | `/accounts` | Verified | President’s account panels and department-head redirect |
| S-department-members · Department members | `/members` | Verified | Department-head roster and president redirect |

The root URL redirects to sign-in and has no independent screen.
