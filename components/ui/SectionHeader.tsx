import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
export function SectionHeader({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) { return <View style={styles.row}><Text style={styles.title}>{title}</Text>{action && <Pressable onPress={onPress}><Text style={styles.action}>{action}</Text></Pressable>}</View>; }
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 23 }, action: { color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 13 } });
