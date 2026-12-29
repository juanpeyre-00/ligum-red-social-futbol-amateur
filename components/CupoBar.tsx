import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '../constants/theme';
export function CupoBar({ ocupado, total }: { ocupado: number; total: number }) { const left = Math.max(total - ocupado, 0); return <View><Text style={styles.label}>{left ? `${left} cupos disponibles` : 'Sin cupos'}</Text><View style={styles.track}><View style={[styles.fill, { width: `${Math.min(ocupado / total, 1) * 100}%` }]} /></View></View>; }
const styles = StyleSheet.create({ label: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11 }, track: { height: 5, backgroundColor: colors.bg3, borderRadius: 0, marginTop: 6 }, fill: { height: '100%', backgroundColor: colors.verde, borderRadius: 0 } });
