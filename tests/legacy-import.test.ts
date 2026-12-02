import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { registrationKey } from "../modules/identity/accounts.ts";
import { parseLegacyDump } from "../modules/import/legacy.ts";

const dumpPath = path.join(process.cwd(), "docs", "if0_38952671_inventory.sql");
const hasDump = fs.existsSync(dumpPath);
const parsed = hasDump ? parseLegacyDump(fs.readFileSync(dumpPath, "utf8")) : undefined;

test("parseLegacyDump counts and active departments", { skip: !hasDump }, () => {
  assert.ok(parsed);
  assert.equal(parsed.departments.length, 7);
  assert.deepEqual(
    parsed.departments.map((department) => department.name).sort(),
    [
      "Announcing",
      "Drone Operator",
      "Graphic Designing",
      "Live Streaming",
      "Photography",
      "Sound",
      "Videography",
    ],
  );
  assert.equal(
    parsed.departments.every((department) => department.isActive),
    true,
  );
  assert.equal(parsed.categories.length, 7);
  assert.equal(parsed.units.length, 127);
  assert.equal(parsed.issuances.length, 532);
  assert.equal(parsed.loanLines.length, 3154);
  assert.equal(parsed.people.length, 24);
  assert.ok(parsed.events.length > 250);
});

test("parseLegacyDump deduplicates people by normalized registration number", { skip: !hasDump }, () => {
  assert.ok(parsed);
  const regKeys = parsed.people
    .map((person) =>
      person.registrationNumber ? registrationKey(person.registrationNumber) : null,
    )
    .filter((value): value is string => value !== null);
  assert.equal(regKeys.length, new Set(regKeys).size);

  const yasith = parsed.people.find(
    (person) =>
      person.registrationNumber &&
      registrationKey(person.registrationNumber) === "ITT/2021/122",
  );
  assert.ok(yasith);
  assert.equal(yasith.displayName, "Yasith Inosh");
  assert.equal(yasith.legacyOfficerId, 17);
  assert.deepEqual(yasith.legacyMemberIds.sort((a, b) => a - b), [11, 19]);

  const theekshana = parsed.people.find(
    (person) =>
      person.registrationNumber &&
      registrationKey(person.registrationNumber) === "ITT/2021/106",
  );
  assert.ok(theekshana);
  assert.equal(theekshana.displayName, "Theekshana Thennakoon");
  assert.equal(theekshana.legacyOfficerId, 1);
  assert.deepEqual(theekshana.legacyMemberIds, [10]);

  const shehara = parsed.people.find(
    (person) =>
      person.registrationNumber &&
      registrationKey(person.registrationNumber) === "ITT/2021/022",
  );
  assert.ok(shehara);
  assert.equal(shehara.displayName, "Shehara");
  assert.equal(shehara.legacyOfficerId, 11);
  assert.deepEqual(shehara.legacyMemberIds, [27]);

  const vidula = parsed.people.find(
    (person) =>
      person.registrationNumber &&
      registrationKey(person.registrationNumber) === "ITT/2022/085",
  );
  assert.ok(vidula);
  assert.equal(vidula.displayName, "Vidula Deneth");
  assert.equal(vidula.legacyOfficerId, 18);
  assert.deepEqual(vidula.legacyMemberIds, [12]);

  const tharusha = parsed.people.find(
    (person) =>
      person.registrationNumber &&
      registrationKey(person.registrationNumber) === "ENT/2020/066",
  );
  assert.ok(tharusha);
  assert.equal(tharusha.displayName, "Tharusha Sashintha");
  assert.equal(tharusha.legacyOfficerId, 14);
  assert.deepEqual(tharusha.legacyMemberIds, [25]);
});

test(
  "parseLegacyDump enforces ADR 0002 import invariants, events, heads, and unit history",
  { skip: !hasDump },
  () => {
    assert.ok(parsed);
    assert.equal(parsed.accounts.length, 15);
    assert.equal(
      parsed.accounts.every((account) => account.passwordHash === null),
      true,
    );

    const offices = parsed.accounts.reduce<Record<string, number>>((acc, account) => {
      acc[account.office] = (acc[account.office] ?? 0) + 1;
      return acc;
    }, {});
    assert.deepEqual(offices, { technical_officer: 7, board_member: 8 });

    const eventSlugs = new Set(parsed.events.map((event) => event.slug));
    assert.equal(
      parsed.issuances.every(
        (slip) =>
          Boolean(slip.eventSlug) &&
          eventSlugs.has(slip.eventSlug) &&
          slip.accountabilityKind === "legacy_named",
      ),
      true,
    );
    const eventNames = new Set(parsed.events.map((event) => event.name));
    for (const expected of [
      "AMT AGM 2026",
      "BatchPhoto Day 20/21",
      "Faculty Meet 2026",
      "Yathra 2026",
    ]) {
      assert.ok(eventNames.has(expected), `Expected event "${expected}"`);
    }

    const heads2025 = parsed.memberships.filter(
      (membership) => membership.role === "head" && membership.year === 2025,
    );
    const heads2026 = parsed.memberships.filter(
      (membership) => membership.role === "head" && membership.year === 2026,
    );
    assert.equal(heads2025.length, 5);
    assert.equal(heads2026.length, 5);
    assert.equal(
      heads2025.every((membership) => membership.endedOn === "2025-12-31"),
      true,
    );
    assert.equal(
      heads2026.every((membership) => membership.endedOn === null),
      true,
    );

    assert.equal(
      parsed.loanLines.every(
        (line) =>
          line.isLegacy === true &&
          line.conditionAtIssue === null &&
          line.receivedByPersonKey === null,
      ),
      true,
    );

    const fot054 = parsed.units.find((unit) => unit.sticker === "FOT054");
    assert.ok(fot054);
    assert.equal(fot054.condition, "has_issues");

    const fot054History = parsed.unitHistory.find(
      (entry) =>
        entry.unitLegacyId === 54 &&
        entry.issuanceLegacyId === 460 &&
        entry.kind === "returned",
    );
    assert.ok(fot054History);
  },
);

test(
  "parseLegacyDump matches the 28 open units on slips 431, 489, 536, 558, and 561",
  { skip: !hasDump },
  () => {
    assert.ok(parsed);
    const openLines = parsed.loanLines.filter((line) => line.returnedAt === null);
    assert.equal(openLines.length, 28);

    const openSlips = [...new Set(openLines.map((line) => line.issuanceLegacyId))].sort(
      (a, b) => a - b,
    );
    assert.deepEqual(openSlips, [431, 489, 536, 558, 561]);

    const outUnits = parsed.units.filter((unit) => unit.availability === "out");
    assert.equal(outUnits.length, 28);

    const openUnitIds = new Set(openLines.map((line) => line.unitLegacyId));
    assert.deepEqual(
      new Set(outUnits.map((unit) => unit.legacyId)),
      openUnitIds,
    );
  },
);
