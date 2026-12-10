import Link from "next/link";
import { FeeCalculator } from "@/components/FeeCalculator";

const steps = [
  { title: "Post what you need", body: "Add the item, its value and weight. You buy it yourself from the retailer." },
  { title: "Match a verified traveller", body: "Travellers flying your route with spare allowance accept your request." },
  { title: "Pay with protection", body: "Your payment is held until the item reaches you. Then the traveller is paid." },
  { title: "Meet and confirm", body: "Hand over in person with your 6-digit code, then rate each other." },
];

export default function Home() {
  return (
    <>
      <section className="bg-gradient-to-b from-brand-50 to-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-2 md:items-center">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-brand-900 md:text-5xl">
              Your spare luggage allowance, put to work.
            </h1>
            <p className="mt-6 text-lg text-slate-600">
              AirCourier connects people who need items brought from abroad with ID-verified travellers already
              making the trip. Faster than freight, cheaper than couriers, declared properly at the border.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/requests/new" className="rounded-lg bg-brand-600 px-5 py-3 font-medium text-white hover:bg-brand-500">
                Send an item
              </Link>
              <Link href="/trips" className="rounded-lg border border-slate-300 px-5 py-3 font-medium text-slate-800 hover:bg-slate-50">
                Earn on your next trip
              </Link>
            </div>
            <p className="mt-6 text-sm text-slate-500">Now open: Miami and New York to Port of Spain.</p>
          </div>
          <FeeCalculator />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-2xl font-semibold text-brand-900">How it works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-slate-200 p-6">
              <span className="text-sm font-semibold text-brand-600">Step {i + 1}</span>
              <h3 className="mt-2 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
