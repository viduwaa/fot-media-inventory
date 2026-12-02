import Link from "next/link";
import { deskActions } from "../../modules/db/identity.ts";
import { listCategories, listUnits } from "../../modules/db/inventory.ts";
import { RoomIcon } from "../room-icon.tsx";
import { personAtDesk } from "../session.ts";
import { conditionInWords } from "../words.ts";
import { availabilityLabels, UnitStatus } from "./unit-status.tsx";
import {
  conditions, inventoryHref, inventoryUnitHref, readInventoryQuery,
  type InventoryQuery, type InventorySearchParams,
} from "./query.ts";
import "./inventory.css";

export const metadata = { title: "Inventory" };

const pageSize = 25;
const stickerOrder = new Intl.Collator("en", { numeric: true });

function InventoryPagination({ query, pageCount }: { query: InventoryQuery; pageCount: number }) {
  const { page } = query;
  const pageNumbers = pageCount <= 5
    ? Array.from({ length: pageCount }, (_, index) => index + 1)
    : [...new Set([1, page - 1, page, page + 1, pageCount])].filter((number) => number >= 1 && number <= pageCount);
  const href = (number: number) => inventoryHref({ ...query, page: number });

  return (
    <nav className="inventory-pages" aria-label="Inventory results pages">
      <ul role="list">
        {page > 1 && (
          <li><Link href={href(page - 1)} aria-label="Previous page" rel="prev">
            <span className="inventory-previous"><RoomIcon name="right" /></span>
          </Link></li>
        )}
        {pageNumbers.map((number, index) => (
          <li key={number}>
            {index > 0 && number - pageNumbers[index - 1] > 1 && <span className="inventory-ellipsis" aria-hidden="true">…</span>}
            {number === page
              ? <span className="inventory-current-page" aria-current="page" aria-label={`Page ${number}`}>{number}</span>
              : <Link href={href(number)} aria-label={`Page ${number}`}>{number}</Link>}
          </li>
        ))}
        {page < pageCount && (
          <li><Link href={href(page + 1)} aria-label="Next page" rel="next"><RoomIcon name="right" /></Link></li>
        )}
      </ul>
    </nav>
  );
}

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<InventorySearchParams>;
}) {
  const person = await personAtDesk();
  const canEdit = deskActions(person.office).editInventory;
  const query = readInventoryQuery(await searchParams);
  const { q, category, condition, availability } = query;
  const [categoryOptions, units] = await Promise.all([listCategories(), listUnits()]);
  if (category && !categoryOptions.includes(category)) categoryOptions.push(category);

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = units.filter((unit) => {
    if (category && unit.category !== category) return false;
    if (condition && unit.condition !== condition) return false;
    if (availability && unit.availability !== availability) return false;
    const text = [unit.sticker, unit.name, unit.category, unit.manufacturerSerial].join(" ").toLowerCase();
    return terms.every((term) => text.includes(term));
  }).sort((first, second) => stickerOrder.compare(first.sticker, second.sticker));
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(query.page, pageCount);
  const current = { ...query, page };
  const offset = (page - 1) * pageSize;
  const visibleUnits = matches.slice(offset, offset + pageSize);
  const applied = [
    { key: "q", field: "Search", label: q },
    { key: "category", field: "Category", label: category },
    { key: "condition", field: "Condition", label: condition ? conditionInWords(condition) : "" },
    { key: "availability", field: "Availability", label: availability ? availabilityLabels[availability] : "" },
  ] as const;
  const active = applied.filter(({ label }) => label);
  const range = visibleUnits.length && matches.length > pageSize
    ? `${offset + 1}–${offset + visibleUnits.length} of ${matches.length} units`
    : `${matches.length} ${matches.length === 1 ? "unit" : "units"}`;

  return (
    <div className="inventory-desk">
      <header className="work-header">
        <h1>Inventory</h1>
        {canEdit && <Link className="primary" href="/inventory/new"><RoomIcon name="plus" /> Add a unit</Link>}
      </header>
      <form method="get" action="/inventory" className="inventory-filters" role="search"
        aria-labelledby="inventory-search-title" key={inventoryHref({ ...query, page: 1 })}>
        <div className="inventory-filter-head">
          <RoomIcon name="search" />
          <h2 id="inventory-search-title">Find equipment</h2>
        </div>
        <div className="inventory-filter-fields">
          <label className="inventory-search-field">
            <span>Search</span>
            <input type="search" name="q" defaultValue={q} placeholder="Sticker, name, or manufacturer serial" />
          </label>
          <label>
            <span>Category</span>
            <select name="category" defaultValue={category}>
              <option value="">All categories</option>
              {categoryOptions.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label>
            <span>Condition</span>
            <select name="condition" defaultValue={condition}>
              <option value="">Any condition</option>
              {conditions.map((value) => <option key={value} value={value}>{conditionInWords(value)}</option>)}
            </select>
          </label>
          <label>
            <span>Availability</span>
            <select name="availability" defaultValue={availability}>
              <option value="">Any availability</option>
              {Object.entries(availabilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button type="submit" className="primary">Apply filters</button>
        </div>
      </form>

      <section className="inventory-results" aria-labelledby="inventory-results-title">
        <header className="inventory-results-head">
          <h2 id="inventory-results-title">Equipment list</h2>
          <p>{range}</p>
        </header>
        {active.length > 0 && (
          <div className="inventory-applied">
            <ul aria-label="Applied inventory filters" role="list">
              {active.map(({ key, field, label }) => (
                <li key={key}>
                  <Link href={inventoryHref({ ...query, [key]: "", page: 1 })}
                    aria-label={`Remove ${field.toLowerCase()} filter: ${label}`}>
                    <span><strong>{field}</strong> {label}</span><span aria-hidden="true">×</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link className="inventory-clear" href="/inventory">Clear filters</Link>
          </div>
        )}
        {visibleUnits.length > 0 ? (
          <table className="ledger inventory-ledger" role="table" aria-labelledby="inventory-results-title">
            <thead role="rowgroup"><tr role="row">
              <th scope="col" role="columnheader">Unit</th>
              <th scope="col" role="columnheader">Category</th>
              <th scope="col" role="columnheader">Condition</th>
              <th scope="col" role="columnheader">Availability</th>
            </tr></thead>
            <tbody role="rowgroup">
              {visibleUnits.map((unit) => (
                <tr key={unit.sticker} role="row">
                  <td className="inventory-unit-cell" role="cell">
                    <Link className="inventory-unit-link" href={inventoryUnitHref(unit.sticker, current)}>
                      <span className="code">{unit.sticker}</span>
                      <strong>{unit.name}</strong>
                      <RoomIcon name="right" />
                    </Link>
                  </td>
                  <td className="inventory-category-cell" data-label="Category" role="cell">{unit.category}</td>
                  <td data-label="Condition" role="cell"><UnitStatus state={unit.condition} /></td>
                  <td data-label="Availability" role="cell"><UnitStatus state={unit.availability} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="inventory-empty">
            <h3>{active.length ? "No matching units" : "No units recorded yet"}</h3>
            {active.length > 0 && <p>Remove a filter or try another search.</p>}
          </div>
        )}
        {pageCount > 1 && (
          <footer className="inventory-results-foot">
            <p>Page {page} of {pageCount}</p>
            <InventoryPagination query={current} pageCount={pageCount} />
          </footer>
        )}
      </section>
    </div>
  );
}
