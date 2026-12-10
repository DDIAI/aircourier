import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AirCourier", template: "%s · AirCourier" },
  description: "Verified travellers carry items in their spare luggage allowance and get paid for it.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-slate-200">
          <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-lg font-semibold text-brand-900">AirCourier</Link>
            <div className="flex gap-6 text-sm text-slate-600">
              <Link href="/trips">Find a traveller</Link>
              <Link href="/requests/new">Send an item</Link>
              <Link href="/customs">Customs rules</Link>
              <Link href="/account/verify" className="font-medium text-brand-600">Sign in</Link>
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
          © AirCourier. Travellers must declare all carried items at customs.
        </footer>
      </body>
    </html>
  );
}
