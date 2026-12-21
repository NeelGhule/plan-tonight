export interface OrderBill {
  itemTotal: number;
  deliveryFee: number;
  platformFee: number;
  taxes: number;
  total: number;
}

/** Estimate a Swiggy Food bill when the real cart bill isn't available yet. */
export function estimateOrderBill(args: {
  price: number;
  qty: number;
  deliveryFee: number;
  platformFee: number;
  gstPct: number;
}): OrderBill {
  const itemTotal = args.price * args.qty;
  const taxes = Math.round((itemTotal * args.gstPct) / 100);
  return {
    itemTotal,
    deliveryFee: args.deliveryFee,
    platformFee: args.platformFee,
    taxes,
    total: itemTotal + args.deliveryFee + args.platformFee + taxes,
  };
}
