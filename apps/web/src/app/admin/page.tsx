import { AdminDisputes } from "@/components/Admin";
import { RequireAuth } from "@/components/Auth";
import { Page } from "@/components/ui";

export const metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <Page title="Disputes" lead="Payment is frozen on each of these until you decide.">
      <RequireAuth><AdminDisputes /></RequireAuth>
    </Page>
  );
}
