import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { api } from '../../lib/api';
import { stars } from '../../lib/format';
import { useAction, useLoad } from '../../lib/hooks';
import { Btn, Card, Chips, ErrorText, Muted, Row, Screen, Strong } from '../../lib/ui';

const COUNTRIES = [
  { value: 'US', label: 'US' }, { value: 'GB', label: 'UK' }, { value: 'CA', label: 'Canada' },
  { value: 'IE', label: 'Ireland' }, { value: 'FR', label: 'France' }, { value: 'DE', label: 'Germany' },
] as const;

export default function AccountScreen() {
  const me = useLoad(() => api.myProfile());
  useFocusEffect(useCallback(() => me.reload(), [me.reload])); // eslint-disable-line react-hooks/exhaustive-deps
  const verify = useAction();
  const payouts = useAction();
  const [country, setCountry] = useState<string>('US');
  const p = me.data?.profile;

  return (
    <Screen title="Account" onRefresh={me.reload}>
      <ErrorText>{me.error}</ErrorText>
      {p && (
        <>
          <Card>
            <Strong>{p.display_alias}</Strong>
            <Muted>{stars(p.rating_sum, p.rating_count)} · {p.completed_deliveries} deliveries</Muted>
          </Card>
          <Card>
            <Row><Strong>Identity check</Strong><Muted>{p.identity_status}</Muted></Row>
            <Muted>Photo ID and a selfie, checked by Stripe. AirCourier never stores your ID images.</Muted>
            {p.identity_status !== 'verified' && (
              <Btn title="Verify my identity" busy={verify.busy} onPress={() => void verify.run(async () => {
                await WebBrowser.openBrowserAsync((await api.startIdentityCheck()).url);
                me.reload();
              })} />
            )}
            <ErrorText>{verify.error}</ErrorText>
          </Card>
          <Card>
            <Row><Strong>Get paid as a traveller</Strong><Muted>{p.payouts_enabled ? 'ready' : 'not set up'}</Muted></Row>
            <Muted>Payouts go to your bank through Stripe once each delivery is confirmed.</Muted>
            {!p.payouts_enabled && (
              <>
                {!p.stripe_account_id && <Chips options={COUNTRIES} value={country} onChange={setCountry} />}
                <Btn title={p.stripe_account_id ? 'Continue setup' : 'Set up payouts'} busy={payouts.busy} disabled={p.identity_status !== 'verified'}
                  onPress={() => void payouts.run(async () => {
                    await WebBrowser.openBrowserAsync((await api.startPayoutSetup(country)).url);
                    me.reload();
                  })} />
              </>
            )}
            <ErrorText>{payouts.error}</ErrorText>
          </Card>
        </>
      )}
      <Btn title="Sign out" variant="secondary" onPress={() => void api.signOut().then(() => router.replace('/sign-in'))} />
    </Screen>
  );
}
