"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import IngredientChips from "@/components/IngredientChips";
import { Button, Card, ErrorBox, Skeleton, StepDots } from "@/components/ui";
import type { Diet, Equipment, Ingredient, PlanInput } from "@/lib/types";
import { postJson, usePlan } from "./state";

const EQUIPMENT: { key: Equipment; label: string; icon: string }[] = [
  { key: "kettle", label: "Kettle", icon: "🫖" },
  { key: "induction", label: "Induction plate", icon: "🍳" },
  { key: "microwave", label: "Microwave", icon: "📦" },
  { key: "none", label: "None", icon: "🚫" },
];
const DIETS: { key: Diet; label: string }[] = [
  { key: "veg", label: "Veg" },
  { key: "egg", label: "Egg" },
  { key: "nonveg", label: "Non-veg" },
];

/** Resize to max 1280px JPEG so uploads stay small. */
async function fileToJpeg(file: File): Promise<{ dataUrl: string; base64: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("That file doesn't look like a photo."));
      i.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.85);
    return { dataUrl, base64: dataUrl.split(",")[1] };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-flow-col gap-1 rounded-xl bg-page p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={`h-9 rounded-lg text-sm font-medium transition ${value === o.key ? "bg-white font-semibold text-brand-dark shadow-sm" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Stepper({ label, value, onChange, min = 0, max = 30 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(min, value - 1))} className="h-8 w-8 rounded-lg border border-line bg-white text-lg leading-none">
          −
        </button>
        <span className="w-6 text-center font-semibold tabular-nums">{value}</span>
        <button type="button" aria-label={`More ${label}`} onClick={() => onChange(Math.min(max, value + 1))} className="h-8 w-8 rounded-lg border border-line bg-white text-lg leading-none">
          +
        </button>
      </div>
    </div>
  );
}

function Home() {
  const router = useRouter();
  const params = useSearchParams();
  const st = usePlan();
  const [input, setInput] = useState<PlanInput>(st.input);
  const [items, setItems] = useState<Ingredient[]>(st.ingredients);
  const [photo, setPhoto] = useState<string | null>(st.photo);
  const [typed, setTyped] = useState("");
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (st.hydrated) {
      setInput(st.input);
      setItems(st.ingredients);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.hydrated]);

  useEffect(() => {
    const login = params.get("login");
    if (login === "ok") setNotice("Logged in to Swiggy. Carts will be built in your real Swiggy account.");
    if (login === "error") setError("Swiggy login didn't complete. Please try again.");
  }, [params]);

  const patch = (p: Partial<PlanInput>) => setInput((i) => ({ ...i, ...p }));

  const toggleEquipment = (k: Equipment) => {
    setInput((i) => {
      if (k === "none") return { ...i, equipment: ["none"] };
      const without = i.equipment.filter((e) => e !== "none" && e !== k);
      const next = i.equipment.includes(k) ? without : [...without, k];
      return { ...i, equipment: next.length ? next : ["none"] };
    });
  };

  const detect = async (body: object, preview: string) => {
    setError(null);
    setPhoto(preview);
    setDetecting(true);
    try {
      const res = await postJson<{ items: Ingredient[]; error?: string }>("/api/detect", body);
      if (res.error) setError(res.error);
      const names = new Set(items.map((i) => i.name.toLowerCase()));
      setItems((prev) => [...prev, ...res.items.filter((i) => !names.has(i.name.toLowerCase()))]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDetecting(false);
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const { dataUrl, base64 } = await fileToJpeg(f);
      await detect({ image: { mediaType: "image/jpeg", base64 } }, dataUrl);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const tryDemo = async () => {
    const demoInput: PlanInput = { budget: 150, mode: "solo", headcount: 5, vegCount: 3, nonVegCount: 2, equipment: ["induction"], diet: "egg" };
    setInput(demoInput);
    setItems([]);
    setTyped("");
    st.set({ demo: true });
    setError(null);
    setPhoto("/demo-hostel.svg");
    setDetecting(true);
    try {
      const res = await postJson<{ items: Ingredient[] }>("/api/detect", { demo: true });
      await new Promise((r) => setTimeout(r, 700)); // let the scan animation read on video
      setItems(res.items);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDetecting(false);
    }
  };

  const validation = (() => {
    if (!(input.budget > 0)) return "Enter a budget above ₹0.";
    if (input.mode === "friends") {
      if (input.headcount < 2) return "With friends needs at least 2 people.";
      if (input.vegCount + input.nonVegCount !== input.headcount) return `Veg + non-veg should add up to ${input.headcount} (now ${input.vegCount + input.nonVegCount}).`;
    }
    if (input.equipment.length === 0) return "Pick your cooking setup.";
    return null;
  })();

  const planIt = async () => {
    setError(null);
    let all = items;
    if (typed.trim()) {
      try {
        const res = await postJson<{ items: Ingredient[] }>("/api/detect", { text: typed });
        const names = new Set(items.map((i) => i.name.toLowerCase()));
        all = [...items, ...res.items.filter((i) => !names.has(i.name.toLowerCase()))];
      } catch (e) {
        setError((e as Error).message);
        return;
      }
    }
    if (all.length === 0) {
      setError("Snap a photo or type at least one thing you have.");
      return;
    }
    st.set({ input, ingredients: all, photo, plan: null, cart: null });
    router.push("/ingredients");
  };

  return (
    <div className="mx-auto max-w-md">
      <StepDots step={1} />
      <div className="rise mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">What&apos;s the plan tonight?</h1>
          <p className="mt-1 text-sm text-muted">Cook it, order in, or go out. See the real cost side by side.</p>
        </div>
      </div>

      <button
        type="button"
        onClick={tryDemo}
        className="rise rise-1 mb-4 flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-brand to-[#ff9d45] px-4 py-3.5 text-left text-white shadow-[0_8px_20px_-8px_rgba(252,128,25,0.9)] transition active:scale-[0.99]"
      >
        <span>
          <span className="block text-[15px] font-extrabold">▶ Try the demo</span>
          <span className="block text-xs text-white/85">9 pm, hostel, ₹150 left: Maggi, 2 eggs, bread</span>
        </span>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-brand">→</span>
      </button>

      {notice && <div className="mb-3 rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</div>}

      <div className="space-y-3">
        <Card className="rise rise-1">
          <label htmlFor="budget" className="text-sm font-semibold">
            {input.mode === "friends" ? "Budget per head" : "Budget for this meal"}
          </label>
          <div className="mt-2 flex items-center rounded-xl border border-line bg-white px-3 focus-within:border-brand">
            <span className="text-lg text-muted">₹</span>
            <input
              id="budget"
              type="number"
              inputMode="numeric"
              min={0}
              value={Number.isFinite(input.budget) ? input.budget : ""}
              onChange={(e) => patch({ budget: e.target.value === "" ? NaN : Number(e.target.value) })}
              className="h-11 w-full bg-transparent px-2 text-lg font-semibold outline-none"
            />
          </div>
          <div className="mt-3">
            <Segmented
              label="Who's eating"
              value={input.mode}
              onChange={(mode) => patch({ mode })}
              options={[
                { key: "solo", label: "Just me" },
                { key: "friends", label: "With friends" },
              ]}
            />
          </div>
          {input.mode === "friends" && (
            <div className="rise mt-3 space-y-2 rounded-xl bg-page p-3">
              <Stepper
                label="People"
                min={2}
                value={input.headcount}
                onChange={(n) => {
                  const veg = Math.min(input.vegCount, n);
                  patch({ headcount: n, vegCount: veg, nonVegCount: n - veg });
                }}
              />
              <Stepper label="Veg" value={input.vegCount} max={input.headcount} onChange={(n) => patch({ vegCount: n, nonVegCount: input.headcount - n })} />
              <Stepper label="Non-veg" value={input.nonVegCount} max={input.headcount} onChange={(n) => patch({ nonVegCount: n, vegCount: input.headcount - n })} />
            </div>
          )}
        </Card>

        <Card className="rise rise-2">
          <p className="text-sm font-semibold">Your cooking setup</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {EQUIPMENT.map((e) => {
              const on = input.equipment.includes(e.key);
              return (
                <button
                  key={e.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleEquipment(e.key)}
                  className={`flex h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${on ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-white"}`}
                >
                  <span aria-hidden>{e.icon}</span>
                  {e.label}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm font-semibold">Diet</p>
          <div className="mt-2">
            <Segmented label="Diet" value={input.diet} onChange={(diet) => patch({ diet })} options={DIETS} />
          </div>
        </Card>

        <Card className="rise rise-3">
          <p className="text-sm font-semibold">What do you have?</p>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative mt-2 block w-full overflow-hidden rounded-xl border border-dashed border-line bg-page"
          >
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="Your ingredients" className="h-44 w-full object-cover" />
            ) : (
              <div className="flex h-32 flex-col items-center justify-center gap-1 text-muted">
                <span className="text-2xl">📷</span>
                <span className="text-sm font-medium text-ink">Snap or upload a photo</span>
                <span className="text-xs">of what&apos;s in your room</span>
              </div>
            )}
            {detecting && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold">Spotting ingredients…</span>
              </div>
            )}
          </button>
          <textarea
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="or type what you have, e.g. Maggi, 2 eggs, bread"
            rows={2}
            className="mt-3 w-full resize-none rounded-xl border border-line bg-white p-3 text-sm outline-none focus:border-brand"
          />
          {detecting ? (
            <div className="mt-3 flex gap-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
          ) : (
            items.length > 0 && (
              <div className="mt-3">
                <IngredientChips items={items} onChange={setItems} />
              </div>
            )
          )}
        </Card>
      </div>

      {(error || validation) && (
        <div className="mt-3">
          <ErrorBox message={error ?? validation!} />
        </div>
      )}

      <Button className="mt-4 w-full text-base" onClick={planIt} disabled={!!validation || detecting}>
        Plan it
      </Button>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
