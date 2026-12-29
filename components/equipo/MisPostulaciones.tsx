import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
import { ESTADO_LABEL, Postulacion, retirarPostulacion } from '../../lib/ligas';

export function MisPostulaciones({ items, contactos, onChange }: { items: Postulacion[] | null; contactos: Record<string, string>; onChange: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function retirar(id: string) {
    if (busy) return;
    setBusy(id); setError('');
    try { await retirarPostulacion(id); onChange(); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos retirar la postulación.'); }
    finally { setBusy(''); }
  }
  if (items === null) return <Text style={styles.meta}>Cargando postulaciones…</Text>;
  if (items.length === 0) return <View style={styles.wrap}><Text style={styles.meta}>Todavía no postulas a ninguna liga.</Text><Pressable accessibilityRole="link" onPress={() => router.push('/buscar')}><Text style={styles.link}>Buscar ligas</Text></Pressable></View>;
  return <View style={styles.wrap}>
    {items.map((p) => <View key={p.id} style={styles.row}>
      <View style={styles.grow}>
        <Pressable accessibilityRole="link" onPress={() => p.liga.id && router.push(`/liga/${p.liga.id}`)}><Text style={styles.name}>{p.liga.nombre}</Text></Pressable>
        <Text style={styles.meta}>{ESTADO_LABEL[p.estado]} · {p.cuando}</Text>
        {contactos[p.id] ? <Text selectable style={styles.contact}>Contacto de la liga: {contactos[p.id]}</Text> : null}
      </View>
      {p.estado === 'pendiente' ? <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => retirar(p.id)}><Text style={styles.link}>{busy === p.id ? '…' : 'Retirar'}</Text></Pressable> : null}
    </View>)}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  wrap: { gap: 6, marginTop: 6 }, grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 10 },
  name: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13 }, meta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 },
  contact: { color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 12, marginTop: 3 },
  link: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12 }, error: { color: colors.rojo, fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
