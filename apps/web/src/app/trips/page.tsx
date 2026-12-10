import Link from "next/link";
import { MyTrips, TripList } from "@/components/Trips";
import { Page } from "@/components/ui";

export const metadata = { title: "Trips" };

export default function TripsPage() {
  return (
    <Page title="Upcoming trips" lead="Verified travellers flying open routes, soonest first."
      actions={<Link href="/trips/new" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">Post your trip</Link>}>
      <MyTrips />
      <TripList />
    </Page>
  );
}
