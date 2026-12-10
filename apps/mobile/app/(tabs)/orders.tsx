import { Text } from 'react-native';
import { Screen, styles } from '../../lib/ui';

export default function OrdersScreen() {
  return (
    <Screen title="Your orders">
      <Text style={styles.body}>Phase 1: live order timeline, chat, pickup photos and the handover code.</Text>
    </Screen>
  );
}
