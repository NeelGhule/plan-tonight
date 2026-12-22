"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button, Card, rupee, SourceTag, StepDots } from "@/components/ui";
import { usePlan } from "../state";

export default function CartPage() {
  const router = useRouter();
  const st = usePlan();
  const cart = st.cart;

  useEffect(() => {
    if (st.hydrated && !st.cart) router.replace("/compare");
  }, [st.hydrated, st.cart, router]);

  if (!cart) return null;
  const app = cart.kind === "instamart" ? "Instamart" : "Swiggy Food";

  return (
    <div className="mx-auto max-w-md">
      <StepDots step={4} />
      <div className="rise text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand text-3xl text-white shadow-lg shadow-brand/30">✓</div>
        <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight">Your cart is ready in your Swiggy app.</h1>
        <p className="mt-2 text-sm text-muted">Open Swiggy → {app} → Cart to review and check out. We never place orders for you.</p>
        {cart.source === "live" && (
          <p className="mt-2 text-xs text-muted">Already have Swiggy open? Close and reopen it, or pull down to refresh, to see the new cart.</p>
        )}
      </div>

      <Card className="rise rise-1 mt-5">
        <div className="flex items-center justify-between">
          <p className="font-semibold">{cart.title}</p>
          <SourceTag source={cart.source} />
        </div>
        <ul className="mt-3 space-y-2">
          {cart.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-2 text-sm">
              <span>
                {i.name} <span className="text-muted">× {i.qty}</span>
              </span>
              <span className="tabular-nums">{rupee(i.price * i.qty)}</span>
            </li>
          ))}
          {cart.items.length === 0 && <li className="text-sm text-muted">Swiggy returned an empty cart.</li>}
        </ul>
        {cart.bill.length > 0 && (
          <div className="mt-3 space-y-1 border-t border-line pt-3">
            {cart.bill.map((b, k) => {
              const last = k === cart.bill.length - 1;
              return (
                <div key={k} className={`flex justify-between text-sm ${last ? "pt-1 text-base font-bold" : "text-muted"}`}>
                  <span>{b.label}</span>
                  <span className="tabular-nums">{/^\d/.test(b.value) ? `₹${b.value}` : b.value}</span>
                </div>
              );
            })}
          </div>
        )}
        {cart.bill.length === 0 && cart.total !== null && (
          <div className="mt-3 flex justify-between border-t border-line pt-3 font-bold">
            <span>To pay</span>
            <span>{rupee(cart.total)}</span>
          </div>
        )}
        {cart.warnings.map((w) => (
          <p key={w} className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">{w}</p>
        ))}
      </Card>

      {cart.source === "mock" && <p className="mt-2 text-center text-[11px] text-muted">Demo cart: sample prices, not your real Swiggy account.</p>}

      <div className="mt-5 flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => router.push("/compare")}>
          Back to options
        </Button>
        <Button
          className="flex-1"
          onClick={() => {
            st.reset();
            router.push("/");
          }}
        >
          Plan another night
        </Button>
      </div>
    </div>
  );
}
