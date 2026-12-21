"use client";

import { useState } from "react";
import type { Ingredient } from "@/lib/types";

function confidenceLabel(c: number | null) {
  if (c === null) return null;
  if (c >= 0.85) return { text: "sure", cls: "text-green-700" };
  if (c >= 0.6) return { text: "likely", cls: "text-amber-600" };
  return { text: "check this", cls: "text-red-600" };
}

export default function IngredientChips({
  items,
  onChange,
  showConfidence = true,
  addPlaceholder = "Add an item, e.g. onion",
}: {
  items: Ingredient[];
  onChange: (items: Ingredient[]) => void;
  showConfidence?: boolean;
  addPlaceholder?: string;
}) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const names = draft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!names.length) return;
    const existing = new Set(items.map((i) => i.name.toLowerCase()));
    const next = [...items];
    for (const n of names) {
      const name = n.charAt(0).toUpperCase() + n.slice(1);
      if (!existing.has(name.toLowerCase())) next.push({ name, quantity_estimate: "some", confidence: null });
    }
    onChange(next);
    setDraft("");
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-2" aria-label="Ingredients you have">
        {items.map((it) => {
          const conf = showConfidence ? confidenceLabel(it.confidence) : null;
          return (
            <li key={it.name} className="rise flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-3 pr-1 text-sm">
              <span className="font-medium">{it.name}</span>
              {it.quantity_estimate && it.quantity_estimate !== "some" && <span className="text-muted">· {it.quantity_estimate}</span>}
              {conf && (
                <span className={`text-[11px] ${conf.cls}`} title={`Model confidence ${Math.round((it.confidence ?? 0) * 100)}%`}>
                  {conf.text} {Math.round((it.confidence ?? 0) * 100)}%
                </span>
              )}
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x.name !== it.name))}
                className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-page hover:text-ink"
                aria-label={`Remove ${it.name}`}
              >
                ×
              </button>
            </li>
          );
        })}
        {items.length === 0 && <li className="text-sm text-muted">No items yet.</li>}
      </ul>
      <div className="mt-3 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={addPlaceholder}
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand"
          aria-label="Add an ingredient"
        />
        <button type="button" onClick={add} className="h-10 rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:border-brand">
          Add
        </button>
      </div>
    </div>
  );
}
