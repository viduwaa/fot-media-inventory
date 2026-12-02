"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ruleInWords } from "../words.ts";
import { addMember, type MemberFormState } from "./actions.ts";
import { membersHref } from "./query.ts";

const initialState: MemberFormState = { name: "", registrationNumber: "" };

export function MemberForm({ departmentId, q, page }: { departmentId: string; q: string; page: string }) {
  const [state, submit, pending] = useActionState(
    addMember.bind(null, departmentId, q, page), initialState, membersHref("/members/new", { q, page }),
  );
  const [name, setName] = useState(state.name);
  const [registration, setRegistration] = useState(state.registrationNumber);
  const nameInput = useRef<HTMLInputElement>(null);
  const registrationInput = useRef<HTMLInputElement>(null);
  const message = state.error ? ruleInWords(state.error) : undefined;
  const nameError = state.field === "name" ? message : undefined;
  const registrationError = state.field === "registrationNumber" ? message : undefined;

  useEffect(() => {
    if (state.field === "name") nameInput.current?.focus();
    if (state.field === "registrationNumber") registrationInput.current?.focus();
  }, [state]);

  return (
    <form action={submit} className="members-panel members-editor" aria-labelledby="new-member-details">
      <h2 id="new-member-details">Member details</h2>
      {message && !state.field && <p className="note" role="alert">{message}</p>}
      <div className="members-form-field">
        <label htmlFor="member-name">Name</label>
        <input ref={nameInput} id="member-name" name="name" value={name} required autoComplete="off"
          onChange={(event) => setName(event.target.value)}
          aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? "member-name-error" : undefined} />
        {nameError && <p className="member-field-error" id="member-name-error" role="alert">{nameError}</p>}
      </div>
      <div className="members-form-field">
        <label htmlFor="member-registration">Registration number <span>(optional)</span></label>
        <input ref={registrationInput} id="member-registration" name="registrationNumber" value={registration}
          autoComplete="off" autoCapitalize="characters" spellCheck={false}
          onChange={(event) => setRegistration(event.target.value)}
          aria-invalid={registrationError ? true : undefined}
          aria-describedby={registrationError ? "member-registration-error" : undefined} />
        {registrationError && <p className="member-field-error" id="member-registration-error" role="alert">{registrationError}</p>}
      </div>
      <div className="members-editor-actions">
        <button className="primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Add member"}</button>
        <button className="cage-button" type="submit" name="next" value="another" disabled={pending}>Save and add another</button>
      </div>
    </form>
  );
}
