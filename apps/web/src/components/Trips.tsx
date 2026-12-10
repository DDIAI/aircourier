"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AIRPORTS, CORRIDORS, PROHIBITED_ITEMS, formatUsd, toCents } from "@aircourier/core";
import { getApi } from "@/lib/api";
import { useAction, useLoad } from "@/lib/hooks";
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Select, Stars, Textarea } from "./ui";

export const airportName = (code: string) => {
  const a = AIRPORTS[code as keyof typeof AIRPORTS];
  return a ? `${a.city} (${code})` : code;
};

export const dateLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function TripList() {
  const { data, error, loading } = useLoad(() => getApi().openTrips());
  if (error) return <ErrorText>{error}</ErrorText>;
  if (loading) return <p className="text-slate-500">Loading trips…</p>;
  if (!data?.length) return <Empty>No upcoming trips yet. Post a request and travellers on your route will see it.</Empty>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {data.map((t) => {
        const spare = Number(t.capacity_kg) - Number(t.used_kg);
        return (
          <li key={t.id}>
            <Card>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{airportName(t.origin)} → {airportName(t.destination)}</p>
                  <p className="text-sm text-slate-600">Departs {dateLabel(t.departs_on)}</p>
                </div>
                <Badge tone="blue">{formatUsd(t.traveller_fee_cents)} / item</Badge>
              </div>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span>{t.traveller?.display_alias} {t.traveller?.identity_status === "verified" && <Badge tone="green">ID verified</Badge>}</span>
                <Stars sum={t.traveller?.rating_sum ?? 0} count={t.traveller?.rating_count ?? 0} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{spare.toFixed(1)} kg spare</p>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

export function MyTrips() {
  const { data } = useLoad(() => getApi().myTrips());
  if (!data?.length) return null;
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-lg font-semibold">Your trips</h2>
      <ul className="space-y-2">
        {data.map((t) => (
          <li key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm">
            <span>{t.origin} → {t.destination} · {dateLabel(t.departs_on)}</span>
            <span className="text-slate-500">{Number(t.used_kg)} / {Number(t.capacity_kg)} kg · <Badge>{t.status}</Badge></span>
          </li>
        ))}
      </ul>
      <Link href="/requests" className="mt-3 inline-block text-sm font-medium text-brand-600">Find requests to carry →</Link>
    </section>
  );
}

export function NewTripForm() {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [corridor, setCorridor] = useState(0);
  const [departsOn, setDepartsOn] = useState("");
  const [arrivesOn, setArrivesOn] = useState("");
  const [capacity, setCapacity] = useState("10");
  const [fee, setFee] = useState("40");
  const [address, setAddress] = useState("");
  const [agreed, setAgreed] = useState(false);

  return (
    <Card className="max-w-2xl">
      <form className="space-y-5" onSubmit={(e) => {
        e.preventDefault();
        const c = CORRIDORS[corridor]!;
        void run(async () => {
          await getApi().createTrip({
            origin: c.origin, destination: c.destination, departsOn, arrivesOn: arrivesOn || departsOn,
            capacityKg: Number(capacity), travellerFeeCents: toCents(Number(fee)), address,
          });
          router.push("/trips");
        });
      }}>
        <Field label="Route">
          <Select value={corridor} onChange={(e) => setCorridor(Number(e.target.value))}>
            {CORRIDORS.map((c, i) => <option key={i} value={i}>{airportName(c.origin)} → {airportName(c.destination)}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Departure date"><Input type="date" required value={departsOn} onChange={(e) => setDepartsOn(e.target.value)} /></Field>
          <Field label="Arrival date"><Input type="date" value={arrivesOn} min={departsOn} onChange={(e) => setArrivesOn(e.target.value)} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Spare luggage (kg)" hint="A checked bag often has 10 to 15 kg to spare."><Input type="number" min={0.5} max={46} step={0.5} required value={capacity} onChange={(e) => setCapacity(e.target.value)} /></Field>
          <Field label="Your fee per item (USD)" hint="Most travellers charge $30 to $80."><Input type="number" min={5} max={500} required value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
        </div>
        <Field label="Where buyers should ship items" hint="Only shown to a buyer after they have paid.">
          <Textarea rows={3} required value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Before you accept anything</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>You will inspect every item and can refuse it.</li>
            <li>You will declare carried items at customs as goods carried for someone else.</li>
            <li>Never carry: {PROHIBITED_ITEMS.slice(0, 4).join("; ").toLowerCase()}, and the rest of the <Link className="underline" href="/customs">list</Link>.</li>
          </ul>
          <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I agree to these rules</label>
        </div>
        <Button disabled={busy || !agreed}>{busy ? "Posting…" : "Post trip"}</Button>
        <ErrorText>{error}</ErrorText>
      </form>
    </Card>
  );
}
