import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
import { Jugador } from '../../types';
import { Button } from '../ui/Button';
import { Pill } from '../ui/Pill';
export function PagoRow({ jugador }: { jugador: Jugador }) { return <View style={styles.row}><View style={styles.info}><Text style={styles.name}>{jugador.nombre}</Text><Text style={styles.position}>{jugador.posicion}</Text></View><Pill label={jugador.pago} variant={jugador.pago === 'pagado' ? 'green' : jugador.pago === 'vencido' ? 'red' : 'yellow'} />{jugador.pago !== 'pagado' && <View style={styles.button}><Button label="Cobrar" size="md" variant="outline" /></View>}</View>; }
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.linea }, info: { flex: 1 }, name: { color: colors.txt, fontFamily: fonts.bodyMedium, fontSize: 13 }, position: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11 }, button: { width: 76 } });
