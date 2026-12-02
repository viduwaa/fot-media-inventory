# Inventory UAT changes

| Screens | Change | Acceptance check |
| --- | --- | --- |
| `S-inventory`, `S-inventory-add`, `S-inventory-unit` | Group equipment by its type. Backfill existing units from their names and let technical officers correct the category. | A camera body, lens, microphone, drone, and battery each appear under the right filter. A category correction appears on the next inventory and picker view. |
| `S-issue-units`, `S-issue-check` | Share the equipment categories and show outstanding units with their open issuance and accountable person. | Selection survives a category change. A unit still out links to its open slip and cannot be selected. A unit checked out during review blocks confirmation. |
| `S-issue-units`, `S-issue-check`, issuance record | Add an optional note for the entire issuance. | A note survives editing the draft and appears in the review, saved slip, and reports. A blank note permits confirmation. |
| `S-event` | Let the president and technical officers edit the event name and start time and add forgotten units to a departmental slip. | Added units appear on the same slip with their actual issuer and issue time. Adding to a fully returned slip makes it partially returned. A competing checkout or a sticker already recorded on the slip is refused. Other offices cannot edit or add units. |
| `S-receive-find`, `S-receive-inspect`, `S-receive-check`, `S-receive-done` | Allow technical officers to receive units they issued. | The issuing technical officer can complete a partial or full return. The slip records that officer as receiver. The president cannot receive. |

Apply database migration `0006_inventory_uat.sql` before deploying the application. Review migrated categories in Inventory and use the unit record to correct any equipment grouped under Other.
