import { PROHIBITED_ITEMS } from "@aircourier/core";

export const metadata = { title: "Customs rules" };

export default function CustomsPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold text-brand-900">Carrying items across borders</h1>
      <p className="mt-4 text-slate-600">
        Items you carry for someone else are their goods, not your personal effects. Declare every carried item at
        customs as goods carried for another person. The buyer pays any duty or tax that is due.
      </p>
      <h2 className="mt-10 text-xl font-semibold">Never carry</h2>
      <ul className="mt-4 list-disc space-y-1 pl-6 text-slate-700">
        {PROHIBITED_ITEMS.map((i) => <li key={i}>{i}</li>)}
      </ul>
      <h2 className="mt-10 text-xl font-semibold">Before you pack</h2>
      <ul className="mt-4 list-disc space-y-1 pl-6 text-slate-700">
        <li>Open and inspect the item. You can refuse anything you are not comfortable carrying.</li>
        <li>Check it matches the retail receipt uploaded by the buyer.</li>
        <li>Take the photos the app asks for. They protect you at customs and in any dispute.</li>
      </ul>
      <p className="mt-10 text-sm text-slate-500">
        This page is general guidance, not legal advice. Rules differ by country and change; check the destination
        customs authority before you fly.
      </p>
    </div>
  );
}
