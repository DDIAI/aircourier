"use client";

import { useState, type ReactNode } from "react";
import { getApi } from "@/lib/api";
import { useAction, useUser } from "@/lib/hooks";
import { Button, Card, ErrorText, Field, Input } from "./ui";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();

  return (
    <Card className="mx-auto max-w-md">
      <h2 className="text-xl font-semibold text-brand-900">Sign in or create an account</h2>
      <p className="mt-1 text-sm text-slate-600">We&apos;ll email you a 6-digit code. No password needed.</p>
      {!sent ? (
        <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await getApi().sendCode(email); setSent(true); }); }}>
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
          <Button disabled={busy} className="w-full">{busy ? "Sending…" : "Email me a code"}</Button>
        </form>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); void run(() => getApi().verifyCode(email, code.trim())); }}>
          <Field label={`Code sent to ${email}`}>
            <Input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" />
          </Field>
          <Button disabled={busy} className="w-full">{busy ? "Checking…" : "Sign in"}</Button>
          <button type="button" className="text-sm text-brand-600" onClick={() => setSent(false)}>Use a different email</button>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

/** Shows the sign-in card until there is a session. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const user = useUser();
  if (user === undefined) return <p className="text-slate-500">Loading…</p>;
  if (!user) return <SignIn />;
  return <>{children}</>;
}
