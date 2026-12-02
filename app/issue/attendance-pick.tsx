"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useStepMotion } from "./use-step-motion.ts";

const rowStyle = { willChange: "transform, opacity" };
const listVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.035 } },
};
const rowVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 420, damping: 32 } },
};

export function AttendancePick({
  members,
  selected,
}: {
  members: { id: string; name: string; registrationNumber: string }[];
  selected: string[];
}) {
  const { ready, reduce } = useStepMotion();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(() => new Set(selected));
  const needle = query.trim().toLowerCase().replace(/\s+/g, "");
  const shown = useMemo(
    () =>
      members.filter((member) => {
        if (!needle) return true;
        const name = member.name.toLowerCase().replace(/\s+/g, "");
        const registration = member.registrationNumber.toLowerCase().replace(/\s+/g, "");
        return name.includes(needle) || registration.includes(needle);
      }),
    [members, needle],
  );

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <>
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="person" value={id} />
      ))}
      <label className="search">
        <span className="vh">Search attendance</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name or registration number"
          autoComplete="off"
        />
      </label>
      {members.length === 0 ? (
        <p className="note">This department has no members on the roster yet.</p>
      ) : shown.length === 0 ? (
        <p className="note">No one matches that search.</p>
      ) : (
        <motion.fieldset
          className="choices"
          initial={ready && !reduce ? "hidden" : false}
          animate="visible"
          variants={listVariants}
        >
          <legend className="vh">Attendance</legend>
          {shown.map((member) => {
            const Row = ready && !reduce ? motion.label : "label";
            return (
            <Row
              className="choice"
              key={member.id}
              style={ready && !reduce ? rowStyle : undefined}
              variants={ready && !reduce ? rowVariants : undefined}
            >
              <input
                type="checkbox"
                checked={picked.has(member.id)}
                onChange={() => toggle(member.id)}
              />
              <span>
                {member.name}
                {member.registrationNumber ? ` · ${member.registrationNumber}` : ""}
              </span>
            </Row>
            );
          })}
        </motion.fieldset>
      )}
    </>
  );
}
