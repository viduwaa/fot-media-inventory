# Legacy PHP source

The old inventory application is not in this repository, and it is not on this machine.

Searched on 2026-11-27 for PHP that mentions `technical_officers`:

- `C:\Projects` (including `fot-media` and `FOTMedia-Web`)
- `D:\xampp\htdocs`
- `C:\Users\Viduwa\Downloads` (the `goingdown` folder holds another copy of the same SQL dump, plus photos)
- `C:\Users\Viduwa\Desktop`
- `C:\Users\Viduwa\Documents`

No PHP files matched. `gh` is not signed in, so GitHub was not searched.

What that means for the rebuild:

- Screen routes, per-role pages, and request-level validation cannot be recovered.
- The only application evidence is the MariaDB dump in `docs/if0_38952671_inventory.sql`, plus PHP `password_hash` bcrypt values in `technical_officers.password`.
- Login rules for `admin`, `to`, `faculty`, and `union` stay unknown until someone supplies the old tree.

The dump contains live password hashes and student names. Keep it out of a public remote.
