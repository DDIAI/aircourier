import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

export const colors = { brand: '#1f57c9', ink: '#0f172a', muted: '#475569', line: '#e2e8f0' };

export function Screen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.title}>{title}</Text>
      {children}
    </ScrollView>
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, color: colors.muted, lineHeight: 22 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 12, fontSize: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
