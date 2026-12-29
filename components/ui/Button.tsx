import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, fonts, radius } from '../../constants/theme';

type Props = { label: string; onPress?: () => void; variant?: 'primary' | 'outline' | 'ghost'; size?: 'lg' | 'md'; disabled?: boolean; style?: ViewStyle };
export function Button({ label, onPress, variant = 'primary', size = 'lg', disabled, style }: Props) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.base, styles[size], styles[variant], variant === 'primary' && styles.primaryShadow, disabled && styles.disabled, pressed && styles.pressed, style]}><Text style={[styles.label, variant === 'primary' ? styles.darkLabel : styles.lightLabel]}>{label}</Text></Pressable>;
}
const styles = StyleSheet.create({
  base: { width: '100%', borderRadius: 0, alignItems: 'center', justifyContent: 'center' },
  lg: { paddingVertical: 16 }, md: { paddingVertical: 12 }, primary: { backgroundColor: colors.verde },
  outline: { borderWidth: 1.5, borderColor: colors.linea }, ghost: { backgroundColor: 'transparent' },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1.2 },
  darkLabel: { color: '#FFFFFF' }, lightLabel: { color: colors.txt },
  primaryShadow: { shadowColor: colors.black, shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
  disabled: { opacity: 0.45 }, pressed: { opacity: 0.85 },
});
