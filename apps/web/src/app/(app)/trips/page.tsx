export const metadata = { title: "Find a traveller" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="text-2xl font-bold text-brand-900">Find a traveller</h1>
      <p className="mt-4 text-slate-600">Upcoming trips on open routes, ranked by date, rating and price. (Phase 1: list from the trips table using rankTrips.)</p>
    </div>
  );
}
