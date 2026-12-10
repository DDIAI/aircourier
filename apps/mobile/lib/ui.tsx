import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export const colors = { brand: '#1f57c9', brandSoft: '#eef6ff', ink: '#0f172a', muted: '#475569', line: '#e2e8f0', danger: '#b91c1c', warn: '#fef3c7' };

export function Screen({ title, children, onRefresh }: { title?: string; children?: ReactNode; onRefresh?: () => void }) {
  return (
    <ScrollView
      contentContainerStyle={s.screen}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} /> : undefined}
    >
      {title && <Text style={s.title}>{title}</Text>}
      {children}
    </ScrollView>
  );
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  return onPress ? <Pressable onPress={onPress} style={s.card}>{children}</Pressable> : <View style={s.card}>{children}</View>;
}

export function Btn({ title, onPress, busy, disabled, variant = 'primary' }: { title: string; onPress: () => void; busy?: boolean; disabled?: boolean; variant?: 'primary' | 'secondary' | 'danger' }) {
  const off = busy || disabled;
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button"
      style={[s.btn, variant === 'primary' ? s.btnPrimary : s.btnSecondary, variant === 'danger' && { borderColor: colors.danger }, off && { opacity: 0.5 }]}>
      {busy ? <ActivityIndicator color={variant === 'primary' ? '#fff' : colors.brand} /> :
        <Text style={[s.btnText, variant === 'primary' ? { color: '#fff' } : { color: variant === 'danger' ? colors.danger : colors.ink }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, hint, ...p }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput {...p} style={[s.input, p.multiline && { minHeight: 80, textAlignVertical: 'top' }]} placeholderTextColor="#94a3b8" />
      {hint && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

export const ErrorText = ({ children }: { children?: string }) => (children ? <Text style={{ color: colors.danger }}>{children}</Text> : null);
export const Muted = ({ children }: { children: ReactNode }) => <Text style={s.muted}>{children}</Text>;
export const Strong = ({ children }: { children: ReactNode }) => <Text style={s.strong}>{children}</Text>;
export const Row = ({ children }: { children: ReactNode }) => <View style={s.row}>{children}</View>;

export function Chips<T extends string | number>({ options, value, onChange }: { options: ReadonlyArray<{ value: T; label: string }>; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable key={String(o.value)} onPress={() => onChange(o.value)} style={[s.chip, o.value === value && s.chipOn]}>
          <Text style={{ color: o.value === value ? '#fff' : colors.ink }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { padding: 20, gap: 14, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: '700', color: colors.ink },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 16, gap: 6, backgroundColor: '#fff' },
  btn: { borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  btnPrimary: { backgroundColor: colors.brand },
  btnSecondary: { borderWidth: 1, borderColor: colors.line },
  btnText: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 12, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 16, color: colors.ink },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  strong: { fontSize: 16, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  note: { backgroundColor: colors.warn, borderRadius: 10, padding: 12, gap: 4 },
});
