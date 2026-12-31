import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Pill } from '../../components/ui/Pill';
import { getAdmissionPolicy, getProfileAccreditation } from '../../constants/admission';
import { colors, fonts, radius, spacing } from '../../constants/theme';
import { mockLigas } from '../../lib/mockData';
import { LigaPublica, loadLiga, MENSAJE_MAX, MENSAJE_MIN, postular } from '../../lib/ligas';
import { isUuid } from '../../lib/social';
import { useAuthStore } from '../../store/useAuthStore';

function DemoReserva() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const perfil = useAuthStore((state) => state.perfil);
  const teamName = String(perfil?.respuestas['Nombre del equipo'] || perfil?.nombre || 'Mi equipo');
  const liga = mockLigas.find((item) => item.id === id) ?? mockLigas[0];
  const policy = getAdmissionPolicy(liga.acreditacion_minima);
  const accreditation = getProfileAccreditation(perfil?.respuestas);
  const eligible = accreditation >= liga.acreditacion_minima;

  function submit() {
    if (!eligible) return;
    Alert.alert('Demo', 'En la demo las postulaciones no se envían. Crea una cuenta de equipo para postular de verdad.');
  }

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={22} /></Pressable>
      <Text style={styles.headerTitle}>Postular a la liga</Text>
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.step}>POSTULACIÓN DE EQUIPO</Text>
      <Text style={styles.title}>Revisa antes de enviar</Text>
      <Card>
        <Text style={styles.name}>{liga.nombre}</Text>
        <Text style={styles.meta}>{liga.comuna} · {liga.formato}</Text>
        <View style={styles.line} />
        <View style={styles.row}><Text style={styles.label}>Equipo</Text><Text style={styles.value}>{teamName}</Text></View>
        <View style={styles.row}><Text style={styles.label}>Inscripción</Text><Text style={styles.value}>${liga.inscripcion.toLocaleString('es-CL')}</Text></View>
        <View style={styles.row}><Text style={styles.label}>Mensualidad</Text><Text style={styles.value}>${liga.mensualidad.toLocaleString('es-CL')}</Text></View>
      </Card>

      <Card style={{ ...styles.requirement, ...(eligible ? styles.requirementReady : styles.requirementBlocked) }}>
        <View style={styles.requirementTop}>
          <View style={[styles.shield, eligible && styles.shieldReady]}><Ionicons name={eligible ? 'shield-checkmark' : 'shield-outline'} color={eligible ? '#FFFFFF' : '#9A6500'} size={22} /></View>
          <View style={styles.grow}><Text style={styles.requirementEyebrow}>REQUISITO DE LA LIGA</Text><Text style={styles.requirementTitle}>{policy.label}</Text></View>
          <Pill label={`${liga.acreditacion_minima}% mínimo`} variant={eligible ? 'green' : 'yellow'} />
        </View>
        <View style={styles.progressLabels}><Text style={styles.progressLabel}>Acreditación de tu equipo</Text><Text style={[styles.progressValue, !eligible && styles.progressValueBlocked]}>{accreditation}%</Text></View>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${accreditation}%` }]} /></View>
        <Text style={styles.requirementText}>{eligible ? 'Cumples el requisito y puedes enviar la postulación. La liga igualmente revisará y aprobará tu ingreso.' : `Esta competencia pide ${liga.acreditacion_minima}%. Completa la acreditación de tu equipo antes de postular.`}</Text>
        {!eligible ? <Button label="Completar acreditación" variant="outline" size="md" onPress={() => router.push('/seguridad/verificacion')} /> : null}
      </Card>

      <View style={styles.notice}><Ionicons name="information-circle" color={colors.azul} size={20} /><Text style={styles.noticeText}>Demo: esta postulación es de ejemplo y no se envía. Ligum no cobra por postular; los pagos de la liga se acuerdan con el organizador.</Text></View>
      <Button label={eligible ? 'Enviar postulación' : `Necesitas ${liga.acreditacion_minima}% de acreditación`} disabled={!eligible} onPress={submit} />
    </ScrollView>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.linea },
  back: { width: 40, height: 40, borderRadius: 0, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 22 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  step: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1 },
  title: { color: colors.txt, fontFamily: fonts.title, fontSize: 32, marginBottom: spacing.md },
  name: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 22 },
  meta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11 },
  line: { height: 1, backgroundColor: colors.linea, marginVertical: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  label: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 },
  value: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 },
  requirement: { marginTop: spacing.md },
  requirementReady: { borderColor: '#B9DBC7', backgroundColor: '#F3FAF6' },
  requirementBlocked: { borderColor: '#E7C77E', backgroundColor: '#FFF8E8' },
  requirementTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shield: { width: 43, height: 43, borderRadius: 0, backgroundColor: '#FFE5A5', alignItems: 'center', justifyContent: 'center' },
  shieldReady: { backgroundColor: colors.verde },
  grow: { flex: 1 },
  requirementEyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: .8 },
  requirementTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13, marginTop: 2 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  progressLabel: { color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 10 },
  progressValue: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10 },
  progressValueBlocked: { color: '#9A6500' },
  progressTrack: { height: 7, borderRadius: 0, backgroundColor: colors.bg3, overflow: 'hidden', marginTop: 6 },
  progressFill: { height: '100%', borderRadius: 0, backgroundColor: colors.verde },
  requirementText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, lineHeight: 16, marginVertical: 12 },
  section: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 21, marginTop: spacing.lg, marginBottom: 10 },
  method: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 10 },
  radio: { width: 20, height: 20, borderRadius: 0, borderWidth: 2, borderColor: colors.verde, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 0, backgroundColor: colors.verde },
  methodName: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 13 },
  notice: { flexDirection: 'row', gap: 10, backgroundColor: '#142D3A', borderRadius: 0, padding: 14, marginVertical: spacing.lg },
  noticeText: { flex: 1, color: colors.azul, fontFamily: fonts.body, fontSize: 11, lineHeight: 17 },
});

export default function ReservaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAuthenticated, perfil } = useAuthStore();
  const demo = !isAuthenticated || perfil?.respuestas.demo === 'true' || !isUuid(id);
  return demo ? <DemoReserva /> : <RealPostulacion id={id} />;
}

function RealPostulacion({ id }: { id: string }) {
  const router = useRouter();
  const { perfil, rol } = useAuthStore();
  const teamName = String(perfil?.respuestas['Nombre del equipo'] || perfil?.nombre || 'Mi equipo');
  const [liga, setLiga] = useState<LigaPublica | null | undefined>(undefined);
  const [mensaje, setMensaje] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const pending = useRef(false);
  useEffect(() => { loadLiga(id).then(setLiga).catch(() => setLiga(null)); }, [id]);
  const ready = rol === 'club' && consent && mensaje.trim().length >= MENSAJE_MIN && !busy && !sent;

  async function submit() {
    if (!ready || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { await postular(id, mensaje); setSent(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos enviar la postulación.'); }
    finally { pending.current = false; setBusy(false); }
  }

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={() => router.canGoBack() ? router.back() : router.replace(`/liga/${id}`)} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={22} /></Pressable>
      <Text style={styles.headerTitle}>Postular a la liga</Text>
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.page}>
        {liga === undefined ? <Text style={styles.meta}>Cargando…</Text> : !liga ? <Text style={styles.meta}>Esta liga no está disponible.</Text> : rol !== 'club' ? <Text style={styles.meta}>Solo las cuentas de equipo pueden postular a una liga.</Text> : sent ? <Card style={styles.sentCard}>
          <Ionicons name="checkmark-circle" color={colors.verde} size={34} />
          <Text style={styles.name}>Postulación enviada</Text>
          <Text style={styles.copy}>{liga.nombre} verá tu mensaje en su panel. Si acepta, cada uno verá el correo del otro para coordinar. Puedes revisar el estado en Mi equipo.</Text>
          <Button label="Ir a Mi equipo" size="md" onPress={() => router.replace('/equipo')} />
        </Card> : <>
          <Text style={styles.step}>POSTULACIÓN DE EQUIPO</Text>
          <Text style={styles.title}>Preséntate a la liga</Text>
          <Card>
            <Text style={styles.name}>{liga.nombre}</Text>
            <Text style={styles.meta}>{liga.comuna || 'Comuna no indicada'}</Text>
            <View style={styles.line} />
            <View style={styles.row}><Text style={styles.label}>Equipo</Text><Text style={styles.value}>{teamName}</Text></View>
          </Card>
          <Text style={styles.section}>Mensaje para el organizador</Text>
          <TextInput accessibilityLabel="Mensaje para el organizador" value={mensaje} onChangeText={setMensaje} maxLength={MENSAJE_MAX} multiline
            placeholder="Ej.: Somos un equipo senior de Macul, jugamos hace 3 años y buscamos liga los martes." placeholderTextColor={colors.txt3} style={styles.input} />
          <Text style={styles.counter}>{mensaje.trim().length}/{MENSAJE_MAX} · mínimo {MENSAJE_MIN}. No incluyas RUT, datos bancarios ni datos de menores.</Text>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent(!consent)} style={styles.consent}>
            <View style={[styles.box, consent && styles.boxOn]}>{consent ? <Ionicons name="checkmark" color="#FFFFFF" size={14} /> : null}</View>
            <Text style={styles.consentText}>Si la liga acepta, autorizo que vea el correo de mi cuenta para coordinar.</Text>
          </Pressable>
          <View style={styles.notice}><Ionicons name="information-circle" color={colors.azul} size={20} /><Text style={styles.noticeText}>Postular es gratis y no garantiza el cupo. Ligum no cobra la inscripción: cualquier pago se acuerda directamente con la liga. Desconfía de cobros por adelantado.</Text></View>
          {error ? <Text accessibilityRole="alert" style={[styles.copy, { color: colors.rojo }]}>{error}</Text> : null}
          <Button label={busy ? 'Enviando…' : 'Enviar postulación'} disabled={!ready} onPress={submit} />
        </>}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const realStyles = StyleSheet.create({
  page: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  sentCard: { alignItems: 'center', gap: 10, padding: 22 },
  input: { minHeight: 110, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.card, color: colors.txt, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  counter: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, marginTop: 6 },
  consent: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  box: { width: 22, height: 22, borderWidth: 2, borderColor: colors.verde, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.verde },
  consentText: { flex: 1, color: colors.txt, fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
});
const styles = { ...baseStyles, ...realStyles };
