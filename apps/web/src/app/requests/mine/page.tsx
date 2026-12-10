import { RequireAuth } from "@/components/Auth";
import { MyRequests } from "@/components/Requests";
import { Page } from "@/components/ui";

export const metadata = { title: "Your requests" };

export default function MyRequestsPage() {
  return (
    <Page title="Your requests">
      <RequireAuth><MyRequests /></RequireAuth>
    </Page>
  );
}
