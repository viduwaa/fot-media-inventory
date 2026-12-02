import { registrationKey } from "../modules/identity/accounts.ts";

export function matchesPerson(query: string, name: string, registrationNumber: string) {
  return !query || name.toLowerCase().includes(query.toLowerCase())
    || registrationKey(registrationNumber).includes(registrationKey(query));
}
