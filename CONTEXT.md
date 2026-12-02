# FOT Media inventory

The Faculty of Technology Media unit lends its own gear to its own departments for shoots, streams, and events. A technical officer receives the gear back, including gear they issued.

## Language

**Sticker**:
The code on the physical tag, such as `FOT001`.
It never changes.
_Avoid_: calling the sticker a serial. The manufacturer serial is a different number.

**Manufacturer serial**:
The number printed by the maker, stored beside the sticker.
It may be blank until someone reads it off the body.

**Unit**:
One physical piece of gear.
It has a sticker, an optional manufacturer serial, an equipment category, a condition, and an availability.
_Avoid_: quantity. One row is one unit.

**Equipment category**:
What kind of gear a unit is, such as Cameras, Lenses & Filters, Microphones, Drones, or Batteries.

**Condition**:
What the last inspection saw: `good` or `has_issues`.
A unit with issues can still leave the room. The issuing officer records the issues on the line.

**Availability**:
Where the unit is for lending: `in_room`, `out`, or `withheld`.
Withheld means it is in the unit's care for repair and cannot be issued.
Condition does not set availability.

**Department**:
A crew: Photography, Videography, Announcing, Live Streaming, Graphic Designing, or any department added by the president.
A department has one head each calendar year. The current head is this year's head.

**Person**:
Someone the unit can name.
A member is a person with no login.
An officer is a person with an account.

**Account**:
A login for one office: technical officer, president, vice president, department head, or board member.
The president or vice president sets the first password. The person can change it later. The desk stores a hash.
A person has at most one office.
A technical officer may also be the head of a department. Those permissions add.

**Technical officer**:
The only office that adds units, edits their categories and condition, withholds a unit, appends a repair note, and receives gear. Technical officers and the president can issue gear, edit events, and add forgotten units to an event's existing issuance.

**Department head**:
Reads the room and the slips, generates reports, and adds members of their own department.
They do not issue and they do not edit units.
On a new slip the current year's head is the accountable person for their department.

**Attendance**:
People from that department's roster named on one issuance because they went.
An attendance row lends nothing. It does not say who carried which camera.

**Event**:
A named occasion.
Many departmental issuances may point at one event.
An issuance may have no event.

**Issuance**:
One counter slip with a department, a snapshotted accountable person, an original issuer, an optional note, and one or more units.
Status is derived from the lines: `issued`, `partially returned`, or `returned`.

**Loan line**:
One unit on one issuance.
It stores who issued the unit, its condition at issue, and, after return, its condition at return and which technical officer received it.
An added line records when that unit left the room.
