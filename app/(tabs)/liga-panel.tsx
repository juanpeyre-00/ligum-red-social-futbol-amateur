import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Entry, loadEntries } from '../../lib/campeonatos';
import { contactoPostulacion, ESTADO_LABEL, loadPostulaciones, Postulacion, responderPostulacion } from '../../lib/ligas';
import { useMiVerificacion } from '../../lib/moderacion';
import { Screen } from '../../components/Screen';
import { colors, fonts } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import { compartirPorWhatsApp, enlacePublico } from '../../lib/compartir';

const competitions = [
  { name: 'Apertura Fútbol 7', meta: 'Junior · Martes · Ñuñoa', teams: '10/12 equipos', status: 'Inscripciones', admission: 'Acreditación 100%' },
  { name: 'Liga Empresas Futsal', meta: 'Senior · Jueves · Macul', teams: '14 equipos', status: 'En curso', admission: 'Acreditación 60%' },
  { name: 'Copa Fútbol 11', meta: 'Dorado · Sábado · La Florida', teams: '8 equipos', status: 'Borrador', admission: 'Postulación libre' },
];

function DemoPanel() {
  const router = useRouter();
  const perfil = useAuthStore((state) => state.perfil);
  const answers = perfil?.respuestas || {};
  const isDemo = answers.demo === 'true';
  const verificationStatus = String(answers.estado_verificacion || (isDemo ? 'Verificada' : 'Pendiente'));
  const isVerified = verificationStatus === 'Verificada';
  const leagueName = String(perfil?.respuestas['Nombre de la liga u organización'] || perfil?.nombre || 'Mi liga');

  return <Screen><ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
    <View style={styles.hero}><View style={styles.heroCopy}><Text style={styles.eyebrow}>PANEL DE ORGANIZACIÓN</Text><Text style={styles.title}>{leagueName}</Text><Text style={styles.subtitle}>Administra tus competencias sin mezclar la información de cada torneo.</Text></View><Pressable onPress={() => router.push('/dirigente/campeonatos')} style={styles.primary}><Ionicons name="add" color="#FFFFFF" size={18} /><Text style={styles.primaryText}>Gestionar campeonatos</Text></Pressable></View>
    <Pressable onPress={() => router.push('/seguridad/verificacion')} style={[styles.verificationCard, isVerified && styles.verificationCardComplete]}><View style={[styles.verificationIcon, isVerified && styles.verificationIconComplete]}><Ionicons name={isVerified ? 'shield-checkmark' : 'shield-outline'} color={isVerified ? '#FFFFFF' : '#9A6500'} size={21} /></View><View style={styles.verificationCopy}><Text style={styles.verificationTitle}>{isVerified ? 'Organizador verificado' : 'Verificación del organizador pendiente'}</Text><Text style={styles.verificationText}>{isVerified ? 'Identidad, teléfono y respaldo de la organización confirmados.' : 'Completa la revisión antes de publicar, recibir pagos o aceptar equipos.'}</Text></View><Ionicons name="chevron-forward" color={isVerified ? colors.verde : '#9A6500'} size={18} /></Pressable>
    <View style={styles.stats}>{[['3', 'Competencias'], ['32', 'Equipos'], ['48', 'Partidos este mes'], ['2', 'Sedes']].map(([value, label]) => <View key={label} style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>)}</View>
    <View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>Tus competencias</Text><Text style={styles.sectionSub}>Cada competencia mantiene su propio calendario, sede y equipos.</Text></View><Pressable onPress={() => router.push('/dirigente/campeonatos')}><Text style={styles.link}>Ver todas</Text></Pressable></View>
    <View style={styles.list}>{competitions.map((item, index) => <Pressable key={item.name} style={styles.competition}><View style={[styles.competitionIcon, index === 1 && styles.blueIcon, index === 2 && styles.grayIcon]}><Ionicons name="trophy-outline" color={index === 1 ? colors.azul : index === 2 ? colors.txt2 : colors.verde} size={21} /></View><View style={styles.competitionCopy}><Text style={styles.competitionName}>{item.name}</Text><Text style={styles.competitionMeta}>{item.meta} · {item.teams}</Text><View style={styles.admissionRow}><Ionicons name={index === 0 ? 'shield-checkmark' : 'shield-outline'} color={index === 0 ? colors.verde : colors.txt3} size={13} /><Text style={styles.admissionText}>{item.admission}</Text></View></View><View style={[styles.status, index === 1 && styles.statusBlue, index === 2 && styles.statusGray]}><Text style={[styles.statusText, index === 1 && styles.statusTextBlue, index === 2 && styles.statusTextGray]}>{item.status}</Text></View><Ionicons name="chevron-forward" color={colors.txt3} size={18} /></Pressable>)}</View>
    <View style={styles.demoNote}><Ionicons name="information-circle-outline" color={colors.azul} size={18} /><Text style={styles.sectionSub}>Datos de ejemplo de la demo.</Text></View>
  </ScrollView></Screen>;
}

const baseStyles = StyleSheet.create({
  page: { width: '100%', maxWidth: 980, alignSelf: 'center', padding: 18, paddingBottom: 100 }, hero: { minHeight: 160, borderRadius: 0, backgroundColor: '#123F2D', padding: 24, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20 }, heroCopy: { flex: 1, minWidth: 230 }, eyebrow: { color: '#83D7AD', fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1 }, title: { color: '#FFFFFF', fontFamily: fonts.title, fontSize: 32, marginTop: 6 }, subtitle: { maxWidth: 520, color: '#C5D8CD', fontFamily: fonts.body, fontSize: 12, lineHeight: 18, marginTop: 6 }, primary: { height: 43, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 0, backgroundColor: colors.verde, paddingHorizontal: 15 }, primaryText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 10 }, verificationCard: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 0, borderWidth: 1, borderColor: '#E7C77E', backgroundColor: '#FFF8E8', padding: 14, marginTop: 14 }, verificationCardComplete: { borderColor: '#B9DBC7', backgroundColor: '#F3FAF6' }, verificationIcon: { width: 41, height: 41, borderRadius: 0, backgroundColor: '#FFE5A5', alignItems: 'center', justifyContent: 'center' }, verificationIconComplete: { backgroundColor: colors.verde }, verificationCopy: { flex: 1 }, verificationTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 10 }, verificationText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, lineHeight: 13, marginTop: 3 }, stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }, stat: { flexGrow: 1, minWidth: 140, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 16 }, statValue: { color: colors.txt, fontFamily: fonts.title, fontSize: 24 }, statLabel: { color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 11, marginTop: 2 }, sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 26, marginBottom: 11 }, sectionTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 18 }, sectionSub: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, marginTop: 3 }, link: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10 }, list: { gap: 9 }, competition: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 12 }, competitionIcon: { width: 44, height: 44, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, blueIcon: { backgroundColor: '#E8EFFF' }, grayIcon: { backgroundColor: colors.bg3 }, competitionCopy: { flex: 1 }, competitionName: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12 }, competitionMeta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, marginTop: 3 }, admissionRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 }, admissionText: { color: colors.txt3, fontFamily: fonts.bodySemiBold, fontSize: 10 }, status: { borderRadius: 0, backgroundColor: colors.vdim, paddingHorizontal: 9, paddingVertical: 6 }, statusBlue: { backgroundColor: '#E8EFFF' }, statusGray: { backgroundColor: colors.bg3 }, statusText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10 }, statusTextBlue: { color: colors.azul }, statusTextGray: { color: colors.txt2 }, tools: { marginTop: 26 }, toolGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 11 }, tool: { flexGrow: 1, width: '46%', minWidth: 150, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 15 }, toolIcon: { width: 38, height: 38, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, toolTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 11, marginTop: 10 }, toolCopy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, marginTop: 3 },
});

export default function LeaguePanelScreen() {
  const { isAuthenticated, perfil } = useAuthStore();
  const demo = !isAuthenticated || perfil?.respuestas.demo === 'true';
  return demo ? <DemoPanel /> : <RealPanel />;
}

function RealPanel() {
  const router = useRouter();
  const perfil = useAuthStore((state) => state.perfil);
  const leagueName = String(perfil?.respuestas['Nombre de la liga u organización'] || perfil?.nombre || 'Mi liga');
  const verif = useMiVerificacion(true);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [posts, setPosts] = useState<Postulacion[] | null>(null);
  const [contactos, setContactos] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // Enlace público de la liga para invitar equipos por WhatsApp.
  async function invitarEquipos() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await compartirPorWhatsApp(`Inscribe a tu equipo en ${leagueName} desde Ligum. Mira los cupos y postula aquí: ${enlacePublico(`/liga/${data.user.id}`)}`);
  }

  const reload = useCallback(() => {
    setError('');
    loadEntries().then(setEntries).catch(() => { setEntries([]); setError('No pudimos cargar tus campeonatos.'); });
    loadPostulaciones('liga').then(async (list) => {
      setPosts(list);
      const accepted = list.filter((p) => p.estado === 'aceptada');
      const pairs = await Promise.all(accepted.map(async (p) => [p.id, await contactoPostulacion(p.id).catch(() => null)] as const));
      setContactos(Object.fromEntries(pairs.filter(([, mail]) => mail)) as Record<string, string>);
    }).catch(() => setPosts([]));
  }, []);
  useFocusEffect(reload);

  async function responder(id: string, acepta: boolean) {
    if (busy) return;
    setBusy(id); setError('');
    try { await responderPostulacion(id, acepta); reload(); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos responder.'); }
    finally { setBusy(''); }
  }

  const torneos = (entries ?? []).filter((e) => e.kind === 'tournament');
  const equipos = (entries ?? []).filter((e) => e.kind === 'team');
  const partidos = (entries ?? []).filter((e) => e.kind === 'match');
  const jugados = partidos.filter((m) => m.homeGoals !== undefined && m.awayGoals !== undefined).length;
  const pendientes = (posts ?? []).filter((p) => p.estado === 'pendiente');
  const otras = (posts ?? []).filter((p) => p.estado !== 'pendiente').slice(0, 10);

  return <Screen><ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
    <View style={styles.hero}><View style={styles.heroCopy}><Text style={styles.eyebrow}>PANEL DE ORGANIZACIÓN</Text><Text style={styles.title}>{leagueName}</Text><Text style={styles.subtitle}>Tus campeonatos, equipos y postulaciones en un solo lugar.</Text></View><View style={styles.heroButtons}><Pressable accessibilityRole="button" onPress={() => router.push('/dirigente/campeonatos')} style={styles.primary}><Ionicons name="add" color="#FFFFFF" size={18} /><Text style={styles.primaryText}>Gestionar campeonatos</Text></Pressable><Pressable accessibilityRole="button" onPress={invitarEquipos} style={styles.primary}><Ionicons name="logo-whatsapp" color="#FFFFFF" size={18} /><Text style={styles.primaryText}>Invitar equipos</Text></Pressable></View></View>
    <Pressable accessibilityRole="button" onPress={() => router.push('/seguridad/verificacion')} style={[styles.verificationCard, verif.verificado && styles.verificationCardComplete]}><View style={[styles.verificationIcon, verif.verificado && styles.verificationIconComplete]}><Ionicons name={verif.verificado ? 'shield-checkmark' : 'shield-outline'} color={verif.verificado ? '#FFFFFF' : '#9A6500'} size={21} /></View><View style={styles.verificationCopy}><Text style={styles.verificationTitle}>{verif.loading ? 'Revisando verificación…' : verif.verificado ? 'Organización verificada' : verif.solicitada ? 'Verificación en revisión' : 'Organización sin verificar'}</Text><Text style={styles.verificationText}>{verif.verificado ? 'El equipo de Ligum revisó tu organización. Los equipos ven la insignia en tu perfil.' : verif.solicitada ? 'Recibimos tu solicitud. Te contactaremos por correo si necesitamos algo más.' : 'Solicita la revisión manual para mostrar la insignia de verificada. No pedimos fotos de documentos.'}</Text></View><Ionicons name="chevron-forward" color={verif.verificado ? colors.verde : '#9A6500'} size={18} /></Pressable>
    <View style={styles.stats}>{[[torneos.length, 'Campeonatos'], [equipos.length, 'Equipos inscritos'], [partidos.length, 'Partidos programados'], [jugados, 'Resultados cargados']].map(([value, label]) => <View key={String(label)} style={styles.stat}><Text style={styles.statValue}>{entries ? value : '–'}</Text><Text style={styles.statLabel}>{label}</Text></View>)}</View>
    {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}

    <View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>Postulaciones recibidas</Text><Text style={styles.sectionSub}>Al aceptar, tú y el equipo verán el correo del otro para coordinar.</Text></View></View>
    {posts === null ? <ActivityIndicator color={colors.verde} /> : pendientes.length === 0 ? <View style={styles.empty}><Text style={styles.sectionSub}>No tienes postulaciones pendientes. Los equipos pueden postular desde el perfil de tu liga.</Text></View> : <View style={styles.list}>{pendientes.map((p) => <View key={p.id} style={styles.postCard}>
      <Text style={styles.competitionName}>{p.equipo.nombre}</Text><Text style={styles.competitionMeta}>{p.equipo.comuna || 'Comuna no indicada'} · {p.cuando}</Text>
      <Text style={styles.postMsg}>“{p.mensaje}”</Text>
      <View style={styles.postActions}>
        <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => responder(p.id, true)} style={[styles.primary, styles.smallBtn]}><Text style={styles.primaryText}>{busy === p.id ? '…' : 'Aceptar'}</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => responder(p.id, false)} style={[styles.ghostBtn, styles.smallBtn]}><Text style={styles.ghostText}>No aceptar</Text></Pressable>
      </View>
    </View>)}</View>}
    {otras.length ? <View style={[styles.list, { marginTop: 10 }]}>{otras.map((p) => <View key={p.id} style={styles.competition}><View style={styles.competitionCopy}><Text style={styles.competitionName}>{p.equipo.nombre}</Text><Text style={styles.competitionMeta}>{ESTADO_LABEL[p.estado]} · {p.cuando}{contactos[p.id] ? ` · ${contactos[p.id]}` : ''}</Text></View></View>)}</View> : null}

    <View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>Tus campeonatos</Text><Text style={styles.sectionSub}>Cada campeonato tiene su propio calendario, sede y equipos.</Text></View><Pressable accessibilityRole="link" onPress={() => router.push('/dirigente/campeonatos')}><Text style={styles.link}>Administrar</Text></Pressable></View>
    {entries === null ? <ActivityIndicator color={colors.verde} /> : torneos.length === 0 ? <Pressable onPress={() => router.push('/dirigente/campeonatos')} style={styles.empty}><Ionicons name="trophy-outline" color={colors.verde} size={22} /><Text style={styles.competitionName}>Crea tu primer campeonato</Text><Text style={styles.sectionSub}>Define sede, modalidad y días; después agrega equipos y partidos.</Text></Pressable> : <View style={styles.list}>{torneos.map((t) => {
      const n = equipos.filter((e) => e.tournament === t.id).length;
      const m = partidos.filter((e) => e.tournament === t.id).length;
      return <Pressable key={t.id} accessibilityRole="button" onPress={() => router.push('/dirigente/campeonatos')} style={styles.competition}><View style={styles.competitionIcon}><Ionicons name="trophy-outline" color={colors.verde} size={21} /></View><View style={styles.competitionCopy}><Text style={styles.competitionName}>{t.name}</Text><Text style={styles.competitionMeta}>{[t.modality, (t.days ?? []).join(', '), t.venue].filter(Boolean).join(' · ')}</Text><Text style={styles.admissionText}>{n} equipos · {m} partidos</Text></View><Ionicons name="chevron-forward" color={colors.txt3} size={18} /></Pressable>;
    })}</View>}
  </ScrollView></Screen>;
}

const realStyles = StyleSheet.create({
  heroButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20 },
  errorText: { color: colors.rojo, fontFamily: fonts.bodySemiBold, fontSize: 11, marginTop: 10 },
  empty: { alignItems: 'flex-start', gap: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.linea, backgroundColor: colors.bg2, padding: 16 },
  postCard: { borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 14 },
  postMsg: { color: colors.txt, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, marginTop: 8 },
  postActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 12 },
  smallBtn: { height: 36, paddingHorizontal: 14, justifyContent: 'center' },
  ghostBtn: { borderWidth: 1, borderColor: colors.linea, alignItems: 'center' },
  ghostText: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 10 },
});
const styles = { ...baseStyles, ...realStyles };
