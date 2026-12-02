"use client";

import { useState } from "react";

export function ConditionPick({
  defaultCondition,
}: {
  defaultCondition: "good" | "has_issues";
}) {
  const [condition, setCondition] = useState(defaultCondition);

  return (
    <fieldset className="choices">
      <legend className="vh">Condition</legend>
      <label className="choice">
        <input
          type="radio"
          name="condition"
          value="good"
          checked={condition === "good"}
          onChange={() => setCondition("good")}
        />
        <span>Good</span>
      </label>
      <label className="choice">
        <input
          type="radio"
          name="condition"
          value="has_issues"
          checked={condition === "has_issues"}
          onChange={() => setCondition("has_issues")}
        />
        <span>Has issues</span>
      </label>
      {condition === "has_issues" ? (
        <label className="issue-note">
          <span>What is the issue</span>
          <textarea name="issueNote" required rows={3} />
        </label>
      ) : null}
    </fieldset>
  );
}
