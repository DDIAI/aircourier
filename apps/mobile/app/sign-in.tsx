import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../lib/api';
import { useAction } from '../lib/hooks';
import { Btn, ErrorText, Field, Muted, Screen, s } from '../lib/ui';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Screen>
        <Text style={[s.title, { marginTop: 40 }]}>AirCourier</Text>
        <Muted>Your spare luggage allowance, put to work. Sign in with a 6-digit code sent to your email.</Muted>
        {!sent ? (
          <>
            <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Btn title="Email me a code" busy={busy} onPress={() => void run(async () => { await api.sendCode(email.trim()); setSent(true); })} />
          </>
        ) : (
          <>
            <Field label={`Code sent to ${email}`} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
            <Btn title="Sign in" busy={busy} onPress={() => void run(async () => { await api.verifyCode(email.trim(), code.trim()); router.replace('/'); })} />
            <Btn title="Use a different email" variant="secondary" onPress={() => setSent(false)} />
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </Screen>
    </SafeAreaView>
  );
}
