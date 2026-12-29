import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '../../constants/theme';
type Variant = 'green' | 'yellow' | 'red' | 'dim';
export function Pill({ label, variant = 'dim' }: { label: string; variant?: Variant }) { return <View style={[styles.base, styles[variant]]}><Text style={[styles.text, styles[`${variant}Text`]]}>{label}</Text></View>; }
const styles = StyleSheet.create({
  base: { alignSelf: 'flex-start', borderRadius: 0, paddingHorizontal: 9, paddingVertical: 5 },
  text: { fontFamily: fonts.bodyBold, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4 },
  green: { backgroundColor: colors.vdim }, yellow: { backgroundColor: '#4A3E17' }, red: { backgroundColor: '#4A2424' }, dim: { backgroundColor: colors.bg3 },
  greenText: { color: colors.verde }, yellowText: { color: colors.premium }, redText: { color: colors.rojo }, dimText: { color: colors.txt2 },
});
