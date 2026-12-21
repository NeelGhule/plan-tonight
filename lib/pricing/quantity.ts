// Parse grocery quantities ("500 g", "1 kg", "4 x 70 g", "6 pcs", "2") and pick
// the smallest pack that covers what a recipe needs (not the cheapest per kg).

export type Unit = "g" | "ml" | "pcs";
export interface Qty {
  value: number;
  unit: Unit;
}

const UNIT_MAP: Record<string, { unit: Unit; factor: number }> = {
  g: { unit: "g", factor: 1 },
  gm: { unit: "g", factor: 1 },
  gms: { unit: "g", factor: 1 },
  gram: { unit: "g", factor: 1 },
  grams: { unit: "g", factor: 1 },
  kg: { unit: "g", factor: 1000 },
  ml: { unit: "ml", factor: 1 },
  l: { unit: "ml", factor: 1000 },
  ltr: { unit: "ml", factor: 1000 },
  litre: { unit: "ml", factor: 1000 },
  liter: { unit: "ml", factor: 1000 },
  pc: { unit: "pcs", factor: 1 },
  pcs: { unit: "pcs", factor: 1 },
  piece: { unit: "pcs", factor: 1 },
  pieces: { unit: "pcs", factor: 1 },
  slice: { unit: "pcs", factor: 1 },
  slices: { unit: "pcs", factor: 1 },
  nos: { unit: "pcs", factor: 1 },
  unit: { unit: "pcs", factor: 1 },
  units: { unit: "pcs", factor: 1 },
};

// Rough weights for things people count in pieces, so "1 onion" can be
// compared against a "500 g" pack.
const PIECE_WEIGHT_G: Record<string, number> = {
  onion: 150,
  tomato: 100,
  potato: 150,
  capsicum: 120,
  lemon: 50,
  "green chilli": 5,
  banana: 120,
};

export function parseQty(text: string | undefined | null): Qty | null {
  if (!text) return null;
  const s = text.toLowerCase().replace(/,/g, "").trim();
  // "4 x 70 g"
  const multi = s.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*([a-z]+)/);
  if (multi) {
    const u = UNIT_MAP[multi[3]];
    if (u) return { value: Number(multi[1]) * Number(multi[2]) * u.factor, unit: u.unit };
  }
  const m = s.match(/(\d+(?:\.\d+)?)\s*([a-z]+)?/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!m[2]) return { value: n, unit: "pcs" };
  const u = UNIT_MAP[m[2]];
  if (u) return { value: n * u.factor, unit: u.unit };
  // "1 small", "2 medium", "1 tbsp" etc → treat as pieces/portions
  if (["tbsp", "tsp", "pinch", "handful", "cup", "cups"].includes(m[2])) return null;
  return { value: n, unit: "pcs" };
}

/** Convert a needed quantity to the unit of a pack, if we can. */
export function convertTo(need: Qty, target: Unit, itemName: string): Qty | null {
  if (need.unit === target) return need;
  const key = Object.keys(PIECE_WEIGHT_G).find((k) => itemName.toLowerCase().includes(k));
  if (key && need.unit === "pcs" && target === "g") return { value: need.value * PIECE_WEIGHT_G[key], unit: "g" };
  if (key && need.unit === "g" && target === "pcs") return { value: Math.ceil(need.value / PIECE_WEIGHT_G[key]), unit: "pcs" };
  return null;
}

export interface PackCandidate {
  packSize: string;
  price: number;
  inStock: boolean;
}

/**
 * Choose the smallest in-stock pack that covers the need. If no single pack
 * covers it, take the largest pack and enough of them. If the need can't be
 * parsed or compared, take the smallest pack (one unit).
 */
export function pickPack<T extends PackCandidate>(
  packs: T[],
  needText: string,
  itemName: string,
): { pack: T; qty: number } | null {
  const available = packs.filter((p) => p.inStock);
  if (available.length === 0) return null;
  const parsed = available.map((p) => ({ p, q: parseQty(p.packSize) }));
  const need = parseQty(needText);

  const bySize = (a: { q: Qty | null; p: T }, b: { q: Qty | null; p: T }) =>
    (a.q?.value ?? Infinity) - (b.q?.value ?? Infinity) || a.p.price - b.p.price;

  if (need) {
    const comparable = parsed
      .map((x) => ({ ...x, n: x.q ? convertTo(need, x.q.unit, itemName) : null }))
      .filter((x) => x.q && x.n);
    if (comparable.length > 0) {
      const covering = comparable.filter((x) => x.q!.value >= x.n!.value).sort(bySize);
      if (covering.length > 0) return { pack: covering[0].p, qty: 1 };
      const largest = comparable.sort(bySize)[comparable.length - 1];
      return { pack: largest.p, qty: Math.ceil(largest.n!.value / largest.q!.value) };
    }
  }
  const smallest = [...parsed].sort(bySize)[0];
  return { pack: smallest.p, qty: 1 };
}
