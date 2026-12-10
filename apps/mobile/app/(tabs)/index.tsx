import { Text } from 'react-native';
import { CORRIDORS } from '@aircourier/core';
import { Screen, styles } from '../../lib/ui';

export default function TripsScreen() {
  return (
    <Screen title="Upcoming trips">
      <Text style={styles.body}>Open routes: {CORRIDORS.map((c) => `${c.origin} → ${c.destination}`).join(', ')}</Text>
      <Text style={styles.body}>Phase 1: trips ranked for your requests, and listing your own trip.</Text>
    </Screen>
  );
}
