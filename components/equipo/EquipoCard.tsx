import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, spacing } from '../../constants/theme';
import { Equipo } from '../../types';
import { Avatar } from '../ui/Avatar';
import { Card } from '../ui/Card';
import { Pill } from '../ui/Pill';
export function EquipoCard({ equipo }: { equipo: Equipo }) { return <Card style={styles.card}><Avatar label={equipo.nombre} size={62} /><View style={styles.info}><Text style={styles.name}>{equipo.nombre}</Text><Text style={styles.meta}>{equipo.comuna}</Text><View style={styles.pills}><Pill label={equipo.categoria} variant="dim" /><Pill label={equipo.liga_activa ? 'Liga activa' : 'Buscando liga'} variant={equipo.liga_activa ? 'green' : 'yellow'} /></View></View></Card>; }
const styles = StyleSheet.create({ card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, info: { flex: 1 }, name: { color: colors.txt, fontFamily: fonts.title, fontSize: 26 }, meta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13 }, pills: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm } });
