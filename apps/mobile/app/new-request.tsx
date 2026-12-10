import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { CORRIDORS, ITEM_CATEGORIES, LIMITS, PROHIBITED_ITEMS, formatUsd, quoteOrder, toCents } from '@aircourier/core';
import { api } from '../lib/api';
import { airport } from '../lib/format';
import { useAction } from '../lib/hooks';
import { Btn, Chips, ErrorText, Field, Muted, Row, Screen, s } from '../lib/ui';

type Category = (typeof ITEM_CATEGORIES)[number];

export default function NewRequest() {
  const [corridor, setCorridor] = useState(0);
  const [itemName, setItemName] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [category, setCategory] = useState<Category>(ITEM_CATEGORIES[0]);
  const [value, setValue] = useState('');
  const [weight, setWeight] = useState('');
  const [neededBy, setNeededBy] = useState('');
  const [agreed, setAgreed] = useState(false);
  const { busy, error, run } = useAction();
  const cents = toCents(Number(value) || 0);
  const q = cents > 0 ? quoteOrder(Math.min(cents, LIMITS.maxItemValue), 4000) : null;

  return (
    <Screen>
      <Text style={s.label}>Route</Text>
      <Chips options={CORRIDORS.map((x, i) => ({ value: i, label: `${airport(x.origin)} → ${airport(x.destination)}` }))} value={corridor} onChange={setCorridor} />
      <Field label="What is it?" value={itemName} onChangeText={setItemName} placeholder="Noise-cancelling headphones" />
      <Field label="Product link (optional)" value={productUrl} onChangeText={setProductUrl} autoCapitalize="none" keyboardType="url" placeholder="https://" />
      <Text style={s.label}>Category</Text>
      <Chips options={ITEM_CATEGORIES.map((c) => ({ value: c, label: c }))} value={category} onChange={setCategory} />
      <Field label="Value (USD)" hint="Up to $1,500" keyboardType="decimal-pad" value={value} onChangeText={setValue} />
      <Field label="Weight (kg)" keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
      <Field label="Needed by (optional)" placeholder="YYYY-MM-DD" value={neededBy} onChangeText={setNeededBy} />
      {q && (
        <View style={{ gap: 4 }}>
          <Row><Muted>Typical traveller fee</Muted><Muted>{formatUsd(q.travellerFee)}</Muted></Row>
          <Row><Muted>Service fee</Muted><Muted>{formatUsd(q.platformFee)}</Muted></Row>
        </View>
      )}
      <View style={s.note}>
        <Text style={s.label}>This can't be carried</Text>
        <Muted>{PROHIBITED_ITEMS.join('; ')}.</Muted>
        <Muted>The traveller will inspect your item and declare it at customs. Any duty due is yours to pay.</Muted>
        <Btn title={agreed ? '✓ I understand' : 'I understand'} variant="secondary" onPress={() => setAgreed(!agreed)} />
      </View>
      <Btn title="Post request" busy={busy} disabled={!agreed} onPress={() => void run(async () => {
        const c = CORRIDORS[corridor]!;
        await api.createRequest({
          origin: c.origin, destination: c.destination, itemName: itemName.trim(), productUrl: productUrl.trim() || undefined,
          category, itemValueCents: cents, weightKg: Number(weight), neededBy: neededBy.trim() || null, acceptsProhibitedItemsRules: true,
        });
        router.back();
      })} />
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}
