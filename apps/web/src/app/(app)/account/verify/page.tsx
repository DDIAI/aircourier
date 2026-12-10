export const metadata = { title: "Verify your identity" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="text-2xl font-bold text-brand-900">Verify your identity</h1>
      <p className="mt-4 text-slate-600">Starts a Stripe Identity check through the identity-session function. (Phase 1.)</p>
    </div>
  );
}
