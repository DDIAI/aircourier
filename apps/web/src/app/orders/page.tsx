import { RequireAuth } from "@/components/Auth";
import { OrderList } from "@/components/Orders";
import { Page } from "@/components/ui";

export const metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <Page title="Your orders" lead="Everything you're sending or carrying.">
      <RequireAuth><OrderList /></RequireAuth>
    </Page>
  );
}
