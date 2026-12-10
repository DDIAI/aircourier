import { Suspense } from "react";
import { ORDER_STATUSES } from "@aircourier/core";

async function OrderHeading({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  return <h1 className="text-2xl font-bold text-brand-900">Order {id.slice(0, 8)}</h1>;
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <Suspense fallback={<h1 className="text-2xl font-bold text-brand-900">Order</h1>}>
        <OrderHeading params={params} />
      </Suspense>
      <ol className="mt-8 space-y-2 text-sm text-slate-600">
        {ORDER_STATUSES.filter((s) => s !== "disputed" && s !== "cancelled").map((s) => (
          <li key={s} className="rounded-lg border border-slate-200 px-4 py-2">{s.replaceAll("_", " ")}</li>
        ))}
      </ol>
      <p className="mt-6 text-slate-600">Phase 1: live timeline, chat, evidence uploads and actions per status.</p>
    </div>
  );
}
