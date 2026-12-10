import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { CORRIDORS, PROHIBITED_ITEMS, toCents } from '@aircourier/core';
import { api } from '../lib/api';
import { airport } from '../lib/format';
import { useAction } from '../lib/hooks';
import { Btn, Chips, ErrorText, Field, Muted, Screen, s } from '../lib/ui';

export default function NewTrip() {
  const [corridor, setCorridor] = useState(0);
  const [departsOn, setDepartsOn] = useState('');
  const [arrivesOn, setArrivesOn] = useState('');
  const [capacity, setCapacity] = useState('10');
  const [fee, setFee] = useState('40');
  const [address, setAddress] = useState('');
  const [agreed, setAgreed] = useState(false);
  const { busy, error, run } = useAction();
  const c = CORRIDORS[corridor]!;

  return (
    <Screen>
      <Text style={s.label}>Route</Text>
      <Chips options={CORRIDORS.map((x, i) => ({ value: i, label: `${airport(x.origin)} → ${airport(x.destination)}` }))} value={corridor} onChange={setCorridor} />
      <Field label="Departure date" placeholder="YYYY-MM-DD" value={departsOn} onChangeText={setDepartsOn} />
      <Field label="Arrival date (if different)" placeholder="YYYY-MM-DD" value={arrivesOn} onChangeText={setArrivesOn} />
      <Field label="Spare luggage (kg)" hint="A checked bag often has 10 to 15 kg to spare." keyboardType="decimal-pad" value={capacity} onChangeText={setCapacity} />
      <Field label="Your fee per item (USD)" hint="Most travellers charge $30 to $80." keyboardType="number-pad" value={fee} onChangeText={setFee} />
      <Field label="Where buyers should ship items" hint="Only shown to a buyer after they have paid." multiline value={address} onChangeText={setAddress} />
      <View style={s.note}>
        <Text style={s.label}>Before you accept anything</Text>
        <Muted>You will inspect every item and can refuse it. You will declare carried items at customs as goods carried for someone else. Never carry: {PROHIBITED_ITEMS.join('; ').toLowerCase()}.</Muted>
        <Btn title={agreed ? '✓ I agree to these rules' : 'I agree to these rules'} variant="secondary" onPress={() => setAgreed(!agreed)} />
      </View>
      <Btn title="Post trip" busy={busy} disabled={!agreed} onPress={() => void run(async () => {
        await api.createTrip({
          origin: c.origin, destination: c.destination, departsOn: departsOn.trim(), arrivesOn: (arrivesOn || departsOn).trim(),
          capacityKg: Number(capacity), travellerFeeCents: toCents(Number(fee)), address,
        });
        router.back();
      })} />
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}
