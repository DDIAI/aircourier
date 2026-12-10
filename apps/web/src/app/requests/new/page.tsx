import { RequireAuth } from "@/components/Auth";
import { NewRequestForm } from "@/components/Requests";
import { Page } from "@/components/ui";

export const metadata = { title: "Send an item" };

export default function NewRequestPage() {
  return (
    <Page title="Send an item" lead="Tell travellers what you need. You buy the item yourself and ship it to the traveller once you've paid.">
      <RequireAuth><NewRequestForm /></RequireAuth>
    </Page>
  );
}
