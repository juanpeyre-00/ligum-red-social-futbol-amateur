import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
export function Avatar({ label, size = 48, uri }: { label: string; size?: number; uri?: string | null }) {
  const initials = label.split(' ').slice(0, 2).map((word) => word[0]).join('');
  if (uri) return <Image accessibilityLabel={label} source={{ uri }} style={[styles.avatar, { width: size, height: size }]} />;
  return <View style={[styles.avatar, { width: size, height: size }]}><Text numberOfLines={1} style={[styles.text, { fontSize: Math.round(size * 0.36), lineHeight: Math.round(size * 0.44) }]}>{initials.toUpperCase()}</Text></View>;
}
const styles = StyleSheet.create({ avatar: { borderRadius: 0, backgroundColor: colors.vdim, borderWidth: 1, borderColor: colors.verde, alignItems: 'center', justifyContent: 'center' }, text: { color: colors.verde, fontFamily: fonts.title, letterSpacing: -0.5 } });
