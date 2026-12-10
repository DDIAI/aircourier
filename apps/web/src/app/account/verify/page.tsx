import { Account } from "@/components/Account";
import { RequireAuth } from "@/components/Auth";
import { Page } from "@/components/ui";

export const metadata = { title: "Your account" };

export default function AccountPage() {
  return (
    <Page title="Your account" lead="Your profile, identity check and payout setup.">
      <RequireAuth><Account /></RequireAuth>
    </Page>
  );
}
