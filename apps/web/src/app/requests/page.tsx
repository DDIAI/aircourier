import Link from "next/link";
import { OpenRequests } from "@/components/Requests";
import { Page } from "@/components/ui";

export const metadata = { title: "Requests" };

export default function RequestsPage() {
  return (
    <Page title="Items people need carried" lead="Pick requests that fit your trip. You'll inspect each item before you pack it."
      actions={<div className="flex gap-3">
        <Link href="/requests/mine" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium">Your requests</Link>
        <Link href="/requests/new" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">Send an item</Link>
      </div>}>
      <OpenRequests />
    </Page>
  );
}
