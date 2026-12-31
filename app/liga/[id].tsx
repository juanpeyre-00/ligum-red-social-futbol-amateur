import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Pill } from '../../components/ui/Pill';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { getAdmissionPolicy } from '../../constants/admission';
import { colors, fonts, radius, spacing } from '../../constants/theme';
import { equiposInscritos, mockLigas } from '../../lib/mockData';
import { CampeonatoPublico, ESTADO_LABEL, LigaPublica, loadCampeonatosPublicos, loadLiga, loadPostulaciones, Postulacion } from '../../lib/ligas';
import { isUuid, timeAgo } from '../../lib/social';
import { supabase } from '../../lib/supabase';
import { compartirPorWhatsApp, enlacePublico } from '../../lib/compartir';
import { useAuthStore } from '../../store/useAuthStore';
import { useSocialStore } from '../../store/useSocialStore';
const Money = ({ value, label }: { value: string; label: string }) => <Card style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></Card>;
function DemoLiga() { const { id } = useLocalSearchParams<{ id: string }>(); const router = useRouter(); const liga = mockLigas.find((item) => item.id === id) ?? mockLigas[0]; const policy = getAdmissionPolicy(liga.acreditacion_minima); return <SafeAreaView style={styles.safe}><View style={styles.header}><Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={22} /></Pressable><View style={styles.grow}><Text style={styles.name}>{liga.nombre}</Text><Text style={styles.subtitle}>{liga.comuna} · {liga.formato} · {liga.categoria}</Text></View></View><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>{liga.cupos_disponibles > 0 && <View style={styles.available}><Ionicons name="checkmark-circle" color={colors.verde} size={20} /><Text style={styles.availableText}>Hay {liga.cupos_disponibles} cupos disponibles para tu equipo</Text></View>}<View style={styles.grid}><Money label="Mensualidad" value={`$${liga.mensualidad.toLocaleString('es-CL')}`} /><Money label="Inscripción" value={`$${liga.inscripcion.toLocaleString('es-CL')}`} /><Money label="Equipos" value={`${liga.cupos_total - liga.cupos_disponibles}/${liga.cupos_total}`} /><Money label="Formato" value={liga.formato} /></View><Card style={styles.details}>{[["calendar-outline", `${liga.dia_partido} · ${liga.hora_partido}`], ["location-outline", liga.cancha], ["shield-checkmark-outline", `Árbitro: ${liga.arbitro}`], ["flag-outline", `Inicio: ${liga.fecha_inicio}`]].map(([icon, text]) => <View key={text} style={styles.detail}><Ionicons name={icon as keyof typeof Ionicons.glyphMap} color={colors.verde} size={18} /><Text style={styles.detailText}>{text}</Text></View>)}</Card><Card style={styles.admission}><View style={styles.admissionTop}><View style={styles.admissionIcon}><Ionicons name={liga.acreditacion_minima === 100 ? 'shield-checkmark' : 'shield-outline'} color={colors.verde} size={21} /></View><View style={styles.grow}><Text style={styles.admissionEyebrow}>POLÍTICA DE POSTULACIÓN</Text><Text style={styles.admissionTitle}>{policy.label}</Text></View><Pill label={`${liga.acreditacion_minima}% mínimo`} variant={liga.acreditacion_minima === 100 ? 'green' : 'dim'} /></View><Text style={styles.admissionText}>{policy.description} La aceptación final siempre queda en manos del organizador.</Text></Card><View style={styles.security}><Ionicons name="lock-closed" color={colors.azul} size={20} /><Text style={styles.securityText}>Pago seguro. Tu inscripción solo se confirma cuando la liga acepta la postulación.</Text></View><View style={styles.section}><SectionHeader title="Equipos inscritos" action="Ver todos" />{equiposInscritos.slice(0, 3).map((equipo) => <View key={equipo} style={styles.team}><Avatar label={equipo} size={38} /><Text style={styles.teamName}>{equipo}</Text><Pill label="Confirmado" variant="green" /></View>)}</View><Button label={`Postular y reservar cupo — $${liga.inscripcion.toLocaleString('es-CL')}`} disabled={!liga.cupos_disponibles} onPress={() => router.push(`/reserva/${liga.id}`)} /><Button label="Contactar dirigente" variant="outline" style={styles.secondary} /></ScrollView></SafeAreaView>; }
const baseStyles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.bg }, header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.linea }, back: { width: 40, height: 40, borderRadius: 0, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }, grow: { flex: 1 }, name: { color: colors.txt, fontFamily: fonts.title, fontSize: 27 }, subtitle: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11 }, content: { padding: spacing.md, paddingBottom: spacing.xxl }, available: { flexDirection: 'row', gap: 9, alignItems: 'center', backgroundColor: colors.vdim, borderRadius: 0, padding: 13, marginBottom: spacing.md }, availableText: { flex: 1, color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 12 }, grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }, metric: { width: '48%' }, metricValue: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 22 }, metricLabel: { color: colors.txt3, fontFamily: fonts.body, fontSize: 10 }, details: { marginTop: spacing.md }, detail: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.linea }, detailText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 }, admission: { marginTop: spacing.md, borderColor: '#B9DBC7' }, admissionTop: { flexDirection: 'row', alignItems: 'center', gap: 10 }, admissionIcon: { width: 42, height: 42, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, admissionEyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: .8 }, admissionTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13, marginTop: 2 }, admissionText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 17, marginTop: 11 }, security: { flexDirection: 'row', gap: 10, backgroundColor: '#142D3A', padding: 14, borderRadius: 0, marginTop: spacing.md }, securityText: { flex: 1, color: colors.azul, fontFamily: fonts.body, fontSize: 11, lineHeight: 17 }, section: { marginVertical: spacing.lg, gap: 8 }, team: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 }, teamName: { flex: 1, color: colors.txt, fontFamily: fonts.bodyMedium, fontSize: 13 }, secondary: { marginTop: 10 } });

export default function LigaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAuthenticated, perfil } = useAuthStore();
  // Un visitor sin cuenta que abre el enlace de una liga real ve la liga real (datos públicos) y puede crear su cuenta.
  const demo = (isAuthenticated && perfil?.respuestas.demo === 'true') || !isUuid(id);
  return demo ? <DemoLiga /> : <RealLiga id={id} />;
}

type LigaPost = { id: string; cuerpo: string; created_at: string };

function RealLiga({ id }: { id: string }) {
  const router = useRouter();
  const rol = useAuthStore((s) => s.rol);
  const following = useSocialStore((s) => s.following);
  const toggleFollow = useSocialStore((s) => s.toggleFollow);
  const loadFeed = useSocialStore((s) => s.load);
  const [liga, setLiga] = useState<LigaPublica | null>(null);
  const [camps, setCamps] = useState<CampeonatoPublico[]>([]);
  const [posts, setPosts] = useState<LigaPost[]>([]);
  const [mine, setMine] = useState<Postulacion | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [me, setMe] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [{ data: auth }, l] = await Promise.all([supabase.auth.getUser(), loadLiga(id)]);
        if (!alive) return;
        if (!l) { setState('missing'); return; }
        setMe(auth.user?.id ?? '');
        const [c, p, mias] = await Promise.all([
          loadCampeonatosPublicos(id).catch(() => []),
          supabase.from('publicaciones').select('id,cuerpo,created_at').eq('autor_id', id).order('created_at', { ascending: false }).limit(10),
          auth.user && rol === 'club' ? loadPostulaciones('equipo').catch(() => []) : Promise.resolve([] as Postulacion[]),
        ]);
        if (!alive) return;
        setLiga(l); setCamps(c); setPosts((p.data ?? []) as LigaPost[]);
        setMine(mias.find((x) => x.liga.id === id && (x.estado === 'pendiente' || x.estado === 'aceptada')) ?? null);
        setState('ready');
        if (auth.user && !following.length) loadFeed();
      } catch { if (alive) setState('error'); }
    })();
    return () => { alive = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={() => router.canGoBack() ? router.back() : router.replace('/buscar')} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={22} /></Pressable>;
  if (state !== 'ready' || !liga) return <SafeAreaView style={styles.safe}><View style={styles.header}>{back}<View style={styles.grow}><Text style={styles.name}>Liga</Text></View></View>
    <View style={styles.center}>{state === 'loading' ? <ActivityIndicator color={colors.verde} /> : <Text style={styles.detailText}>{state === 'missing' ? 'Esta liga no existe o ya no está disponible.' : 'No pudimos cargar la liga. Revisa tu conexión.'}</Text>}</View></SafeAreaView>;

  const followed = following.includes(liga.id);
  const isMe = me === liga.id;
  const visitor = !me;
  const invitar = () => compartirPorWhatsApp(`Inscribe a tu equipo en ${liga.nombre} desde Ligum: ${enlacePublico(`/liga/${liga.id}`)}`);
  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}>{back}<Avatar label={liga.nombre} size={44} uri={liga.avatarUrl} /><View style={styles.grow}><Text numberOfLines={1} style={styles.name}>{liga.nombre}</Text><Text style={styles.subtitle}>{[liga.comuna, liga.handle].filter(Boolean).join(' · ')}</Text></View></View>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.page}>
        {liga.verificado ? <View style={styles.available}><Ionicons name="shield-checkmark" color={colors.verde} size={20} /><Text style={styles.availableText}>Organizador verificado por Ligum</Text></View>
          : <View style={styles.notice}><Ionicons name="information-circle-outline" color="#9A6500" size={20} /><Text style={styles.noticeText}>Este organizador aún no está verificado. Nunca pagues por adelantado sin conocer la liga en persona.</Text></View>}
        {liga.bio ? <Text style={styles.bio}>{liga.bio}</Text> : null}
        {visitor ? <View style={styles.visitorBox}><Text style={styles.visitorTitle}>¿Quieres jugar en {liga.nombre}?</Text><Text style={styles.detailText}>Crea gratis la cuenta de tu equipo y postula en un minuto. Solo el capitán necesita cuenta: después invitas a tus jugadores con un enlace.</Text><Button label="Crear cuenta y postular" size="md" onPress={() => router.push({ pathname: '/auth/registro', params: { liga: liga.id } })} /><Pressable accessibilityRole="button" onPress={() => router.push('/auth/login')}><Text style={styles.visitorLink}>Ya tengo cuenta · Iniciar sesión</Text></Pressable></View>
        : !isMe ? <View style={styles.actions}>
          <View style={styles.actionGrow}><Button label={followed ? 'Siguiendo' : 'Seguir liga'} variant={followed ? 'outline' : 'primary'} size="md" onPress={() => toggleFollow(liga.id)} /></View>
          {rol === 'club' ? <View style={styles.actionGrow}>{mine ? <View style={styles.statusBox}><Text style={styles.statusLabel}>Tu postulación</Text><Text style={styles.statusValue}>{ESTADO_LABEL[mine.estado]}</Text></View>
            : <Button label="Postular con mi equipo" size="md" onPress={() => router.push(`/reserva/${liga.id}`)} />}</View> : null}
        </View> : <View style={styles.inviteBox}><Text style={styles.detailText}>Así ven tu liga los equipos. Comparte este enlace para que se inscriban.</Text><Button label="Invitar equipos por WhatsApp" size="md" onPress={invitar} /></View>}

        <SectionHeader title="Campeonatos" />
        {camps.length ? camps.map((c) => <Card key={c.id} style={styles.camp}><View style={styles.campIcon}><Ionicons name="trophy-outline" color={colors.verde} size={20} /></View><View style={styles.grow}><Text style={styles.campName}>{c.nombre}</Text><Text style={styles.detailText}>{[c.modalidad, c.formato, c.dias.join(', ')].filter(Boolean).join(' · ')}</Text><Text style={styles.campMeta}>{c.equipos === 1 ? '1 equipo inscrito' : `${c.equipos} equipos inscritos`}</Text></View></Card>)
          : <Text style={styles.detailText}>Esta liga todavía no publica campeonatos.</Text>}

        <SectionHeader title="Publicaciones" />
        {posts.length ? posts.map((p) => <Card key={p.id} style={styles.postCard}><Text style={styles.postBody}>{p.cuerpo}</Text><Text style={styles.campMeta}>{timeAgo(p.created_at)}</Text></Card>)
          : <Text style={styles.detailText}>Sin publicaciones todavía.</Text>}

        {!isMe && !visitor ? <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/seguridad/reportar', params: { target: `Perfil de ${liga.nombre} (${liga.id})`, profileId: liga.id } })} style={styles.report}><Ionicons name="flag-outline" color={colors.txt2} size={16} /><Text style={styles.reportText}>Reportar esta liga</Text></Pressable> : null}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const realStyles = StyleSheet.create({
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  notice: { flexDirection: 'row', gap: 9, alignItems: 'center', backgroundColor: '#FFF8E8', borderWidth: 1, borderColor: '#E7C77E', padding: 13 },
  noticeText: { flex: 1, color: '#7A5200', fontFamily: fonts.bodySemiBold, fontSize: 12, lineHeight: 17 },
  bio: { color: colors.txt, fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionGrow: { flexGrow: 1, flexBasis: 220 },
  statusBox: { borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.card, padding: 10, alignItems: 'center' },
  statusLabel: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11 },
  statusValue: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 14 },
  camp: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  campIcon: { width: 40, height: 40, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' },
  campName: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 14 },
  campMeta: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, marginTop: 3 },
  postCard: { gap: 4 },
  postBody: { color: colors.txt, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  report: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 10 },
  visitorBox: { gap: 10, borderWidth: 1, borderColor: colors.verde, backgroundColor: colors.vdim, padding: 16 },
  visitorTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 16 },
  visitorLink: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12, textAlign: 'center', paddingVertical: 4 },
  inviteBox: { gap: 10 },
  reportText: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
const styles = { ...baseStyles, ...realStyles };
