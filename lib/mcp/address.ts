import "server-only";
import { callTool } from "./client";

interface AddressData {
  addresses?: { id: string; addressLine?: string; addressCategory?: string }[];
  resolution?: { defaultAddressId?: string };
  pagination?: { total?: number };
}

const g = globalThis as unknown as { __swiggyAddr?: { id: string; label: string } | null };

/** First call per Swiggy docs: get_addresses (no args). Cached once per session. */
export async function getAddress(): Promise<{ id: string; label: string }> {
  if (g.__swiggyAddr) return g.__swiggyAddr;
  const data = await callTool<AddressData>("food", "get_addresses", {});
  const list = data.addresses ?? [];
  if (list.length === 0) throw new Error("No saved address on this Swiggy account. Add one in the Swiggy app first.");
  const id = data.resolution?.defaultAddressId ?? list[0].id;
  const addr = list.find((a) => a.id === id) ?? list[0];
  g.__swiggyAddr = { id: addr.id, label: addr.addressCategory ? `${addr.addressCategory} · ${addr.addressLine ?? ""}` : addr.addressLine ?? "Saved address" };
  return g.__swiggyAddr;
}

export function clearAddress() {
  g.__swiggyAddr = null;
}
