import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/ui/Avatar';
import { colors, fonts } from '../../constants/theme';
import { InvitacionPublica, POSICIONES, Posicion, unirsePlantel, verInvitacion } from '../../lib/plantel';

/** Página pública: un jugador se suma al plantel de su equipo sin crear cuenta. */
export default function UnirseScreen() {
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const router = useRouter();
  const [inv, setInv] = useState<InvitacionPublica | null | undefined>(undefined);
  const [nombre, setNombre] = useState('');
  const [numero, setNumero] = useState('');
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);

  useEffect(() => { let active = true; verInvitacion(String(codigo ?? '')).then((v) => { if (active) setInv(v); }).catch(() => { if (active) setInv(null); }); return () => { active = false; }; }, [codigo]);

  async function enviar() {
    if (busy) return;
    setBusy(true); setError('');
    try { await unirsePlantel(String(codigo), nombre, posicion, numero); setListo(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos sumarte. Inténtalo nuevamente.'); }
    finally { setBusy(false); }
  }

  const brand = <View style={styles.brand}><View style={styles.brandMark}><Ionicons name="football" color="#FFFFFF" size={18} /></View><Text style={styles.brandName}>Ligum</Text></View>;

  if (inv === undefined) return <SafeAreaView style={styles.safe}><ActivityIndicator color={colors.verde} /></SafeAreaView>;
  if (inv === null) return <SafeAreaView style={styles.safe}><View style={styles.card}>{brand}<Text style={styles.title}>Este enlace ya no sirve</Text><Text style={styles.copy}>Puede que el capitán lo haya cambiado. Pídele el enlace nuevo por el grupo del equipo.</Text></View></SafeAreaView>;

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
    <View style={styles.card}>
      {brand}
      <View style={styles.team}><Avatar label={inv.equipo_nombre} uri={inv.avatar_url ?? undefined} size={52} /><View style={styles.grow}><Text style={styles.kicker}>TE INVITARON A</Text><Text style={styles.teamName}>{inv.equipo_nombre}</Text>{inv.comuna ? <Text style={styles.copy}>{inv.comuna}</Text> : null}</View></View>
      {listo ? <View style={styles.done}>
        <Ionicons name="checkmark-circle" color={colors.verde} size={40} />
        <Text style={styles.title}>¡Ya estás en el plantel!</Text>
        <Text style={styles.copy}>El capitán de {inv.equipo_nombre} ya te ve en la lista. Si quieres seguir a tu equipo y a su liga, puedes crear tu cuenta gratis.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/auth/login')} style={styles.secondary}><Text style={styles.secondaryText}>Conocer Ligum</Text></Pressable>
      </View> : <>
        <Text style={styles.title}>Súmate al plantel</Text>
        <Text style={styles.copy}>No necesitas crear cuenta. Solo guardamos tu nombre, posición y número, y los ve únicamente el capitán de tu equipo.</Text>
        <Text style={styles.label}>Nombre y apellido</Text>
        <TextInput accessibilityLabel="Nombre y apellido" value={nombre} onChangeText={(t) => { setNombre(t); setError(''); }} maxLength={80} placeholder="Ej: Diego Rojas" placeholderTextColor={colors.txt3} style={styles.input} />
        <Text style={styles.label}>Posición</Text>
        <View style={styles.chips}>{POSICIONES.map((p) => <Pressable key={p} accessibilityRole="radio" accessibilityState={{ selected: posicion === p }} onPress={() => setPosicion(posicion === p ? null : p)} style={[styles.chip, posicion === p && styles.chipOn]}><Text style={[styles.chipText, posicion === p && styles.chipTextOn]}>{p}</Text></Pressable>)}</View>
        <Text style={styles.label}>Número de camiseta (opcional)</Text>
        <TextInput accessibilityLabel="Número de camiseta" value={numero} onChangeText={(t) => setNumero(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="10" placeholderTextColor={colors.txt3} style={[styles.input, styles.short]} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={enviar} style={styles.primary}><Text style={styles.primaryText}>{busy ? 'Sumándote…' : 'SUMARME AL PLANTEL'}</Text></Pressable>
      </>}
    </View>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  card: { width: '100%', maxWidth: 420, gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea, padding: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  brandMark: { width: 30, height: 30, backgroundColor: colors.verde, alignItems: 'center', justifyContent: 'center' },
  brandName: { color: colors.txt, fontFamily: fonts.title, fontSize: 18 },
  team: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 12 },
  grow: { flex: 1, minWidth: 0 },
  kicker: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1 },
  teamName: { color: colors.txt, fontFamily: fonts.title, fontSize: 20 },
  title: { color: colors.txt, fontFamily: fonts.title, fontSize: 24, marginTop: 6 },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  label: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12, marginTop: 6 },
  input: { height: 46, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg, color: colors.txt, paddingHorizontal: 12, fontSize: 15 },
  short: { width: 120 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: colors.linea, paddingHorizontal: 12, paddingVertical: 8 }, chipOn: { backgroundColor: colors.verde, borderColor: colors.verde },
  chipText: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 }, chipTextOn: { color: '#FFFFFF' },
  primary: { height: 50, backgroundColor: colors.verde, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  primaryText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 1 },
  secondary: { height: 44, borderWidth: 1, borderColor: colors.verde, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  secondaryText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 13 },
  done: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  error: { color: colors.rojo, fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
