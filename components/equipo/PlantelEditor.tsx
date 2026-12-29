import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
import { addJugador, Jugador, POSICIONES, Posicion, removeJugador, validarJugador } from '../../lib/plantel';
import { Avatar } from '../ui/Avatar';
import { InvitarJugadores } from './InvitarJugadores';

/** Plantel privado del equipo: nombre, posición y número. Nada de RUT, fechas de nacimiento ni contactos. */
export function PlantelEditor({ jugadores, onChange, equipo = 'tu equipo' }: { jugadores: Jugador[] | null; onChange: () => void; equipo?: string }) {
  const [open, setOpen] = useState(false);
  const [nombre, setNombre] = useState('');
  const [numero, setNumero] = useState('');
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    const problem = validarJugador(nombre, numero);
    if (problem) { setError(problem); return; }
    if (busy) return;
    setBusy(true); setError('');
    try { await addJugador(nombre, posicion, numero); setNombre(''); setNumero(''); setPosicion(null); onChange(); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos agregar al integrante.'); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (busy) return;
    setBusy(true); setError('');
    try { await removeJugador(id); onChange(); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos quitar al integrante.'); }
    finally { setBusy(false); }
  }

  return <View style={styles.wrap}>
    <InvitarJugadores equipo={equipo} />
    {jugadores === null ? <Text style={styles.meta}>Cargando plantel…</Text> : jugadores.length === 0 ? <Text style={styles.meta}>Aún no hay integrantes. Invítalos con el enlace o agrégalos tú. Solo se guarda nombre, posición y número; el plantel lo ve únicamente tu cuenta.</Text> : <View style={styles.list}>{jugadores.map((j) => <View key={j.id} style={styles.row}>
      <Avatar label={j.nombre} size={36} />
      <View style={styles.grow}><Text numberOfLines={1} style={styles.name}>{j.numero !== null ? `${j.numero} · ` : ''}{j.nombre}</Text><Text style={styles.meta}>{j.posicion || 'Sin posición'}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Quitar a ${j.nombre}`} disabled={busy} onPress={() => remove(j.id)} style={styles.iconBtn}><Ionicons name="trash-outline" color={colors.txt3} size={17} /></Pressable>
    </View>)}</View>}
    {open ? <View style={styles.form}>
      <TextInput accessibilityLabel="Nombre del integrante" value={nombre} onChangeText={setNombre} maxLength={80} placeholder="Nombre y apellido" placeholderTextColor={colors.txt3} style={styles.input} />
      <TextInput accessibilityLabel="Número de camiseta" value={numero} onChangeText={(t) => setNumero(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="N.º (opcional)" placeholderTextColor={colors.txt3} style={[styles.input, styles.short]} />
      <View style={styles.chips}>{POSICIONES.map((p) => <Pressable key={p} accessibilityRole="radio" accessibilityState={{ selected: posicion === p }} onPress={() => setPosicion(posicion === p ? null : p)} style={[styles.chip, posicion === p && styles.chipOn]}><Text style={[styles.chipText, posicion === p && styles.chipTextOn]}>{p}</Text></Pressable>)}</View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={save} style={styles.primary}><Text style={styles.primaryText}>{busy ? 'Guardando…' : 'Agregar'}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => { setOpen(false); setError(''); }}><Text style={styles.link}>Cerrar</Text></Pressable>
      </View>
    </View> : <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.add}><Ionicons name="person-add-outline" color={colors.verde} size={17} /><Text style={styles.link}>Agregar a mano</Text></Pressable>}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 6 }, list: { gap: 6 }, grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 8 },
  name: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13 }, meta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 17 },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 8, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 12 },
  input: { height: 42, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg, color: colors.txt, paddingHorizontal: 10, fontSize: 14 }, short: { width: 140 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, chip: { borderWidth: 1, borderColor: colors.linea, paddingHorizontal: 10, paddingVertical: 6 }, chipOn: { backgroundColor: colors.verde, borderColor: colors.verde },
  chipText: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 11 }, chipTextOn: { color: '#FFFFFF' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  primary: { height: 38, paddingHorizontal: 16, backgroundColor: colors.verde, justifyContent: 'center' }, primaryText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 12 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }, link: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12 },
  error: { color: colors.rojo, fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
