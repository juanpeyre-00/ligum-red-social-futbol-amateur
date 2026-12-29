import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
import { compartirPorWhatsApp, copiarOCompartir, enlacePublico } from '../../lib/compartir';
import { obtenerInvitacion } from '../../lib/plantel';

/** El capitán comparte un enlace y cada jugador se suma solo, sin crear cuenta. */
export function InvitarJugadores({ equipo }: { equipo: string }) {
  const [codigo, setCodigo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const url = codigo ? enlacePublico(`/unirse/${codigo}`) : '';
  const mensaje = `Súmate al plantel de ${equipo} en Ligum: abre este enlace y escribe tu nombre, posición y número. No necesitas crear cuenta. ${url}`;

  async function cargar(nuevo = false) {
    if (busy) return null;
    setBusy(true); setError(''); setAviso('');
    try { const c = await obtenerInvitacion(nuevo); setCodigo(c); if (nuevo) setAviso('Listo: el enlace anterior ya no sirve.'); return c; }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos crear el enlace.'); return null; }
    finally { setBusy(false); }
  }
  async function whatsapp() {
    const c = codigo ?? await cargar();
    if (!c) return;
    const link = enlacePublico(`/unirse/${c}`);
    await compartirPorWhatsApp(`Súmate al plantel de ${equipo} en Ligum: abre este enlace y escribe tu nombre, posición y número. No necesitas crear cuenta. ${link}`);
  }
  async function copiar() {
    try { const copied = await copiarOCompartir(mensaje); if (copied) setAviso('Enlace copiado. Pégalo en el grupo del equipo.'); }
    catch { setError('No pudimos copiar el enlace.'); }
  }

  return <View style={styles.card}>
    <View style={styles.head}><Ionicons name="link-outline" color={colors.verde} size={18} /><Text style={styles.title}>Invita a tus jugadores con un enlace</Text></View>
    <Text style={styles.copy}>Solo tú necesitas cuenta. Cada jugador abre el enlace, escribe su nombre, posición y número, y aparece en tu plantel. Puedes quitar a cualquiera cuando quieras.</Text>
    {codigo ? <Text selectable numberOfLines={1} style={styles.url}>{url}</Text> : null}
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={whatsapp} style={styles.primary}><Ionicons name="logo-whatsapp" color="#FFFFFF" size={16} /><Text style={styles.primaryText}>Compartir por WhatsApp</Text></Pressable>
      {codigo ? <Pressable accessibilityRole="button" disabled={busy} onPress={copiar}><Text style={styles.link}>Copiar enlace</Text></Pressable> : <Pressable accessibilityRole="button" disabled={busy} onPress={() => cargar()}><Text style={styles.link}>{busy ? 'Creando…' : 'Ver enlace'}</Text></Pressable>}
      {codigo ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => cargar(true)}><Text style={styles.linkMuted}>Cambiar enlace</Text></Pressable> : null}
    </View>
    {aviso ? <Text style={styles.ok}>{aviso}</Text> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { gap: 8, borderWidth: 1, borderColor: colors.verde, backgroundColor: colors.vdim, padding: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13 },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 17 },
  url: { color: colors.txt, fontFamily: fonts.body, fontSize: 12, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.linea, paddingHorizontal: 8, paddingVertical: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  primary: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, backgroundColor: colors.verde },
  primaryText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 12 },
  link: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12 },
  linkMuted: { color: colors.txt3, fontFamily: fonts.bodySemiBold, fontSize: 12 },
  ok: { color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 12 },
  error: { color: colors.rojo, fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
