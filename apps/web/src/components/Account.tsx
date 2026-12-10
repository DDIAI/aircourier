"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PrivateProfile, Profile } from "@aircourier/client";
import { getApi } from "@/lib/api";
import { useAction, useLoad } from "@/lib/hooks";
import { Badge, Button, Card, ErrorText, Field, Input, Select, Stars, Textarea } from "./ui";

const PAYOUT_COUNTRIES = [
  ["US", "United States"], ["GB", "United Kingdom"], ["CA", "Canada"], ["IE", "Ireland"], ["FR", "France"],
  ["DE", "Germany"], ["NL", "Netherlands"], ["ES", "Spain"], ["IT", "Italy"], ["CH", "Switzerland"],
] as const;

export function Account() {
  const { data, error, reload } = useLoad(() => getApi().myProfile());
  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data) return <p className="text-slate-500">Loading…</p>;
  return <AccountView key={data.profile.id} profile={data.profile} priv={data.private} reload={reload} />;
}

function AccountView({ profile: p, priv, reload }: { profile: Profile; priv: PrivateProfile; reload: () => void }) {
  const router = useRouter();
  const save = useAction();
  const verify = useAction();
  const payouts = useAction();
  const [alias, setAlias] = useState(p.display_alias);
  const [bio, setBio] = useState(p.bio ?? "");
  const [fullName, setFullName] = useState(priv.full_name ?? "");
  const [phone, setPhone] = useState(priv.phone ?? "");
  const [country, setCountry] = useState("US");
  const idTone = p.identity_status === "verified" ? "green" : p.identity_status === "failed" ? "red" : p.identity_status === "pending" ? "amber" : "slate";

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <h2 className="font-semibold text-brand-900">Profile</h2>
        <p className="mt-1"><Stars sum={p.rating_sum} count={p.rating_count} /> · {p.completed_deliveries} deliveries</p>
        <form className="mt-4 space-y-4" onSubmit={(e) => {
          e.preventDefault();
          void save.run(async () => {
            await getApi().updateProfile({ display_alias: alias, bio: bio || null });
            await getApi().updatePrivate({ full_name: fullName || null, phone: phone || null });
            reload();
          });
        }}>
          <Field label="Public name" hint="Shown to other members. Don't use your full name."><Input value={alias} onChange={(e) => setAlias(e.target.value)} minLength={3} maxLength={30} required /></Field>
          <Field label="About you"><Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} /></Field>
          <Field label="Full legal name" hint="Private. Only you and AirCourier staff can see it."><Input value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
          <Field label="Phone" hint="Private. Used for handover reminders."><Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Button disabled={save.busy}>{save.busy ? "Saving…" : "Save"}</Button>
          <ErrorText>{save.error}</ErrorText>
        </form>
      </Card>

      <div className="space-y-6">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-brand-900">Identity check</h2>
            <Badge tone={idTone}>{p.identity_status}</Badge>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Everyone verifies with a photo ID and a selfie before sending or carrying anything. The check is run by
            Stripe; AirCourier never stores your ID images.
          </p>
          {p.identity_status !== "verified" && (
            <Button className="mt-4" disabled={verify.busy} onClick={() => void verify.run(async () => {
              window.location.href = (await getApi().startIdentityCheck()).url;
            })}>{p.identity_status === "pending" ? "Continue verification" : "Verify my identity"}</Button>
          )}
          <ErrorText>{verify.error}</ErrorText>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-brand-900">Get paid as a traveller</h2>
            <Badge tone={p.payouts_enabled ? "green" : "slate"}>{p.payouts_enabled ? "ready" : "not set up"}</Badge>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Payouts go to your bank through Stripe once each delivery is confirmed. Verify your identity first.
          </p>
          {!p.payouts_enabled && (
            <div className="mt-4 flex gap-3">
              {!p.stripe_account_id && (
                <Select value={country} onChange={(e) => setCountry(e.target.value)} className="max-w-48">
                  {PAYOUT_COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </Select>
              )}
              <Button disabled={payouts.busy || p.identity_status !== "verified"} onClick={() => void payouts.run(async () => {
                window.location.href = (await getApi().startPayoutSetup(country)).url;
              })}>{p.stripe_account_id ? "Continue setup" : "Set up payouts"}</Button>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">Living somewhere not listed? We&apos;re adding more countries; contact support.</p>
          <ErrorText>{payouts.error}</ErrorText>
        </Card>

        <Button variant="secondary" onClick={() => void getApi().signOut().then(() => router.push("/"))}>Sign out</Button>
      </div>
    </div>
  );
}
