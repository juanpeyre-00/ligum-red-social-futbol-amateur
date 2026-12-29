import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, radius } from '../../constants/theme';
type Icon = keyof typeof Ionicons.glyphMap;
export function AccionBtn({ icon, label, color = colors.verde, onPress }: { icon: Icon; label: string; color?: string; onPress?: () => void }) { return <Pressable onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed]}><Ionicons name={icon} color={color} size={24} /><Text style={styles.label}>{label}</Text></Pressable>; }
const styles = StyleSheet.create({ button: { width: '48%', minHeight: 88, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea, borderRadius: 0, padding: 14, justifyContent: 'space-between' }, label: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.9 }, pressed: { opacity: 0.8 } });
