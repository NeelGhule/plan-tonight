"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BudgetBadge, Button, Card, ErrorBox, Modal, rupee, Skeleton, SourceTag } from "@/components/ui";
import { budgetStatus } from "@/lib/pricing/budget";
import type { GoOutOption, GroupEstimate } from "@/lib/types";
import { postJson, usePlan } from "../state";

const CAT_LABEL = { starter: "Starter", main: "Main", bread_rice: "Bread/rice", dessert: "Dessert" } as const;

interface Group {
  headcount: number;
  vegCount: number;
  nonVegCount: number;
  budgetPerHead: number;
}

function Estimate({ e, best, group, onBook, delay }: { e: GroupEstimate; best: boolean; group: Group; onBook: (slot: string) => void; delay: string }) {
  const [slot, setSlot] = useState(e.restaurant.slots[0] ?? "");
  const [open, setOpen] = useState(best);
  const b = budgetStatus(e.perHead, group.budgetPerHead);
  return (
    <Card className={`rise ${delay} flex flex-col ${best ? "ring-2 ring-brand" : ""}`}>
      {best && <span className="-mt-1 mb-2 w-fit rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">Best value</span>}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold leading-tight">{e.restaurant.name}</p>
          <p className="text-xs text-muted">
            {e.restaurant.area}
            {e.restaurant.distanceKm ? ` · ${e.restaurant.distanceKm} km` : ""} · {e.restaurant.cuisine}
          </p>
        </div>
        <BudgetBadge {...b} />
      </div>

      <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight">
        {rupee(e.perHead)}
        <span className="ml-1 text-sm font-medium text-muted">/head</span>
      </p>
      <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
        {e.perVegHead !== null && <span>Veg {rupee(e.perVegHead)}</span>}
        {e.perNonVegHead !== null && <span>Non-veg {rupee(e.perNonVegHead)}</span>}
        <span>Total {rupee(e.total)}</span>
      </div>

      <button className="mt-3 text-left text-xs font-semibold text-brand" onClick={() => setOpen((o) => !o)}>
        {open ? "Hide suggested order" : "See suggested order"}
      </button>
      {open && (
        <div className="mt-2 space-y-1 text-sm">
          {e.lines.map((l) => (
            <div key={l.name} className="flex justify-between gap-2">
              <span>
                <span className={`mr-1 inline-block h-2 w-2 rounded-sm border ${l.isVeg ? "border-green-600 bg-green-500" : "border-red-700 bg-red-600"}`} />
                {l.qty} × {l.name} <span className="text-[11px] text-muted">{CAT_LABEL[l.category]}</span>
              </span>
              <span className="tabular-nums">{rupee(l.lineTotal)}</span>
            </div>
          ))}
          {!e.includesDessert && <p className="text-[11px] text-muted">Dessert skipped to stay within budget.</p>}
          <div className="space-y-1 border-t border-line pt-1 text-muted">
            <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{rupee(e.subtotal)}</span></div>
            <div className="flex justify-between text-green-700"><span>Dineout discount ({e.restaurant.discountPct}%)</span><span className="tabular-nums">−{rupee(e.discount)}</span></div>
            <div className="flex justify-between"><span>GST 5% (assumed)</span><span className="tabular-nums">{rupee(e.taxes)}</span></div>
            <div className="flex justify-between font-semibold text-ink"><span>Total</span><span className="tabular-nums">{rupee(e.total)}</span></div>
          </div>
        </div>
      )}

      <p className="mt-3 text-xs font-semibold text-muted">Tables tonight</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {e.restaurant.slots.map((s) => (
          <button
            key={s}
            onClick={() => setSlot(s)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${slot === s ? "border-brand bg-brand-soft text-brand-dark" : "border-line"}`}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mt-2">
        <SourceTag source={e.restaurant.source} />
        <span className="ml-2 text-[10px] uppercase tracking-wide text-muted">menu & discount: sample</span>
      </div>
      <Button className="mt-3 w-full" variant={best ? "primary" : "secondary"} onClick={() => onBook(slot)} disabled={!slot}>
        Book this
      </Button>
    </Card>
  );
}

function Stepper({ label, value, onChange, min = 0, max = 30 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted">{label}</span>
      <button aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(min, value - 1))} className="h-7 w-7 rounded-lg border border-line bg-white">−</button>
      <span className="w-5 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button aria-label={`More ${label}`} onClick={() => onChange(Math.min(max, value + 1))} className="h-7 w-7 rounded-lg border border-line bg-white">+</button>
    </div>
  );
}

export default function GoOutPage() {
  const router = useRouter();
  const st = usePlan();
  const [group, setGroup] = useState<Group | null>(null);
  const [data, setData] = useState<GoOutOption | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ e: GroupEstimate; slot: string } | null>(null);
  const [confirm, setConfirm] = useState<{ reference: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!st.hydrated) return;
    const i = st.input;
    const friends = i.mode === "friends";
    setGroup({
      headcount: friends ? i.headcount : 5,
      vegCount: friends ? i.vegCount : i.diet === "veg" ? 5 : 3,
      nonVegCount: friends ? i.nonVegCount : i.diet === "veg" ? 0 : 2,
      budgetPerHead: Number.isFinite(i.budget) ? i.budget : 300,
    });
  }, [st.hydrated, st.input]);

  const load = useCallback(async (g: Group) => {
    setError(null);
    setData(null);
    try {
      setData(await postJson<GoOutOption>("/api/go-out", g));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!group) return;
    const t = setTimeout(() => load(group), 250);
    return () => clearTimeout(t);
  }, [group, load]);

  const book = async () => {
    if (!booking || !group) return;
    setBusy(true);
    try {
      const r = await postJson<{ reference: string }>("/api/book", { restaurantName: booking.e.restaurant.name, slot: booking.slot, headcount: group.headcount });
      setConfirm(r);
    } catch (e) {
      setError((e as Error).message);
      setBooking(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="rise flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Go out tonight</h1>
          <p className="mt-1 text-sm text-muted">We built a sensible group order at 3 places and split it fairly.</p>
        </div>
        <button onClick={() => router.push("/compare")} className="text-sm font-semibold text-brand">Back</button>
      </div>

      {group && (
        <Card className="rise rise-1 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Stepper label="People" min={1} value={group.headcount} onChange={(n) => setGroup({ ...group, headcount: n, vegCount: Math.min(group.vegCount, n), nonVegCount: n - Math.min(group.vegCount, n) })} />
          <Stepper label="Veg" max={group.headcount} value={group.vegCount} onChange={(n) => setGroup({ ...group, vegCount: n, nonVegCount: group.headcount - n })} />
          <Stepper label="Non-veg" max={group.headcount} value={group.nonVegCount} onChange={(n) => setGroup({ ...group, nonVegCount: n, vegCount: group.headcount - n })} />
          <span className="text-xs text-muted">Budget {rupee(group.budgetPerHead)}/head</span>
        </Card>
      )}
      <p className="mt-2 text-[11px] text-muted">Rule of thumb: 1 main each, 1 shared starter per 3, 1 bread/rice each, dessert for 2 only if the budget allows. GST 5% is an assumption.</p>

      <div className="mt-3">
        {error && <ErrorBox message={error} onRetry={() => group && load(group)} />}
        {!data && !error && (
          <div className="grid gap-3 lg:grid-cols-3">
            {[0, 1, 2].map((k) => (
              <Card key={k} className="space-y-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-11 w-full" />
              </Card>
            ))}
          </div>
        )}
        {data && group && (
          <div className="grid gap-3 lg:grid-cols-3">
            {data.estimates.map((e, i) => (
              <Estimate key={e.restaurant.id} e={e} best={i === data.bestIndex} group={group} delay={`rise-${i + 1}`} onBook={(slot) => setBooking({ e, slot })} />
            ))}
          </div>
        )}
      </div>

      <Modal open={!!booking} onClose={() => { if (!busy) { setBooking(null); setConfirm(null); } }}>
        {booking && group && !confirm && (
          <>
            <h2 className="text-lg font-bold">Book {booking.e.restaurant.name}?</h2>
            <p className="mt-2 text-sm text-muted">
              Table for {group.headcount} at {booking.slot} tonight · about {rupee(booking.e.perHead)} per head after {booking.e.restaurant.discountPct}% off.
            </p>
            <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Prototype: this is a simulated booking. No real reservation is made.</p>
            <div className="mt-4 flex gap-2">
              <Button variant="secondary" onClick={() => setBooking(null)}>Cancel</Button>
              <Button className="flex-1" loading={busy} onClick={book}>Confirm (simulated)</Button>
            </div>
          </>
        )}
        {booking && group && confirm && (
          <div className="text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-green-50 text-2xl">✓</div>
            <h2 className="mt-3 text-lg font-bold">You&apos;re set for {booking.slot}</h2>
            <p className="mt-1 text-sm text-muted">
              {booking.e.restaurant.name} · {group.headcount} people · ~{rupee(booking.e.perHead)}/head
            </p>
            <p className="mt-3 text-xs text-muted">Simulated confirmation {confirm.reference}. No real reservation was made.</p>
            <Button className="mt-4 w-full" onClick={() => { setBooking(null); setConfirm(null); }}>Done</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
