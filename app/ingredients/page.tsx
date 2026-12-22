"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import IngredientChips from "@/components/IngredientChips";
import { Button, Card, ErrorBox, StepDots } from "@/components/ui";
import type { Ingredient } from "@/lib/types";
import { usePlan } from "../state";

export default function IngredientsPage() {
  const router = useRouter();
  const st = usePlan();
  const [items, setItems] = useState<Ingredient[]>(st.ingredients);

  useEffect(() => {
    if (!st.hydrated) return;
    setItems(st.ingredients);
    if (st.ingredients.length === 0) router.replace("/");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.hydrated]);

  const lowConfidence = items.filter((i) => i.confidence !== null && i.confidence < 0.6);

  return (
    <div className="mx-auto max-w-md">
      <StepDots step={2} />
      <h1 className="rise text-2xl font-extrabold tracking-tight">Is this what you have?</h1>
      <p className="rise mt-1 text-sm text-muted">Remove anything we got wrong and add what we missed. Your list decides what you need to buy.</p>

      <Card className="rise rise-1 mt-4">
        {st.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={st.photo} alt="Your ingredients" className="mb-3 h-28 w-full rounded-xl object-cover" />
        )}
        <IngredientChips items={items} onChange={setItems} />
        {lowConfidence.length > 0 && (
          <p className="mt-3 text-xs text-amber-700">Double-check {lowConfidence.map((i) => i.name).join(", ")}: the photo wasn&apos;t clear.</p>
        )}
      </Card>

      {items.length === 0 && (
        <div className="mt-3">
          <ErrorBox message="Add at least one item to plan with." />
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <Button variant="secondary" onClick={() => router.push("/")}>
          Back
        </Button>
        <Button
          className="flex-1 text-base"
          disabled={items.length === 0}
          onClick={() => {
            st.set({ ingredients: items, plan: null, cart: null });
            router.push("/compare");
          }}
        >
          Show my options
        </Button>
      </div>
    </div>
  );
}
