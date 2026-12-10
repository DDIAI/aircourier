"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CORRIDORS, ITEM_CATEGORIES, LIMITS, PROHIBITED_ITEMS, formatUsd, quoteOrder, toCents } from "@aircourier/core";
import type { Request, Trip } from "@aircourier/client";
import { getApi } from "@/lib/api";
import { useAction, useLoad, useUser } from "@/lib/hooks";
import { airportName, dateLabel } from "./Trips";
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Select, Stars } from "./ui";

/** Open requests, for travellers to pick from. */
export function OpenRequests() {
  const user = useUser();
  const requests = useLoad(() => getApi().openRequests());
  const trips = useLoad(async () => (user ? (await getApi().myTrips()).filter((t) => t.status === "open") : []), [user?.id]);

  if (user === null) return <Empty>Sign in to see what people need carried. <Link className="text-brand-600" href="/account">Sign in</Link></Empty>;
  if (requests.error) return <ErrorText>{requests.error}</ErrorText>;
  if (requests.loading) return <p className="text-slate-500">Loading requests…</p>;
  const list = (requests.data ?? []).filter((r) => r.buyer_id !== user?.id);
  if (!list.length) return <Empty>No open requests right now.</Empty>;
  return (
    <ul className="space-y-4">
      {list.map((r) => <RequestRow key={r.id} r={r} myTrips={trips.data ?? []} onAccepted={requests.reload} />)}
    </ul>
  );
}

function RequestRow({ r, myTrips, onAccepted }: { r: Request; myTrips: Trip[]; onAccepted: () => void }) {
  const router = useRouter();
  const fits = myTrips.filter((t) => t.origin === r.origin && t.destination === r.destination && (!r.needed_by || t.departs_on <= r.needed_by));
  const [picked, setTripId] = useState("");
  const tripId = picked || fits[0]?.id || "";
  const { busy, error, run } = useAction();
  return (
    <li>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-semibold">{r.item_name} <Badge>{r.category}</Badge></p>
            <p className="text-sm text-slate-600">{airportName(r.origin)} → {airportName(r.destination)}{r.needed_by ? ` · needed by ${dateLabel(r.needed_by)}` : ""}</p>
            <p className="mt-1 text-sm text-slate-600">Value {formatUsd(r.item_value_cents)} · {Number(r.weight_kg)} kg</p>
            <p className="mt-1 text-xs text-slate-500">{r.buyer?.display_alias} · <Stars sum={r.buyer?.rating_sum ?? 0} count={r.buyer?.rating_count ?? 0} /></p>
          </div>
          {fits.length ? (
            <div className="flex items-center gap-2">
              <Select value={tripId} onChange={(e) => setTripId(e.target.value)} className="max-w-56">
                {fits.map((t) => <option key={t.id} value={t.id}>Trip {dateLabel(t.departs_on)} · {formatUsd(t.traveller_fee_cents)}</option>)}
              </Select>
              <Button disabled={busy || !tripId} onClick={() => void run(async () => {
                const orderId = await getApi().acceptRequest(r.id, tripId);
                onAccepted();
                router.push(`/orders/${orderId}`);
              })}>{busy ? "Accepting…" : "Carry this"}</Button>
            </div>
          ) : (
            <Link href="/trips/new" className="text-sm font-medium text-brand-600">Post a trip on this route to carry it</Link>
          )}
        </div>
        <ErrorText>{error}</ErrorText>
      </Card>
    </li>
  );
}

export function NewRequestForm() {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [corridor, setCorridor] = useState(0);
  const [itemName, setItemName] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [category, setCategory] = useState<(typeof ITEM_CATEGORIES)[number]>(ITEM_CATEGORIES[0]);
  const [value, setValue] = useState("");
  const [weight, setWeight] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [agreed, setAgreed] = useState(false);
  const valueCents = toCents(Number(value) || 0);
  const quote = valueCents > 0 ? quoteOrder(Math.min(valueCents, LIMITS.maxItemValue), toCents(Number(maxFee) || 40)) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <Card>
        <form className="space-y-5" onSubmit={(e) => {
          e.preventDefault();
          const c = CORRIDORS[corridor]!;
          void run(async () => {
            await getApi().createRequest({
              origin: c.origin, destination: c.destination, itemName, productUrl: productUrl || undefined, category,
              itemValueCents: valueCents, weightKg: Number(weight), neededBy: neededBy || null,
              maxTravellerFeeCents: maxFee ? toCents(Number(maxFee)) : undefined, acceptsProhibitedItemsRules: true,
            });
            router.push("/requests/mine");
          });
        }}>
          <Field label="Route">
            <Select value={corridor} onChange={(e) => setCorridor(Number(e.target.value))}>
              {CORRIDORS.map((c, i) => <option key={i} value={i}>{airportName(c.origin)} → {airportName(c.destination)}</option>)}
            </Select>
          </Field>
          <Field label="What is it?"><Input required minLength={2} maxLength={120} value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Noise-cancelling headphones" /></Field>
          <Field label="Product link (optional)"><Input type="url" pattern="https://.*" value={productUrl} onChange={(e) => setProductUrl(e.target.value)} placeholder="https://" /></Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                {ITEM_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Value (USD)" hint="Up to $1,500"><Input type="number" min={1} max={LIMITS.maxItemValue / 100} step="0.01" required value={value} onChange={(e) => setValue(e.target.value)} /></Field>
            <Field label="Weight (kg)"><Input type="number" min={0.1} max={LIMITS.maxItemWeightKg} step="0.1" required value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Needed by (optional)"><Input type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} /></Field>
            <Field label="Most you'll pay the traveller (USD, optional)"><Input type="number" min={5} value={maxFee} onChange={(e) => setMaxFee(e.target.value)} /></Field>
          </div>
          <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-medium">This can&apos;t be carried</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{PROHIBITED_ITEMS.map((i) => <li key={i}>{i}</li>)}</ul>
            <p className="mt-2">The traveller will open and inspect your item and declare it at customs. Any duty or tax due is yours to pay.</p>
            <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I understand and my item follows these rules</label>
          </div>
          <Button disabled={busy || !agreed}>{busy ? "Posting…" : "Post request"}</Button>
          <ErrorText>{error}</ErrorText>
        </form>
      </Card>
      {quote && (
        <Card className="h-fit">
          <h2 className="font-semibold text-brand-900">Estimated cost</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Traveller fee {maxFee ? "(your max)" : "(typical)"}</dt><dd>{formatUsd(quote.travellerFee)}</dd></div>
            <div className="flex justify-between"><dt>Service fee</dt><dd>{formatUsd(quote.platformFee)}</dd></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold"><dt>Total</dt><dd>{formatUsd(quote.buyerTotal)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">Plus the item itself, which you buy from the retailer, and any duty due.</p>
        </Card>
      )}
    </div>
  );
}

export function MyRequests() {
  const { data, error, loading, reload } = useLoad(() => getApi().myRequests());
  if (error) return <ErrorText>{error}</ErrorText>;
  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (!data?.length) return <Empty>You have no requests yet. <Link className="text-brand-600" href="/requests/new">Post one</Link></Empty>;
  return (
    <ul className="space-y-4">
      {data.map((r) => <MyRequestRow key={r.id} r={r} onChange={reload} />)}
    </ul>
  );
}

function MyRequestRow({ r, onChange }: { r: Request; onChange: () => void }) {
  const matches = useLoad(() => (r.status === "open" ? getApi().matchesFor(r) : Promise.resolve([])), [r.id, r.status]);
  const cancel = useAction();
  return (
    <li>
      <Card>
        <div className="flex items-start justify-between">
          <div>
            <p className="font-semibold">{r.item_name}</p>
            <p className="text-sm text-slate-600">{r.origin} → {r.destination} · {formatUsd(r.item_value_cents)} · {Number(r.weight_kg)} kg</p>
          </div>
          <Badge tone={r.status === "open" ? "blue" : r.status === "matched" ? "green" : "slate"}>{r.status}</Badge>
        </div>
        {r.status === "open" && (
          <>
            <h3 className="mt-4 text-sm font-medium text-slate-700">Travellers who could carry it</h3>
            {matches.data?.length ? (
              <ul className="mt-2 space-y-1 text-sm">
                {matches.data.slice(0, 5).map(({ trip, score }) => (
                  <li key={trip.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span>{trip.traveller?.display_alias} · departs {dateLabel(trip.departs_on)}</span>
                    <span>{formatUsd(trip.traveller_fee_cents)} · match {score}%</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-slate-500">No trips yet. Travellers on this route can see your request.</p>}
            <Button variant="secondary" className="mt-4" disabled={cancel.busy} onClick={() => void cancel.run(async () => { await getApi().cancelRequest(r.id); onChange(); })}>Cancel request</Button>
            <ErrorText>{cancel.error}</ErrorText>
          </>
        )}
        {r.status === "matched" && <Link href="/orders" className="mt-3 inline-block text-sm font-medium text-brand-600">A traveller accepted. Go to your orders →</Link>}
      </Card>
    </li>
  );
}
