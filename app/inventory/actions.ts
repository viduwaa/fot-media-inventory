"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deskActions } from "../../modules/db/identity.ts";
import {
  addRecordNote,
  addUnit,
  releaseUnit,
  setUnitCategory,
  setUnitCondition,
  withholdUnit,
} from "../../modules/db/inventory.ts";
import { personAtDesk } from "../session.ts";
import { inventoryUnitHref, type InventoryQuery } from "./query.ts";

async function editor() {
  const person = await personAtDesk();
  if (!deskActions(person.office).editInventory) redirect("/inventory");
  return person;
}

export async function createUnit(formData: FormData) {
  const person = await editor();
  const result = await addUnit(person.id, {
    name: String(formData.get("name") ?? ""),
    category: String(formData.get("category") ?? ""),
    availability: String(formData.get("availability") ?? ""),
    condition: String(formData.get("condition") ?? ""),
    issueNote: String(formData.get("issueNote") ?? ""),
    manufacturerSerial: String(formData.get("manufacturerSerial") ?? ""),
  });
  if (!result.ok) {
    redirect(`/inventory/new?error=${encodeURIComponent(result.reason)}`);
  }
  revalidatePath("/inventory");
  revalidatePath("/board");
  redirect(`/inventory/${result.sticker}`);
}

export async function saveCondition(sticker: string, filters: InventoryQuery, formData: FormData) {
  const person = await editor();
  const result = await setUnitCondition(
    person.id,
    sticker,
    String(formData.get("condition") ?? ""),
    String(formData.get("issueNote") ?? ""),
  );
  if (!result.ok) {
    redirect(inventoryUnitHref(sticker, filters, result.reason));
  }
  revalidatePath("/inventory");
  redirect(inventoryUnitHref(sticker, filters));
}

export async function saveCategory(sticker: string, filters: InventoryQuery, formData: FormData) {
  const person = await editor();
  const result = await setUnitCategory(person.id, sticker, String(formData.get("category") ?? ""));
  revalidatePath("/inventory");
  revalidatePath("/issue/units");
  redirect(inventoryUnitHref(sticker, filters, result.ok ? undefined : result.reason));
}

export async function withholdThisUnit(sticker: string, filters: InventoryQuery) {
  const person = await editor();
  const result = await withholdUnit(person.id, sticker);
  if (!result.ok) {
    redirect(inventoryUnitHref(sticker, filters, result.reason));
  }
  revalidatePath("/inventory");
  revalidatePath("/board");
  redirect(inventoryUnitHref(sticker, filters));
}

export async function releaseThisUnit(sticker: string, filters: InventoryQuery) {
  const person = await editor();
  const result = await releaseUnit(person.id, sticker);
  if (!result.ok) {
    redirect(inventoryUnitHref(sticker, filters, result.reason));
  }
  revalidatePath("/inventory");
  revalidatePath("/board");
  redirect(inventoryUnitHref(sticker, filters));
}

export async function saveRecordNote(sticker: string, filters: InventoryQuery, formData: FormData) {
  const person = await editor();
  const result = await addRecordNote(
    person.id,
    sticker,
    String(formData.get("kind") ?? ""),
    String(formData.get("body") ?? ""),
  );
  if (!result.ok) {
    redirect(inventoryUnitHref(sticker, filters, result.reason));
  }
  revalidatePath("/board");
  redirect(inventoryUnitHref(sticker, filters));
}
