"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { CartView, Ingredient, PlanInput, PlanResult } from "@/lib/types";

export const DEFAULT_INPUT: PlanInput = {
  budget: 150,
  mode: "solo",
  headcount: 4,
  vegCount: 2,
  nonVegCount: 2,
  equipment: ["kettle"],
  diet: "egg",
};

interface State {
  input: PlanInput;
  ingredients: Ingredient[];
  photo: string | null; // data URL, memory only
  plan: PlanResult | null;
  cart: CartView | null;
  demo: boolean;
}

interface Ctx extends State {
  set: (patch: Partial<State>) => void;
  reset: () => void;
  hydrated: boolean;
}

const KEY = "plan-tonight-v1";
const Context = createContext<Ctx | null>(null);

const initial: State = { input: DEFAULT_INPUT, ingredients: [], photo: null, plan: null, cart: null, demo: false };

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) setState((s) => ({ ...s, ...JSON.parse(raw), photo: null }));
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { photo, ...persist } = state;
      sessionStorage.setItem(KEY, JSON.stringify(persist));
    } catch {}
  }, [state, hydrated]);

  const set = useCallback((patch: Partial<State>) => setState((s) => ({ ...s, ...patch })), []);
  const reset = useCallback(() => setState(initial), []);

  return <Context.Provider value={{ ...state, set, reset, hydrated }}>{children}</Context.Provider>;
}

export function usePlan() {
  const c = useContext(Context);
  if (!c) throw new Error("usePlan outside PlanProvider");
  return c;
}

/** POST JSON and surface the server's friendly error message. */
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("You seem to be offline. Check your connection and try again.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Something went wrong. Please try again.");
  return json as T;
}
