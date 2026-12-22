"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BudgetBadge, Button, Card, ErrorBox, Modal, rupee, Skeleton, SourceTag, StepDots } from "@/components/ui";
import { budgetStatus, comparableAmounts, savings } from "@/lib/pricing/budget";
import type { CartView, CookOption, GoOutOption, OrderOption, PlanInput, PlanResult } from "@/lib/types";
import { postJson, usePlan } from "../state";

const EQUIP_LABEL: Record<string, string> = { kettle: "Kettle", induction: "Induction", microwave: "Microwave", none: "No cooking" };
const LOADING_STEPS = ["Picking a hostel recipe…", "Checking Instamart prices…", "Asking restaurants nearby…", "Pricing a night out…"];

function Row({ label, value, est }: { label: string; value: string; est?: boolean }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted">
        {label}
        {est && <span className="ml-1 rounded bg-amber-50 px-1 text-[10px] font-semibold uppercase text-amber-700">est.</span>}
      </span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function OptionShell({
  icon, title, subtitle, amount, perHeadNote, budget, children, action, dim, delay,
}: {
  icon: string; title: string; subtitle: string; amount: number; perHeadNote?: string; budget: number;
  children: React.ReactNode; action: React.ReactNode; dim?: boolean; delay: string;
}) {
  const b = budgetStatus(amount, budget);
  return (
    <Card className={`rise ${delay} flex flex-col ${dim ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span aria-hidden className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-lg">{icon}</span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</p>
            <p className="text-sm font-semibold leading-tight">{subtitle}</p>
          </div>
        </div>
        {!dim && <BudgetBadge {...b} />}
      </div>
      <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight">
        {rupee(amount)}
        {perHeadNote && <span className="ml-1 text-sm font-medium text-muted">{perHeadNote}</span>}
      </p>
      <div className="mt-2 flex-1 space-y-2">{children}</div>
      <div className="mt-4">{action}</div>
    </Card>
  );
}

function CookCard({ cook, input, onBuild }: { cook: CookOption; input: PlanInput; onBuild: () => void }) {
  const heads = input.mode === "friends" ? input.headcount : 1;
  const [showSteps, setShowSteps] = useState(false);
  const toBuy = cook.need.filter((n) => n.product);
  return (
    <OptionShell
      icon="🍳" title="Cook it" subtitle={cook.recipe.name} delay="rise-1"
      amount={cook.total / heads} perHeadNote={heads > 1 ? `/head · ${rupee(cook.total)} total` : undefined} budget={input.budget}
      action={
        <Button className="w-full" onClick={onBuild} disabled={toBuy.length === 0}>
          {toBuy.length === 0 ? "You have everything!" : "Build my Instamart cart"}
        </Button>
      }
    >
      <p className="text-xs text-muted">
        ⏱ {cook.recipe.minutes} min · {cook.recipe.equipment.map((e) => EQUIP_LABEL[e]).join(", ")}
        {cook.recipe.servings > 1 && ` · serves ${cook.recipe.servings}`}
      </p>
      <div>
        <p className="text-xs font-semibold text-muted">You have</p>
        <p className="text-sm">{cook.recipe.uses_owned.join(", ") || "-"}</p>
      </div>
      <div>
        <p className="text-xs font-semibold text-muted">You need · from Instamart</p>
        <ul className="mt-1 space-y-1">
          {cook.need.map((n) => (
            <li key={n.need.name} className="flex justify-between gap-2 text-sm">
              {n.product ? (
                <>
                  <span>
                    {n.product.name} <span className="text-muted">· {n.product.packSize}{n.qty > 1 ? ` × ${n.qty}` : ""}</span>
                  </span>
                  <span className="tabular-nums">{rupee(n.product.price * n.qty)}</span>
                </>
              ) : (
                <span className="text-amber-700">{n.need.name}: out of stock or not on Instamart right now</span>
              )}
            </li>
          ))}
          {cook.need.length === 0 && <li className="text-sm">Nothing! You have it all.</li>}
        </ul>
      </div>
      <p className="text-[11px] leading-snug text-muted">
        Only missing items are counted; what you already have is ₹0.{" "}
        {cook.deliveryFee !== null ? `Includes ${rupee(cook.deliveryFee)} delivery/handling.` : "+ delivery fee shown at checkout."}
      </p>
      <div>
        <button className="text-xs font-semibold text-brand" onClick={() => setShowSteps((s) => !s)}>
          {showSteps ? "Hide steps" : "See steps"}
        </button>
      </div>
      {showSteps && (
        <ol className="list-decimal space-y-1 pl-4 text-xs text-muted">
          {cook.recipe.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}
      <div>
        <SourceTag source={cook.source} />
      </div>
    </OptionShell>
  );
}

function OrderCard({ order, input, onBuild }: { order: OrderOption; input: PlanInput; onBuild: () => void }) {
  const heads = input.mode === "friends" ? input.headcount : 1;
  return (
    <OptionShell
      icon="🛵" title="Order in" subtitle={`${order.dish.name}${order.qty > 1 ? ` × ${order.qty}` : ""}`} delay="rise-2"
      amount={order.total / heads} perHeadNote={heads > 1 ? `/head · ${rupee(order.total)} total` : undefined} budget={input.budget}
      action={<Button className="w-full" onClick={onBuild}>Build my Food cart</Button>}
    >
      <p className="text-xs text-muted">
        {order.restaurant.name}
        {order.restaurant.area && ` · ${order.restaurant.area}`} · 🕒 {order.etaMinutes} min
      </p>
      {order.isSubstitute && <p className="text-xs text-amber-700">Closest match nearby (exact dish not available).</p>}
      <div className="space-y-1 pt-1">
        <Row label="Item price" value={rupee(order.itemTotal)} />
        <Row label="Delivery fee" value={rupee(order.deliveryFee)} est={order.estimated.deliveryFee} />
        <Row label="Platform fee" value={rupee(order.platformFee)} est={order.estimated.platformFee} />
        <Row label="Taxes" value={rupee(order.taxes)} est={order.estimated.taxes} />
        <div className="border-t border-line pt-1">
          <Row label="Total" value={rupee(order.total)} />
        </div>
      </div>
      <p className="text-[11px] text-muted">Exact fees come from your Swiggy cart when you build it.</p>
      <SourceTag source={order.source} />
    </OptionShell>
  );
}

function GoOutCard({ goOut, input, onSwitch, onOpen }: { goOut: GoOutOption; input: PlanInput; onSwitch: () => void; onOpen: () => void }) {
  const best = goOut.estimates[goOut.bestIndex];
  if (!best) return null;
  if (goOut.teaser) {
    return (
      <OptionShell
        icon="🍽️" title="Go out" subtitle={`e.g. ${best.restaurant.name}`} delay="rise-3" dim
        amount={best.perHead} perHeadNote={`/head with ${goOut.headcount - 1} friends`} budget={input.budget}
        action={<Button variant="secondary" className="w-full" onClick={onSwitch}>Planning with friends? Switch mode</Button>}
      >
        <p className="text-xs text-muted">Dineout group estimate for {goOut.headcount}, after {best.restaurant.discountPct}% Dineout discount.</p>
      </OptionShell>
    );
  }
  return (
    <OptionShell
      icon="🍽️" title="Go out" subtitle={best.restaurant.name} delay="rise-3"
      amount={best.perHead} perHeadNote={`/head · ${rupee(best.total)} total`} budget={input.budget}
      action={<Button className="w-full" onClick={onOpen}>Plan the outing</Button>}
    >
      <p className="text-xs text-muted">
        {best.restaurant.area} · {best.restaurant.cuisine} · {best.restaurant.discountPct}% off with Dineout
      </p>
      <div className="space-y-1">
        {best.perVegHead !== null && <Row label="Per veg head" value={rupee(best.perVegHead)} />}
        {best.perNonVegHead !== null && <Row label="Per non-veg head" value={rupee(best.perNonVegHead)} />}
      </div>
      <Link href="/go-out" className="text-xs font-semibold text-brand">
        See 3 options →
      </Link>
    </OptionShell>
  );
}

function LoadingState() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => Math.min(x + 1, LOADING_STEPS.length - 1)), 900);
    return () => clearInterval(t);
  }, []);
  return (
    <div aria-busy>
      <p className="mb-3 text-sm text-muted">{LOADING_STEPS[i]}</p>
      <div className="grid gap-3 lg:grid-cols-3">
        {[0, 1, 2].map((k) => (
          <Card key={k} className="space-y-3">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-11 w-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}

type Pending = { kind: "instamart" } | { kind: "food" } | null;

export default function ComparePage() {
  const router = useRouter();
  const st = usePlan();
  const [plan, setPlan] = useState<PlanResult | null>(st.plan);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setPlan(null);
    try {
      const p = await postJson<PlanResult>("/api/plan", { input: st.input, ingredients: st.ingredients });
      setPlan(p);
      st.set({ plan: p });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [st]);

  useEffect(() => {
    if (!st.hydrated) return;
    if (st.ingredients.length === 0) {
      router.replace("/");
      return;
    }
    if (st.plan) setPlan(st.plan);
    else load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.hydrated]);

  const input = st.input;
  const friends = input.mode === "friends";
  const cmp = plan ? comparableAmounts(plan, input) : [];
  const save = savings(cmp);

  const build = async () => {
    if (!plan || !pending) return;
    setBuilding(true);
    setBuildError(null);
    try {
      let cart: CartView;
      if (pending.kind === "instamart" && plan.cook) {
        const items = plan.cook.need
          .filter((n) => n.product)
          .map((n) => ({ productId: n.product!.productId, spinId: n.product!.spinId, skuId: n.product!.skuId, quantity: n.qty }));
        cart = await postJson<CartView>("/api/cart/instamart", { items });
      } else if (pending.kind === "food" && plan.order) {
        const o = plan.order;
        cart = await postJson<CartView>("/api/cart/food", {
          restaurantId: o.restaurant.id, restaurantName: o.restaurant.name, menuItemId: o.dish.menuItemId, quantity: o.qty,
        });
      } else return;
      st.set({ cart });
      router.push("/cart");
    } catch (e) {
      setBuildError((e as Error).message);
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div>
      <div className="mx-auto max-w-md lg:max-w-none">
        <StepDots step={3} />
        <div className="rise flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Tonight&apos;s options</h1>
            <p className="mt-1 text-sm text-muted">
              Budget {rupee(input.budget)}
              {friends ? ` per head · ${input.headcount} people (${input.vegCount} veg, ${input.nonVegCount} non-veg)` : " · just me"}
            </p>
          </div>
          <button onClick={() => router.push("/")} className="text-sm font-semibold text-brand">
            Edit
          </button>
        </div>
      </div>

      <div className="mt-4">
        {error && <ErrorBox message={error} onRetry={load} />}
        {!plan && !error && <LoadingState />}
        {plan && (
          <>
            {save && save.saves > 0 && (
              <div className="rise mb-3 rounded-2xl bg-gradient-to-r from-brand to-[#ff9d45] px-4 py-3 text-white shadow-[0_8px_20px_-8px_rgba(252,128,25,0.9)]">
                <p className="text-base font-bold">
                  {save.cheapest.label} saves you <span className="rounded-md bg-white px-1.5 font-extrabold text-brand">{rupee(save.saves)}</span>
                  {friends ? " per head" : ""} tonight.
                </p>
                <p className="text-xs text-white/85">Compared with {save.next.label.toLowerCase()}, the next cheapest option.</p>
              </div>
            )}
            <div className="grid gap-3 lg:grid-cols-3">
              {plan.cook ? (
                <CookCard cook={plan.cook} input={input} onBuild={() => setPending({ kind: "instamart" })} />
              ) : (
                <Card className="text-sm text-muted">🍳 No recipe fits tonight. Try adding an ingredient or another appliance.</Card>
              )}
              {plan.order ? (
                <OrderCard order={plan.order} input={input} onBuild={() => setPending({ kind: "food" })} />
              ) : (
                <Card className="text-sm text-muted">🛵 Nothing similar delivers in under 45 minutes right now.</Card>
              )}
              {plan.goOut && (
                <GoOutCard
                  goOut={plan.goOut}
                  input={input}
                  onOpen={() => router.push("/go-out")}
                  onSwitch={() => {
                    st.set({ input: { ...input, mode: "friends", headcount: Math.max(input.headcount, 2) }, plan: null });
                    router.push("/");
                  }}
                />
              )}
            </div>
            {plan.notes.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-muted">
                {plan.notes.map((n) => (
                  <li key={n}>ℹ️ {n}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <Modal open={!!pending} onClose={() => !building && setPending(null)}>
        <h2 className="text-lg font-bold">{pending?.kind === "instamart" ? "Build your Instamart cart?" : "Build your Swiggy Food cart?"}</h2>
        <p className="mt-2 text-sm text-muted">
          {pending?.kind === "instamart"
            ? "This replaces what's currently in your Instamart cart with only the items you're missing."
            : "A Swiggy Food cart holds one restaurant. If your cart has items from another restaurant, they'll be replaced."}
        </p>
        <p className="mt-2 text-sm text-muted">Nothing is ordered. You review and pay in the Swiggy app.</p>
        {buildError && (
          <div className="mt-3">
            <ErrorBox message={buildError} />
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => setPending(null)} disabled={building}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={build} loading={building}>
            {building ? "Building cart…" : "Yes, build it"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
