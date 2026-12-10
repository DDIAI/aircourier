"use client";

import Link from "next/link";
import { useState } from "react";
import { formatUsd, toCents } from "@aircourier/core";
import { getApi } from "@/lib/api";
import { useAction, useLoad, useProfile } from "@/lib/hooks";
import { Button, Card, Empty, ErrorText, Input, Textarea } from "./ui";

export function AdminDisputes() {
  const me = useProfile();
  const disputes = useLoad(() => getApi().disputes());
  if (me.data && !me.data.profile.is_admin) return <ErrorText>Admins only.</ErrorText>;
  if (disputes.error) return <ErrorText>{disputes.error}</ErrorText>;
  if (disputes.loading) return <p className="text-slate-500">Loading…</p>;
  if (!disputes.data?.length) return <Empty>No open disputes.</Empty>;
  return (
    <ul className="space-y-4">
      {disputes.data.map((d) => <DisputeRow key={d.id} d={d} onDone={disputes.reload} />)}
    </ul>
  );
}

function DisputeRow({ d, onDone }: { d: Awaited<ReturnType<ReturnType<typeof getApi>["disputes"]>>[number]; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [refund, setRefund] = useState(String(d.order.buyer_total_cents / 100));
  const { busy, error, run } = useAction();
  return (
    <li>
      <Card>
        <div className="flex justify-between">
          <Link href={`/orders/${d.order_id}`} className="font-semibold text-brand-600">Order {d.order_id.slice(0, 8)}</Link>
          <span className="text-sm text-slate-500">{new Date(d.created_at).toLocaleString()}</span>
        </div>
        <p className="mt-2 text-sm">{d.reason}</p>
        <p className="mt-1 text-xs text-slate-500">Buyer paid {formatUsd(d.order.buyer_total_cents)} · traveller fee {formatUsd(d.order.traveller_fee_cents)}</p>
        <Textarea className="mt-4" rows={2} placeholder="Decision note (shown in the order history)" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Input type="number" min={0.01} step="0.01" className="max-w-32" value={refund} onChange={(e) => setRefund(e.target.value)} />
          <Button variant="danger" disabled={busy || note.length < 5} onClick={() => void run(async () => {
            await getApi().resolveDispute({ orderId: d.order_id, outcome: "refund_buyer", refundCents: toCents(Number(refund)), note });
            onDone();
          })}>Refund buyer</Button>
          <Button disabled={busy || note.length < 5} onClick={() => void run(async () => {
            await getApi().resolveDispute({ orderId: d.order_id, outcome: "pay_traveller", note });
            onDone();
          })}>Pay traveller</Button>
        </div>
        <ErrorText>{error}</ErrorText>
      </Card>
    </li>
  );
}
