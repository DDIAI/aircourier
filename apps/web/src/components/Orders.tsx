"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatUsd } from "@aircourier/core";
import { NEXT_STEP, STATUS_LABEL, roleIn, type Order } from "@aircourier/client";
import { getApi } from "@/lib/api";
import { useAction, useLoad, useUser } from "@/lib/hooks";
import { dateLabel } from "./Trips";
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Textarea } from "./ui";

const tone = (s: Order["status"]) =>
  s === "completed" ? "green" : s === "disputed" ? "red" : s === "cancelled" ? "slate" : s === "matched" || s === "payment_pending" ? "amber" : "blue";

export function OrderList() {
  const user = useUser();
  const { data, error, loading } = useLoad(() => getApi().myOrders());
  if (error) return <ErrorText>{error}</ErrorText>;
  if (loading || !user) return <p className="text-slate-500">Loading…</p>;
  if (!data?.length) return <Empty>No orders yet. <Link className="text-brand-600" href="/requests/new">Send an item</Link> or <Link className="text-brand-600" href="/requests">carry one</Link>.</Empty>;
  return (
    <ul className="space-y-3">
      {data.map((o) => {
        const role = roleIn(o, user.id)!;
        return (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="block rounded-2xl border border-slate-200 p-5 hover:border-brand-500">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{o.request?.item_name}</span>
                <Badge tone={tone(o.status)}>{STATUS_LABEL[o.status]}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {role === "buyer" ? `Carried by ${o.traveller?.display_alias}` : `For ${o.buyer?.display_alias}`} · {o.trip?.origin} → {o.trip?.destination} · departs {o.trip ? dateLabel(o.trip.departs_on) : ""}
              </p>
              <p className="mt-1 text-sm text-slate-500">{NEXT_STEP[o.status][role]}</p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const PIPELINE: Order["status"][] = ["matched", "paid", "shipped_to_traveller", "traveller_received", "in_transit", "delivered", "completed"];

export function OrderDetail({ id }: { id: string }) {
  const user = useUser();
  const order = useLoad(() => getApi().order(id), [id]);
  const events = useLoad(() => getApi().orderEvents(id), [id]);
  const reloadAll = () => { void order.reload(); void events.reload(); };

  useEffect(() => getApi().watchOrder(id, (what) => { if (what === "order") reloadAll(); }), [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (order.error) return <ErrorText>{order.error}</ErrorText>;
  if (!order.data || !user) return <p className="text-slate-500">Loading…</p>;
  const o = order.data;
  const role = roleIn(o, user.id);
  if (!role) return <ErrorText>You are not part of this order.</ErrorText>;
  const stage = PIPELINE.indexOf(o.status === "posted_locally" ? "in_transit" : o.status === "payment_pending" ? "matched" : o.status);

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div className="space-y-6">
        <Card>
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-semibold">{o.request?.item_name}</h2>
              <p className="text-sm text-slate-600">{o.trip?.origin} → {o.trip?.destination} · departs {o.trip ? dateLabel(o.trip.departs_on) : ""}</p>
              <p className="mt-1 text-sm text-slate-600">{role === "buyer" ? `Traveller: ${o.traveller?.display_alias}` : `Buyer: ${o.buyer?.display_alias}`}</p>
            </div>
            <Badge tone={tone(o.status)}>{STATUS_LABEL[o.status]}</Badge>
          </div>
          {stage >= 0 && (
            <ol className="mt-6 flex gap-1">
              {PIPELINE.map((s, i) => (
                <li key={s} className="flex-1">
                  <div className={`h-1.5 rounded-full ${i <= stage ? "bg-brand-500" : "bg-slate-200"}`} />
                  <span className={`mt-1 block text-[11px] ${i === stage ? "font-semibold text-brand-900" : "text-slate-500"}`}>{STATUS_LABEL[s]}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-6 rounded-lg bg-brand-50 p-4 text-sm text-brand-900">{NEXT_STEP[o.status][role]}</p>
          <Actions order={o} role={role} onDone={reloadAll} />
        </Card>
        <Chat orderId={o.id} me={user.id} />
      </div>
      <div className="space-y-6">
        <Card>
          <h3 className="font-semibold">Payment</h3>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between"><dt>Item value (bought by buyer)</dt><dd>{formatUsd(o.item_value_cents)}</dd></div>
            <div className="flex justify-between"><dt>Traveller fee</dt><dd>{formatUsd(o.traveller_fee_cents)}</dd></div>
            {role === "buyer" && <div className="flex justify-between"><dt>Service fee</dt><dd>{formatUsd(o.platform_fee_cents)}</dd></div>}
            {role === "buyer" && <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatUsd(o.buyer_total_cents)}</dd></div>}
          </dl>
          {o.retailer_tracking && <p className="mt-3 text-sm">Retailer tracking: <span className="font-mono">{o.retailer_tracking}</span></p>}
          {o.local_tracking && <p className="mt-1 text-sm">Local post tracking: <span className="font-mono">{o.local_tracking}</span></p>}
        </Card>
        <Card>
          <h3 className="font-semibold">History</h3>
          <ol className="mt-3 space-y-2 text-sm">
            {(events.data ?? []).map((e) => (
              <li key={e.id} className="flex justify-between gap-4">
                <span>{STATUS_LABEL[e.to_status]} <span className="text-slate-500">by {e.actor_role}</span></span>
                <span className="text-slate-500">{new Date(e.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}

function Actions({ order: o, role, onDone }: { order: Order; role: "buyer" | "traveller"; onDone: () => void }) {
  const act = useAction();
  const [tracking, setTracking] = useState("");
  const [code, setCode] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [checks, setChecks] = useState({ inspected: false, receipt: false, allowed: false, declare: false });
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reason, setReason] = useState("");
  const api = getApi();
  const go = (fn: () => Promise<unknown>) => void act.run(async () => { await fn(); onDone(); });
  const canCancel = ["matched", "payment_pending", "paid"].includes(o.status) || (role === "traveller" && o.status === "shipped_to_traveller");
  const canDispute = ["paid", "shipped_to_traveller", "traveller_received", "in_transit", "posted_locally", "delivered"].includes(o.status);

  return (
    <div className="mt-6 space-y-4">
      {role === "buyer" && (o.status === "matched" || o.status === "payment_pending") && (
        <Button disabled={act.busy} onClick={() => void act.run(async () => { window.location.href = (await api.pay(o.id)).url; })}>
          Pay {formatUsd(o.buyer_total_cents)}
        </Button>
      )}

      {role === "buyer" && o.status === "paid" && (
        <>
          <ShipToAddress tripId={o.trip_id} />
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go(() => api.advance(o.id, "shipped_to_traveller", { tracking })); }}>
            <Input placeholder="Retailer tracking number" required value={tracking} onChange={(e) => setTracking(e.target.value)} />
            <Button disabled={act.busy}>I&apos;ve shipped it</Button>
          </form>
        </>
      )}

      {role === "buyer" && ["paid", "shipped_to_traveller", "traveller_received", "in_transit"].includes(o.status) && <HandoverCode orderId={o.id} />}

      {role === "traveller" && o.status === "shipped_to_traveller" && (
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          go(async () => {
            const paths = [];
            for (const f of Array.from(files ?? [])) paths.push(await api.uploadEvidence(o.id, f, f.name.split(".").pop() ?? "jpg", f.type));
            await api.recordDeclaration(o.id, paths);
            await api.advance(o.id, "traveller_received");
          });
        }}>
          <Field label="Photos of the item and its packaging"><Input type="file" accept="image/*" multiple required onChange={(e) => setFiles(e.target.files)} /></Field>
          {([
            ["inspected", "I opened the package and inspected the contents"],
            ["receipt", "It matches the retail receipt and description"],
            ["allowed", "It contains nothing on the prohibited list"],
            ["declare", "I will declare it at customs as goods carried for someone else"],
          ] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} /> {label}
            </label>
          ))}
          <Button disabled={act.busy || !Object.values(checks).every(Boolean)}>Confirm I have it</Button>
          <p className="text-xs text-slate-500">Not comfortable carrying it? Cancel below; the buyer is refunded in full.</p>
        </form>
      )}

      {role === "traveller" && o.status === "traveller_received" && (
        <Button disabled={act.busy} onClick={() => go(() => api.advance(o.id, "in_transit"))}>I&apos;m travelling with it</Button>
      )}

      {role === "traveller" && o.status === "in_transit" && (
        <div className="space-y-3">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go(() => api.advance(o.id, "delivered", { handoverCode: code.trim() })); }}>
            <Input placeholder="Buyer's 6-digit code" inputMode="numeric" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} />
            <Button disabled={act.busy}>Hand over</Button>
          </form>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go(() => api.advance(o.id, "posted_locally", { tracking })); }}>
            <Input placeholder="Or: local post tracking number" required value={tracking} onChange={(e) => setTracking(e.target.value)} />
            <Button variant="secondary" disabled={act.busy}>I posted it</Button>
          </form>
        </div>
      )}

      {role === "buyer" && o.status === "posted_locally" && (
        <Button disabled={act.busy} onClick={() => go(() => api.advance(o.id, "delivered"))}>It arrived</Button>
      )}

      {role === "buyer" && o.status === "delivered" && (
        <Button disabled={act.busy} onClick={() => go(() => api.confirmAndRelease(o.id))}>All good, release payment</Button>
      )}

      {o.status === "completed" && <ReviewForm orderId={o.id} />}

      <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
        {canCancel && (
          <Button variant="secondary" disabled={act.busy} onClick={() => {
            if (window.confirm("Cancel this order? Refunds follow the cancellation policy.")) go(() => api.cancelOrder(o.id));
          }}>Cancel order</Button>
        )}
        {canDispute && !disputeOpen && <Button variant="danger" onClick={() => setDisputeOpen(true)}>Report a problem</Button>}
      </div>
      {disputeOpen && (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); go(() => api.openDispute(o.id, reason)); }}>
          <Textarea rows={3} minLength={10} required placeholder="What went wrong? Payment is frozen while our team reviews it." value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button variant="danger" disabled={act.busy}>Open dispute</Button>
        </form>
      )}
      <ErrorText>{act.error}</ErrorText>
    </div>
  );
}

function ShipToAddress({ tripId }: { tripId: string }) {
  const { data } = useLoad(() => getApi().tripAddress(tripId), [tripId]);
  if (!data) return null;
  return (
    <div className="rounded-lg border border-slate-200 p-4 text-sm">
      <p className="font-medium">Ship your item to</p>
      <p className="mt-1 whitespace-pre-line">{data}</p>
    </div>
  );
}

function HandoverCode({ orderId }: { orderId: string }) {
  const [code, setCode] = useState<string>();
  const { busy, error, run } = useAction();
  return (
    <div className="rounded-lg border border-slate-200 p-4 text-sm">
      <p className="font-medium">Your handover code</p>
      <p className="text-slate-600">Give it to the traveller only when you have the item in your hands.</p>
      {code ? <p className="mt-2 font-mono text-2xl tracking-widest">{code}</p> : (
        <Button variant="secondary" className="mt-2" disabled={busy} onClick={() => void run(async () => setCode((await getApi().handoverCode(orderId)).code))}>Show code</Button>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function ReviewForm({ orderId }: { orderId: string }) {
  const existing = useLoad(() => getApi().myReviewFor(orderId), [orderId]);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  const { busy, error, run } = useAction();
  if (existing.loading) return null;
  if (existing.data) return <p className="text-sm text-slate-600">Thanks for rating. Ratings appear once both of you have rated, or after 14 days.</p>;
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await getApi().submitReview(orderId, stars, comment || undefined); await existing.reload(); }); }}>
      <p className="font-medium">How did it go?</p>
      <div className="flex gap-1 text-2xl">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} stars`} onClick={() => setStars(n)} className={n <= stars ? "text-amber-500" : "text-slate-300"}>★</button>
        ))}
      </div>
      <Textarea rows={2} maxLength={1000} placeholder="Optional comment" value={comment} onChange={(e) => setComment(e.target.value)} />
      <Button disabled={busy}>Submit rating</Button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

function Chat({ orderId, me }: { orderId: string; me: string }) {
  const msgs = useLoad(() => getApi().messages(orderId), [orderId]);
  const [body, setBody] = useState("");
  const { busy, error, run } = useAction();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => getApi().watchOrder(orderId, (w) => { if (w === "message") void msgs.reload(); }), [orderId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => end.current?.scrollIntoView({ block: "nearest" }), [msgs.data]);
  return (
    <Card>
      <h3 className="font-semibold">Messages</h3>
      <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
        {(msgs.data ?? []).map((m) => (
          <div key={m.id} className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${m.sender_id === me ? "ml-auto bg-brand-600 text-white" : "bg-slate-100"}`}>{m.body}</div>
        ))}
        <div ref={end} />
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await getApi().sendMessage(orderId, body); setBody(""); await msgs.reload(); }); }}>
        <Input value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} required placeholder="Write a message" />
        <Button disabled={busy}>Send</Button>
      </form>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
