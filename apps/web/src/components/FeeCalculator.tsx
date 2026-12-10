"use client";

import { useState } from "react";
import { LIMITS, formatUsd, quoteOrder, toCents } from "@aircourier/core";

export function FeeCalculator() {
  const [value, setValue] = useState(300);
  const [travellerFee, setTravellerFee] = useState(40);
  const itemCents = toCents(Math.min(Math.max(value, 1), LIMITS.maxItemValue / 100));
  const q = quoteOrder(itemCents, toCents(Math.max(travellerFee, 5)));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="font-semibold text-brand-900">What it costs</h2>
      <label className="mt-4 block text-sm text-slate-600">
        Item value (USD)
        <input type="number" min={1} max={LIMITS.maxItemValue / 100} value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="mt-4 block text-sm text-slate-600">
        Traveller fee (USD, set by the traveller)
        <input type="number" min={5} value={travellerFee}
          onChange={(e) => setTravellerFee(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <dl className="mt-6 space-y-2 text-sm">
        <div className="flex justify-between"><dt>Traveller fee</dt><dd>{formatUsd(q.travellerFee)}</dd></div>
        <div className="flex justify-between"><dt>AirCourier service fee</dt><dd>{formatUsd(q.platformFee)}</dd></div>
        <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold">
          <dt>You pay AirCourier</dt><dd>{formatUsd(q.buyerTotal)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-slate-500">
        You buy the item yourself. Any import duty or VAT due at the border is yours to pay; the traveller declares it.
      </p>
    </div>
  );
}
