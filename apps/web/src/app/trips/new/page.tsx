import { RequireAuth } from "@/components/Auth";
import { NewTripForm } from "@/components/Trips";
import { Page } from "@/components/ui";

export const metadata = { title: "Post a trip" };

export default function NewTripPage() {
  return (
    <Page title="Post your trip" lead="Earn by carrying items in your spare luggage allowance.">
      <RequireAuth><NewTripForm /></RequireAuth>
    </Page>
  );
}
