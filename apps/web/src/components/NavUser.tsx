"use client";

import Link from "next/link";
import { useUser } from "@/lib/hooks";

export function NavUser() {
  const user = useUser();
  if (!user) return <Link href="/account" className="font-medium text-brand-600">Sign in</Link>;
  return (
    <>
      <Link href="/orders">Orders</Link>
      <Link href="/account" className="font-medium text-brand-600">Account</Link>
    </>
  );
}
