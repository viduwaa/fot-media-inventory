import { departmentSlug, registrationKey } from "../identity/accounts.ts";

export type LegacyDepartment = {
  legacyId: number | null;
  name: string;
  slug: string;
  isActive: boolean;
};

export type LegacyPerson = {
  key: string;
  displayName: string;
  registrationNumber: string | null;
  email: string | null;
  legacyOfficerId: number | null;
  legacyMemberIds: number[];
};

export type LegacyAccount = {
  personKey: string;
  office: "technical_officer" | "board_member";
  passwordHash: null;
};

export type LegacyMembership = {
  personKey: string;
  departmentLegacyId: number;
  role: "head" | "member";
  startedOn: string;
  endedOn: string | null;
  year: number | null;
};

export type LegacyCategory = {
  legacyId: number;
  name: string;
  description: string;
};

export type LegacyUnit = {
  legacyId: number;
  sticker: string;
  shortName: string;
  description: string;
  categoryLegacyId: number | null;
  manufacturerSerial: null;
  availability: "in_room" | "out";
  condition: "good" | "has_issues";
};

export type LegacyEvent = {
  slug: string;
  name: string;
  startsAt: string;
  endsAt: string;
};

export type LegacyIssuance = {
  legacyId: number;
  slipNumber: number;
  departmentLegacyId: number;
  accountablePersonKey: string;
  issuerPersonKey: string;
  eventSlug: string;
  issuedAt: string;
  note: string;
  accountabilityKind: "legacy_named";
};

export type LegacyLoanLine = {
  legacyId: number;
  isLegacy: true;
  issuanceLegacyId: number;
  unitLegacyId: number;
  issuedByPersonKey: string;
  conditionAtIssue: null;
  conditionAtReturn: "good" | "has_issues" | null;
  returnedAt: string | null;
  receivedByPersonKey: null;
  note: string;
};

export type LegacyUnitHistory = {
  unitLegacyId: number;
  issuanceLegacyId: number;
  kind: "returned";
  body: string;
  recordedAt: string;
};

export type ParsedLegacyDump = {
  departments: LegacyDepartment[];
  people: LegacyPerson[];
  accounts: LegacyAccount[];
  memberships: LegacyMembership[];
  categories: LegacyCategory[];
  units: LegacyUnit[];
  events: LegacyEvent[];
  issuances: LegacyIssuance[];
  loanLines: LegacyLoanLine[];
  unitHistory: LegacyUnitHistory[];
};

const LEGACY_DEPARTMENT_MAP: Record<number, { name: string; slug: string }> = {
  2: { name: "Live Streaming", slug: "live-streaming" },
  3: { name: "Photography", slug: "photography" },
  4: { name: "Videography", slug: "videography" },
  5: { name: "Drone Operator", slug: "drone-operator" },
  7: { name: "Sound", slug: "sound" },
};

const NEW_ACTIVE_DEPARTMENTS: { name: string; slug: string }[] = [
  { name: "Announcing", slug: "announcing" },
  { name: "Graphic Designing", slug: "graphic-designing" },
];

// `department_members` row 25 ("Tharusha -") omitted Tharusha Sashintha's reg number.
const LEGACY_MEMBER_REG_OVERRIDES: Record<number, string> = {
  25: "ENT/2020/066",
};

const BRACKETED_REG_RE =
  /[\{\[\(][^}\]\)]*\b(?:itt|ent|bst|amt|bpt|eet|mtt)\s*\/?\s*\d{4}[^}\]\)]*[\}\]\)]/gi;
const INLINE_REG_RE = /\b(?:itt|ent|bst|amt|bpt|eet|mtt)\s*\/?\s*\d{4}\s*\/?\s*\d+\b/i;
const NAME_WORD_RE = /^[A-Za-z.']+$/;
const FOURTEEN_DAYS_MS = 14 * 86_400_000;

function decodeSqlEscape(char: string): string {
  switch (char) {
    case "n":
      return "\n";
    case "r":
      return "\r";
    case "t":
      return "\t";
    case "0":
      return "\0";
    default:
      return char;
  }
}

export function parseInsertRows(sql: string, table: string): (string | null)[][] {
  const rows: (string | null)[][] = [];
  const pattern = new RegExp(`INSERT INTO \`${table}\` VALUES ([\\s\\S]*?);`, "g");

  for (const match of sql.matchAll(pattern)) {
    const body = match[1];
    let i = 0;

    while (i < body.length) {
      if (body[i] !== "(") {
        i += 1;
        continue;
      }
      i += 1;
      const row: (string | null)[] = [];

      while (i < body.length) {
        while (i < body.length && (body[i] === " " || body[i] === "\t")) {
          i += 1;
        }
        if (body[i] === "'") {
          i += 1;
          let value = "";
          while (i < body.length) {
            if (body[i] === "\\") {
              value += decodeSqlEscape(body[i + 1] ?? "");
              i += 2;
            } else if (body[i] === "'" && body[i + 1] === "'") {
              value += "'";
              i += 2;
            } else if (body[i] === "'") {
              i += 1;
              break;
            } else {
              value += body[i];
              i += 1;
            }
          }
          row.push(value);
        } else {
          let value = "";
          while (i < body.length && body[i] !== "," && body[i] !== ")") {
            value += body[i];
            i += 1;
          }
          const trimmed = value.trim();
          row.push(trimmed === "NULL" ? null : trimmed);
        }

        while (i < body.length && (body[i] === " " || body[i] === "\t")) {
          i += 1;
        }
        if (body[i] === ",") {
          i += 1;
        } else if (body[i] === ")") {
          i += 1;
          break;
        }
      }

      rows.push(row);
    }
  }

  return rows;
}

export function normalizeRegistrationNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = /^([A-Za-z]+)[/\s-]*(\d{4})[/\s-]*(\d+)$/.exec(trimmed);
  if (match) {
    return `${match[1].toUpperCase()}/${match[2]}/${match[3]}`;
  }
  return trimmed.toUpperCase();
}

/** Extracts an occasion/event title from the first non-empty line of a legacy issuance reason. */
export function extractLegacyEventTitle(raw: string): string {
  const firstNonEmpty =
    (raw ?? "")
      .split(/\r?\n/)
      .map((part) => part.trim())
      .find((part) => part.length > 0) ?? "";

  let line = firstNonEmpty.replace(BRACKETED_REG_RE, "").trim();

  const inlineMatch = INLINE_REG_RE.exec(line);
  if (inlineMatch && inlineMatch.index > 0) {
    const prefix = line
      .slice(0, inlineMatch.index)
      .replace(/[-–,:(\[\{\s]+$/, "")
      .trim();
    const tokens = prefix.split(/\s+/).filter(Boolean);
    if (
      tokens.length >= 4 &&
      NAME_WORD_RE.test(tokens[tokens.length - 1]) &&
      NAME_WORD_RE.test(tokens[tokens.length - 2])
    ) {
      line = tokens.slice(0, -2).join(" ");
    } else {
      line = prefix;
    }
  }

  line = line
    .replace(/\s+/g, " ")
    .replace(/[-–,:(\[\{]+\s*$/, "")
    .trim();

  return line || "Legacy issuance";
}

function normalizeEventKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function titleCaseScore(title: string): number {
  const isLower = title === title.toLowerCase();
  const isUpper = title === title.toUpperCase();
  if (!isLower && !isUpper) return 2;
  if (!isLower) return 1;
  return 0;
}

function pickBetterEventTitle(current: string, candidate: string): string {
  return titleCaseScore(candidate) > titleCaseScore(current) ? candidate : current;
}

function splitOfficerLogin(raw: string | null): {
  registrationNumber: string | null;
  email: string | null;
} {
  if (!raw) return { registrationNumber: null, email: null };
  const trimmed = raw.trim();
  if (!trimmed) return { registrationNumber: null, email: null };
  if (trimmed.includes("@")) {
    return { registrationNumber: null, email: trimmed.toLowerCase() };
  }
  return {
    registrationNumber: normalizeRegistrationNumber(trimmed),
    email: null,
  };
}

function splitMemberName(raw: string, memberId?: number): {
  displayName: string;
  registrationNumber: string | null;
} {
  const trimmed = raw.trim();
  const overrideReg = memberId !== undefined ? LEGACY_MEMBER_REG_OVERRIDES[memberId] : undefined;
  const hyphenIndex = trimmed.indexOf("-");
  if (hyphenIndex === -1) {
    return {
      displayName: trimmed,
      registrationNumber: overrideReg ?? null,
    };
  }
  const namePart = trimmed.slice(0, hyphenIndex).trim();
  const regPart = trimmed.slice(hyphenIndex + 1).trim();
  return {
    displayName: namePart || trimmed,
    registrationNumber: normalizeRegistrationNumber(regPart) ?? overrideReg ?? null,
  };
}

function nameQualityScore(name: string): number {
  let score = name.length;
  if (/^admin\b/i.test(name)) score -= 100;
  if (/^([A-Za-z]\.){2,}/.test(name)) score -= 50;
  if (name.includes(" ")) score += 20;
  if (/[A-Z][a-z]+\s+[A-Z][a-z]+/.test(name)) score += 15;
  return score;
}

function pickBetterName(current: string, candidate: string): string {
  return nameQualityScore(candidate) > nameQualityScore(current) ? candidate : current;
}

function colomboTimestampToIso(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T00:00:00+05:30`).toISOString();
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed.replace(" ", "T")}+05:30`).toISOString();
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid legacy timestamp: ${raw}`);
  }
  return parsed.toISOString();
}

function extractCalendarDate(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  return colomboTimestampToIso(trimmed).slice(0, 10);
}

function mapLegacyOffice(status: string): "technical_officer" | "board_member" {
  return status.trim().toLowerCase() === "to" ? "technical_officer" : "board_member";
}

export function parseLegacyDump(sql: string): ParsedLegacyDump {
  const rawDepartments = parseInsertRows(sql, "departments");
  const rawOfficers = parseInsertRows(sql, "technical_officers");
  const rawMembers = parseInsertRows(sql, "department_members");
  const rawCategories = parseInsertRows(sql, "item_categories");
  const rawItems = parseInsertRows(sql, "items");
  const rawIssuances = parseInsertRows(sql, "issuances");
  const rawLines = parseInsertRows(sql, "issuance_items");

  const departments: LegacyDepartment[] = [];
  const seenSlugs = new Set<string>();

  for (const row of rawDepartments) {
    const legacyId = Number(row[0]);
    const rawName = (row[1] ?? "").trim();
    const mapped = LEGACY_DEPARTMENT_MAP[legacyId];
    const name = mapped?.name ?? rawName;
    const slug = mapped?.slug ?? departmentSlug(name);
    seenSlugs.add(slug);
    departments.push({
      legacyId,
      name,
      slug,
      isActive: true,
    });
  }

  for (const extra of NEW_ACTIVE_DEPARTMENTS) {
    if (!seenSlugs.has(extra.slug)) {
      seenSlugs.add(extra.slug);
      departments.push({
        legacyId: null,
        name: extra.name,
        slug: extra.slug,
        isActive: true,
      });
    }
  }

  const peopleByKey = new Map<string, LegacyPerson>();
  const officerIdToKey = new Map<number, string>();
  const memberIdToKey = new Map<number, string>();
  const memberIdToDeptId = new Map<number, number>();
  const accounts: LegacyAccount[] = [];
  const accountKeys = new Set<string>();

  for (const row of rawOfficers) {
    const officerId = Number(row[0]);
    const displayName = (row[1] ?? "").trim();
    const status = row[2] ?? "";
    const { registrationNumber, email } = splitOfficerLogin(row[3]);
    const regKey = registrationNumber ? registrationKey(registrationNumber) : "";
    const personKey = regKey
      ? `reg:${regKey}`
      : email
        ? `email:${email}`
        : `officer:${officerId}`;

    officerIdToKey.set(officerId, personKey);

    const existing = peopleByKey.get(personKey);
    if (existing) {
      existing.displayName = pickBetterName(existing.displayName, displayName);
      if (!existing.registrationNumber && registrationNumber) {
        existing.registrationNumber = registrationNumber;
      }
      if (!existing.email && email) {
        existing.email = email;
      }
      if (existing.legacyOfficerId === null) {
        existing.legacyOfficerId = officerId;
      }
    } else {
      peopleByKey.set(personKey, {
        key: personKey,
        displayName,
        registrationNumber,
        email,
        legacyOfficerId: officerId,
        legacyMemberIds: [],
      });
    }

    if (!accountKeys.has(personKey)) {
      accountKeys.add(personKey);
      accounts.push({
        personKey,
        office: mapLegacyOffice(status),
        passwordHash: null,
      });
    }
  }

  const memberships: LegacyMembership[] = [];
  const seenMemberships = new Set<string>();

  for (const row of rawMembers) {
    const memberId = Number(row[0]);
    const departmentLegacyId = Number(row[1]);
    const { displayName, registrationNumber } = splitMemberName(row[2] ?? "", memberId);
    const role = row[3] === "head" ? "head" : "member";
    const createdAt = (row[4] ?? "").trim();
    const startedOn = /^\d{4}-\d{2}-\d{2}/.test(createdAt)
      ? createdAt.slice(0, 10)
      : "2025-01-01";
    const year = role === "head" ? Number(startedOn.slice(0, 4)) : null;

    const regKey = registrationNumber ? registrationKey(registrationNumber) : "";
    const personKey = regKey ? `reg:${regKey}` : `member:${memberId}`;

    memberIdToKey.set(memberId, personKey);
    memberIdToDeptId.set(memberId, departmentLegacyId);

    const existing = peopleByKey.get(personKey);
    if (existing) {
      existing.displayName = pickBetterName(existing.displayName, displayName);
      if (!existing.registrationNumber && registrationNumber) {
        existing.registrationNumber = registrationNumber;
      }
      if (!existing.legacyMemberIds.includes(memberId)) {
        existing.legacyMemberIds.push(memberId);
      }
    } else {
      peopleByKey.set(personKey, {
        key: personKey,
        displayName,
        registrationNumber,
        email: null,
        legacyOfficerId: null,
        legacyMemberIds: [memberId],
      });
    }

    if (role === "head" && year !== null) {
      const legacyKey = `${personKey}:${departmentLegacyId}:head:${year}`;
      if (!seenMemberships.has(legacyKey)) {
        seenMemberships.add(legacyKey);
        memberships.push({
          personKey,
          departmentLegacyId,
          role: "head",
          startedOn,
          endedOn: `${year}-12-31`,
          year,
        });
      }
      if (year < 2026) {
        const carryKey = `${personKey}:${departmentLegacyId}:head:2026`;
        if (!seenMemberships.has(carryKey)) {
          seenMemberships.add(carryKey);
          memberships.push({
            personKey,
            departmentLegacyId,
            role: "head",
            startedOn: "2026-01-01",
            endedOn: null,
            year: 2026,
          });
        }
      }
    } else {
      const membershipKey = `${personKey}:${departmentLegacyId}:member`;
      if (!seenMemberships.has(membershipKey)) {
        seenMemberships.add(membershipKey);
        memberships.push({
          personKey,
          departmentLegacyId,
          role: "member",
          startedOn,
          endedOn: null,
          year: null,
        });
      }
    }
  }

  const categories: LegacyCategory[] = rawCategories.map((row) => ({
    legacyId: Number(row[0]),
    name: (row[1] ?? "").trim(),
    description: (row[2] ?? "").trim(),
  }));

  // Group issuances sharing the same normalized event title within a 14-day window
  type EventGroup = {
    name: string;
    firstDate: string;
    lastDate: string;
    lastTime: number;
    slipIds: number[];
  };

  const eventCandidates = rawIssuances
    .map((row) => {
      const legacyId = Number(row[0]);
      const note = (row[3] ?? "").trim();
      const issueDate = extractCalendarDate(row[4] ?? row[6] ?? "");
      const title = extractLegacyEventTitle(note);
      return { legacyId, issueDate, title, key: normalizeEventKey(title) || "legacy-issuance" };
    })
    .sort((a, b) => a.issueDate.localeCompare(b.issueDate) || a.legacyId - b.legacyId);

  const groupsByKey = new Map<string, EventGroup[]>();
  const orderedGroups: EventGroup[] = [];

  for (const item of eventCandidates) {
    const time = Date.parse(`${item.issueDate}T00:00:00Z`);
    const existingList = groupsByKey.get(item.key) ?? [];
    let matched: EventGroup | undefined;
    for (let i = existingList.length - 1; i >= 0; i -= 1) {
      if (Math.abs(time - existingList[i].lastTime) <= FOURTEEN_DAYS_MS) {
        matched = existingList[i];
        break;
      }
    }
    if (!matched) {
      matched = {
        name: item.title,
        firstDate: item.issueDate,
        lastDate: item.issueDate,
        lastTime: time,
        slipIds: [],
      };
      existingList.push(matched);
      groupsByKey.set(item.key, existingList);
      orderedGroups.push(matched);
    } else {
      if (item.issueDate > matched.lastDate) {
        matched.lastDate = item.issueDate;
        matched.lastTime = time;
      }
      matched.name = pickBetterEventTitle(matched.name, item.title);
    }
    matched.slipIds.push(item.legacyId);
  }

  const events: LegacyEvent[] = [];
  const usedEventSlugs = new Set<string>();
  const slipToEventSlug = new Map<number, string>();

  for (const group of orderedGroups) {
    const baseSlug = `legacy-${departmentSlug(group.name) || "event"}-${group.firstDate}`;
    let slug = baseSlug;
    let suffix = 2;
    while (usedEventSlugs.has(slug)) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    usedEventSlugs.add(slug);
    events.push({
      slug,
      name: group.name,
      startsAt: colomboTimestampToIso(group.firstDate),
      endsAt: colomboTimestampToIso(group.lastDate),
    });
    for (const slipId of group.slipIds) {
      slipToEventSlug.set(slipId, slug);
    }
  }

  const slipToIssuerKey = new Map<number, string>();
  const issuances: LegacyIssuance[] = rawIssuances.map((row) => {
    const legacyId = Number(row[0]);
    const officerId = Number(row[1]);
    const memberId = Number(row[2]);
    const note = (row[3] ?? "").trim();
    const issueDate = row[4] ?? "";
    const createdAt = row[6] ?? "";
    const issuerPersonKey = officerIdToKey.get(officerId);
    const accountablePersonKey = memberIdToKey.get(memberId);
    const departmentLegacyId = memberIdToDeptId.get(memberId);
    const eventSlug = slipToEventSlug.get(legacyId);

    if (!issuerPersonKey) {
      throw new Error(`Missing officer ${officerId} for issuance ${legacyId}`);
    }
    if (!accountablePersonKey || departmentLegacyId === undefined) {
      throw new Error(`Missing department member ${memberId} for issuance ${legacyId}`);
    }
    if (!eventSlug) {
      throw new Error(`Missing event slug for issuance ${legacyId}`);
    }

    slipToIssuerKey.set(legacyId, issuerPersonKey);
    const issuedAt = colomboTimestampToIso(createdAt || issueDate);

    return {
      legacyId,
      slipNumber: legacyId,
      departmentLegacyId,
      accountablePersonKey,
      issuerPersonKey,
      eventSlug,
      issuedAt,
      note,
      accountabilityKind: "legacy_named",
    };
  });

  const openUnitIds = new Set<number>();
  const unitsWithIssues = new Set<number>();
  const unitHistory: LegacyUnitHistory[] = [];

  const loanLines: LegacyLoanLine[] = rawLines.map((row) => {
    const legacyId = Number(row[0]);
    const issuanceLegacyId = Number(row[1]);
    const unitLegacyId = Number(row[2]);
    const returnedQty = Number(row[4] ?? 0);
    const returnDate = row[5];
    const returnCondRaw = (row[6] ?? "good").trim().toLowerCase();
    const updatedAt = row[8] ?? "";
    const returnNote = (row[9] ?? "").trim();

    const issuedByPersonKey = slipToIssuerKey.get(issuanceLegacyId);
    if (!issuedByPersonKey) {
      throw new Error(`Missing issuance ${issuanceLegacyId} for line ${legacyId}`);
    }

    const returned = returnedQty > 0;
    if (!returned) {
      openUnitIds.add(unitLegacyId);
    }

    let conditionAtReturn: "good" | "has_issues" | null = null;
    let returnedAt: string | null = null;
    if (returned) {
      const hasIssues = returnCondRaw === "damaged" || returnCondRaw === "lost";
      if (hasIssues) {
        unitsWithIssues.add(unitLegacyId);
      }
      conditionAtReturn = hasIssues ? "has_issues" : "good";
      returnedAt = colomboTimestampToIso(returnDate || updatedAt);
      if (conditionAtReturn === "has_issues") {
        unitHistory.push({
          unitLegacyId,
          issuanceLegacyId,
          kind: "returned",
          body: returnNote || `Returned with issues (legacy record: ${returnCondRaw}).`,
          recordedAt: returnedAt,
        });
      }
    }

    return {
      legacyId,
      isLegacy: true,
      issuanceLegacyId,
      unitLegacyId,
      issuedByPersonKey,
      conditionAtIssue: null,
      conditionAtReturn,
      returnedAt,
      receivedByPersonKey: null,
      note: returnNote,
    };
  });

  const units: LegacyUnit[] = rawItems.map((row) => {
    const legacyId = Number(row[0]);
    const sticker = (row[1] ?? "").trim().toUpperCase();
    const shortName = (row[2] ?? "").trim();
    const description = (row[3] ?? "").trim();
    const categoryLegacyId = row[4] !== null ? Number(row[4]) : null;
    const isOut = openUnitIds.has(legacyId);

    return {
      legacyId,
      sticker,
      shortName,
      description,
      categoryLegacyId,
      manufacturerSerial: null,
      availability: isOut ? "out" : "in_room",
      condition: unitsWithIssues.has(legacyId) ? "has_issues" : "good",
    };
  });

  return {
    departments,
    people: [...peopleByKey.values()],
    accounts,
    memberships,
    categories,
    units,
    events,
    issuances,
    loanLines,
    unitHistory,
  };
}
