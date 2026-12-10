import { Suspense } from "react";
import { RequireAuth } from "@/components/Auth";
import { OrderDetail } from "@/components/Orders";
import { Page } from "@/components/ui";

export const metadata = { title: "Order" };

async function Detail({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  return <OrderDetail id={id} />;
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <Page title="Order">
      <RequireAuth>
        <Suspense fallback={<p className="text-slate-500">Loading…</p>}><Detail params={params} /></Suspense>
      </RequireAuth>
    </Page>
  );
}
