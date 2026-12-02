import { redirect } from "next/navigation";
import {
  departmentById,
  deskActions,
  headIdOf,
  listPeople,
} from "../../../modules/db/identity.ts";
import { personAtDesk } from "../../session.ts";
import { IssueTrail } from "../../trail.tsx";
import { AttendancePick } from "../attendance-pick.tsx";
import { saveAttendance } from "../actions.ts";
import { readIssueDraft } from "../draft.ts";

export const metadata = { title: "Attendance" };

export default async function IssueAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const person = await personAtDesk();
  if (!deskActions(person.office).issue) redirect("/board");
  const draft = await readIssueDraft();
  const department = await departmentById(draft.departmentId);
  if (!department || !(await headIdOf(department.id))) redirect("/issue");
  if (draft.eventMode === "unset") redirect("/issue/event");
  const [{ edit }, people] = await Promise.all([searchParams, listPeople()]);
  const peopleById = new Map(people.map((item) => [item.id, item]));
  const members = department.memberIds
    .map((id) => peopleById.get(id))
    .filter((member): member is NonNullable<typeof member> => member !== undefined);

  return (
    <>
      <header className="work-header">
        <div>
          <h1>Mark attendance</h1>
          <p className="lead">
            These names are attendance for {department.name}. A name here does not
            take a camera.
          </p>
        </div>
      </header>
      <IssueTrail current="attendance" />
      <form action={saveAttendance}>
        {edit === "review" && <input type="hidden" name="edit" value="review" />}
        <AttendancePick
          members={members.map((member) => ({
            id: member.id,
            name: member.name,
            registrationNumber: member.registrationNumber,
          }))}
          selected={draft.attendanceIds}
        />
        <button className="primary" type="submit">
          {edit === "review" ? "Save and review" : "Pick units"}
        </button>
      </form>
    </>
  );
}
