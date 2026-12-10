import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { formatUsd, quoteOrder, toCents } from '@aircourier/core';
import { Screen, styles } from '../../lib/ui';

export default function SendScreen() {
  const [value, setValue] = useState('300');
  const [fee, setFee] = useState('40');
  const q = quoteOrder(toCents(Math.min(Number(value) || 0, 1500)), toCents(Math.max(Number(fee) || 0, 5)));
  return (
    <Screen title="Send an item">
      <Text style={styles.body}>Item value (USD)</Text>
      <TextInput style={styles.input} keyboardType="decimal-pad" value={value} onChangeText={setValue} />
      <Text style={styles.body}>Traveller fee (USD)</Text>
      <TextInput style={styles.input} keyboardType="decimal-pad" value={fee} onChangeText={setFee} />
      <View style={styles.row}><Text>Service fee</Text><Text>{formatUsd(q.platformFee)}</Text></View>
      <View style={styles.row}><Text style={{ fontWeight: '700' }}>You pay</Text><Text style={{ fontWeight: '700' }}>{formatUsd(q.buyerTotal)}</Text></View>
      <Text style={styles.body}>Any duty due at the border is paid by you; the traveller declares the item.</Text>
    </Screen>
  );
}
