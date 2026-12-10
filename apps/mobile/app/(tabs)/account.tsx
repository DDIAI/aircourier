import { Text } from 'react-native';
import { Screen, styles } from '../../lib/ui';

export default function AccountScreen() {
  return (
    <Screen title="Account">
      <Text style={styles.body}>Phase 1: sign in, identity check (Stripe Identity) and payout setup (Stripe Connect).</Text>
    </Screen>
  );
}
