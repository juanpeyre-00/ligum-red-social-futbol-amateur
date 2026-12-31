import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { MisPostulaciones } from '../../components/equipo/MisPostulaciones';
import { PlantelEditor } from '../../components/equipo/PlantelEditor';
import { contactoPostulacion, loadPostulaciones, Postulacion } from '../../lib/ligas';
import { useMiVerificacion } from '../../lib/moderacion';
import { Jugador, loadPlantel } from '../../lib/plantel';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LeagueResults } from '../../components/liga/LeagueResults';
import { TEAM_TOOLS } from '../../constants/account';
import { colors, fonts, spacing } from '../../constants/theme';
import { mockHistorial, mockJugadores } from '../../lib/mockData';
import { useAuthStore } from '../../store/useAuthStore';
import { useEquipoStore } from '../../store/useEquipoStore';

const featureIcons: Record<string, keyof typeof Ionicons.glyphMap> = {
  'Calendario y partidos': 'calendar-outline', 'Asistencia y confirmaciones': 'checkmark-circle-outline', 'Pagos y cuotas': 'wallet-outline',
  'Documentos del equipo': 'document-text-outline', 'Chat y avisos': 'chatbubbles-outline', 'Estadísticas y resultados': 'stats-chart-outline',
};

export default function TeamScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 1050;
  const compact = width < 600;
  const demoTeam = useEquipoStore((state) => state.equipo);
  const perfil = useAuthStore((state) => state.perfil);
  const answers = perfil?.respuestas || {};
  const isDemo = answers.demo === 'true' || !perfil;
  const verif = useMiVerificacion(!isDemo);
  const [plantel, setPlantel] = useState<Jugador[] | null>(null);
  const [posts, setPosts] = useState<Postulacion[] | null>(null);
  const [contactos, setContactos] = useState<Record<string, string>>({});
  const reloadPlantel = useCallback(() => { if (!isDemo) loadPlantel().then(setPlantel).catch(() => setPlantel([])); }, [isDemo]);
  const reloadPosts = useCallback(() => {
    if (isDemo) return;
    loadPostulaciones('equipo').then(async (list) => {
      setPosts(list);
      const pairs = await Promise.all(list.filter((p) => p.estado === 'aceptada').map(async (p) => [p.id, await contactoPostulacion(p.id).catch(() => null)] as const));
      setContactos(Object.fromEntries(pairs.filter(([, mail]) => mail)) as Record<string, string>);
    }).catch(() => setPosts([]));
  }, [isDemo]);
  useFocusEffect(useCallback(() => { reloadPlantel(); reloadPosts(); }, [reloadPlantel, reloadPosts]));
  const name = String(answers['Nombre del equipo'] || perfil?.nombre || demoTeam.nombre);
  const categories = Array.isArray(answers.categoria) ? answers.categoria : [String(answers.categoria || demoTeam.categoria)];
  const categoryLabel = categories.join(' · ');
  const modality = String(answers.modalidad || 'Fútbol 7');
  const location = String(answers.Ubicación || `${demoTeam.comuna}, Santiago`);
  const objectives = Array.isArray(answers.objetivos) ? answers.objetivos : [];
  const features = [...TEAM_TOOLS];
  const isVerified = isDemo || verif.verificado;
  const postuló = (posts ?? []).some((p) => p.estado !== 'retirada');
  const aceptadas = (posts ?? []).filter((p) => p.estado === 'aceptada').length;
  const stats = isDemo ? [[demoTeam.jugadores, 'Integrantes'], [demoTeam.temporadas, 'Temporadas'], [demoTeam.titulos, 'Títulos'], [`${demoTeam.victorias}%`, 'Victorias']] : [[plantel?.length ?? '–', 'Integrantes'], [posts?.filter((p) => p.estado !== 'retirada').length ?? '–', 'Postulaciones'], [aceptadas, 'Ligas que te aceptaron']];

  const checklist: [string, string, boolean, () => void][] = [
    ['checkmark-circle', 'Perfil del equipo creado', true, () => router.push('/perfil')],
    ['shield-checkmark-outline', verif.solicitada && !isVerified ? 'Verificación en revisión' : 'Solicitar verificación del equipo', isVerified, () => router.push('/seguridad/verificacion')],
    ['person-add-outline', 'Invitar a tus jugadores al plantel', (plantel?.length ?? 0) > 0, () => undefined],
    ['trophy-outline', 'Postular a una liga', postuló, () => router.push('/buscar')],
  ];

  return <Screen><ScrollView contentContainerStyle={[styles.page, compact && { padding: 14, paddingBottom: 100 }]} showsVerticalScrollIndicator={false}>
    <View style={styles.hero}><View style={styles.heroTop}><View style={styles.teamMark}><Ionicons name="shirt-outline" color="#FFFFFF" size={25} /></View><View style={styles.heroActions}><Pressable accessibilityRole="button" accessibilityLabel="Editar perfil del equipo" onPress={() => router.push('/perfil')} style={styles.iconButton}><Ionicons name="create-outline" color="#FFFFFF" size={18} /></Pressable></View></View><Text style={styles.eyebrow}>{isDemo ? 'EQUIPO DEMOSTRACIÓN' : 'TU EQUIPO'}</Text><Text style={styles.title}>{name}</Text><Text style={styles.subtitle}>{modality} · {categoryLabel} · {location}</Text></View>
    <View style={styles.stats}>{stats.map(([value, label]) => <View key={label} style={[styles.stat, compact && { flexBasis: '45%', flexGrow: 1 }]}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>)}</View>

    {!isDemo ? <View style={styles.startCard}><View style={styles.startHead}><View><Text style={styles.sectionTitle}>Tu equipo ya está creado</Text><Text style={styles.sectionCopy}>Ahora completa estos primeros pasos para empezar a usarlo.</Text></View><View style={styles.progressBadge}><Text style={styles.progressText}>{checklist.filter((x) => x[2]).length}/{checklist.length}</Text></View></View>{checklist.map(([icon, label, complete, go]) => <Pressable key={label} disabled={complete} onPress={go} style={styles.startRow}><View style={[styles.startIcon, complete && styles.startIconComplete]}><Ionicons name={icon as keyof typeof Ionicons.glyphMap} color={complete ? '#FFFFFF' : colors.verde} size={17} /></View><Text style={[styles.startLabel, complete && styles.startLabelComplete]}>{label}</Text>{!complete ? <Ionicons name="chevron-forward" color={colors.txt3} size={17} /> : null}</Pressable>)}</View> : null}

    <Pressable onPress={() => router.push('/seguridad/verificacion')} style={[styles.verificationCard, isVerified && styles.verificationCardComplete]}><View style={[styles.verificationIcon, isVerified && styles.verificationIconComplete]}><Ionicons name={isVerified ? 'shield-checkmark' : 'shield-outline'} color={isVerified ? '#FFFFFF' : '#9A6500'} size={21} /></View><View style={styles.grow}><Text style={styles.verificationTitle}>{isVerified ? 'Equipo verificado' : verif.solicitada ? 'Verificación en revisión' : 'Equipo sin verificar'}</Text><Text style={styles.verificationCopy}>{isVerified ? 'El equipo de Ligum revisó la cuenta. Las ligas ven la insignia.' : 'Solicita una revisión manual para mostrar la insignia. No pedimos fotos de documentos.'}</Text></View><Ionicons name="chevron-forward" color={isVerified ? colors.verde : '#9A6500'} size={18} /></Pressable>
    {objectives.length > 0 ? <View style={styles.section}><Text style={styles.sectionTitle}>Tus prioridades en Ligum</Text><Text style={styles.sectionCopy}>Solo personalizan el orden de tu experiencia; no limitan funciones.</Text><View style={styles.chips}>{objectives.map((item) => <View key={item} style={styles.chip}><Ionicons name="checkmark" color={colors.verde} size={13} /><Text style={styles.chipText}>{item}</Text></View>)}</View></View> : null}
    <View style={[styles.dashboard, wide && styles.dashboardWide]}>
    <View style={styles.mainColumn}>
    <View style={styles.section}><View style={styles.sectionHead}><View style={styles.grow}><Text style={styles.sectionTitle}>Todo para tu equipo</Text><Text style={styles.sectionCopy}>Organiza la semana desde un solo lugar.</Text></View><View style={styles.sectionNumber}><Text style={styles.sectionNumberText}>01</Text></View></View><View style={styles.featureGrid}>{!isDemo ? <Text style={styles.sectionCopy}>Estas herramientas llegan pronto. Hoy puedes gestionar tu plantel y postular a ligas.</Text> : null}{features.map((item) => <View key={item} style={[styles.feature, compact && styles.featureCompact, !isDemo && { opacity: 0.55 }]}><View style={styles.featureIcon}><Ionicons name={featureIcons[item] || 'apps-outline'} color={colors.verde} size={22} /></View><Text style={styles.featureText}>{item}</Text><Text style={styles.meta}>{isDemo ? 'Demo' : 'Pronto'}</Text></View>)}</View></View>

    {!demoTeam.liga_activa ? <Button label="Buscar una liga compatible" onPress={() => router.push('/buscar')} /> : null}
    <View style={styles.section}><View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>Los que la juegan</Text><Text style={styles.sectionCopy}>Tu plantel, siempre a mano.</Text></View><Ionicons name="people-outline" color={colors.verde} size={23} /></View>{isDemo ? <View style={styles.players}>{mockJugadores.map((player) => <View key={player.id} style={[styles.player, compact && styles.playerCompact]}><Avatar label={player.nombre} size={42} /><View style={styles.playerInfo}><Text numberOfLines={1} style={styles.playerName}>{player.nombre}</Text><Text style={styles.meta}>{player.posicion}</Text></View></View>)}</View> : <PlantelEditor jugadores={plantel} onChange={reloadPlantel} equipo={name} />}</View>
    {!isDemo ? <View style={styles.section}><View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>Mis postulaciones</Text><Text style={styles.sectionCopy}>Si una liga te acepta, aquí verás su correo para coordinar.</Text></View><Ionicons name="paper-plane-outline" color={colors.verde} size={22} /></View><MisPostulaciones items={posts} contactos={contactos} onChange={reloadPosts} /></View> : null}
    </View>
    <View style={[styles.sideColumn, wide && styles.sideColumnWide]}>
    {perfil?.rol === 'club' && !isDemo && <LeagueResults key={perfil.email} />}
    <View style={styles.teamIdentity}><Text style={styles.identityKicker}>IDENTIDAD DEL EQUIPO</Text><Text style={styles.identityName}>{name}</Text>{[['Modalidad', modality], ['Categorías', categoryLabel], ['Ubicación', location]].map(([label, value]) => <View key={label} style={styles.identityRow}><Text style={styles.identityLabel}>{label}</Text><Text style={styles.identityValue}>{value}</Text></View>)}</View>
    <View style={styles.section}><View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>Nuestra trayectoria</Text><Text style={styles.sectionCopy}>Cada temporada cuenta.</Text></View></View>{isDemo ? mockHistorial.map((item) => <Card key={item.id} style={styles.history}><View style={styles.historyIcon}><Ionicons name="trophy-outline" color={colors.premium} size={20} /></View><View style={styles.grow}><Text style={styles.itemTitle}>{item.liga}</Text><Text style={styles.meta}>{item.anio} · {item.resultado}</Text></View></Card>) : <EmptyState icon="podium-outline" title="Tu historial comienza aquí" copy="Los partidos y competencias aparecerán cuando el equipo empiece a jugar." />}</View>
    <Pressable onPress={() => router.push('/buscar')} style={styles.leagueCta}><Text style={styles.identityKicker}>EL SIGUIENTE DESAFÍO</Text><Text style={styles.leagueCtaTitle}>La próxima liga\nte está esperando.</Text><View style={styles.leagueCtaBottom}><Text style={styles.leagueCtaText}>Explorar competencias</Text><Ionicons name="arrow-forward" color={colors.lima} size={20} /></View></Pressable>
    {isDemo && <View style={styles.section}>
      <Text style={styles.identityLabel}>PATROCINADO · EJEMPLO</Text>
      <Text style={styles.sectionTitle}>Apoya el fútbol de tu comunidad</Text>
      <Text style={styles.sectionCopy}>Un espacio para que comercios y organizaciones locales apoyen a equipos y competencias.</Text>
      <Button label="Ver ejemplo de auspicio" variant="ghost" size="md" onPress={() => router.push('/auspicios')} />
    </View>}
    </View>
    </View>
  </ScrollView></Screen>;
}

function EmptyState({ icon, title, copy, action }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string; action?: string }) { return <View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name={icon} color={colors.verde} size={22} /></View><View style={styles.emptyCopy}><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{copy}</Text></View>{action ? <Pressable style={styles.emptyAction}><Text style={styles.emptyActionText}>{action}</Text></Pressable> : null}</View>; }

const styles = StyleSheet.create({
  dashboard: { gap: 18 }, dashboardWide: { flexDirection: 'row', alignItems: 'flex-start' }, mainColumn: { flex: 1, minWidth: 0, gap: 18 }, sideColumn: { gap: 18, width: '100%' }, sideColumnWide: { width: 310 }, featureCompact: { width: '100%', minHeight: 70 }, playerCompact: { width: '100%' }, playerInfo: { flex: 1, minWidth: 0 }, sectionNumber: { width: 36, height: 36, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, sectionNumberText: { color: colors.verde, fontFamily: fonts.title, fontSize: 13 }, teamIdentity: { padding: 20, borderRadius: 0, backgroundColor: colors.bosque }, identityKicker: { color: colors.lima, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.1 }, identityName: { color: '#FFFFFF', fontFamily: fonts.title, fontSize: 21, lineHeight: 28, marginTop: 12, marginBottom: 16 }, identityRow: { borderTopWidth: 1, borderTopColor: '#38614A', paddingVertical: 12, gap: 5 }, identityLabel: { color: '#A4C4B1', fontFamily: fonts.bodyMedium, fontSize: 10 }, identityValue: { color: '#FFFFFF', fontFamily: fonts.bodySemiBold, fontSize: 12, lineHeight: 19 }, historyIcon: { width: 37, height: 37, borderRadius: 0, backgroundColor: '#FFF5DF', alignItems: 'center', justifyContent: 'center' }, leagueCta: { padding: 22, borderRadius: 0, backgroundColor: colors.bosqueProfundo }, leagueCtaTitle: { color: '#FFFFFF', fontFamily: fonts.title, fontSize: 23, lineHeight: 30, marginTop: 15 }, leagueCtaBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 23 }, leagueCtaText: { color: colors.lima, fontFamily: fonts.bodyBold, fontSize: 10 },
page: { width: '100%',  alignSelf: 'center', padding: 24, paddingBottom: 100 }, hero: { minHeight: 228, borderRadius: 0, backgroundColor: '#123F2D', padding: 26, paddingTop: 90, justifyContent: 'flex-end' }, heroTop: { position: 'absolute', left: 22, right: 22, top: 20, flexDirection: 'row', justifyContent: 'space-between' }, teamMark: { width: 46, height: 46, borderRadius: 0, backgroundColor: colors.verde, alignItems: 'center', justifyContent: 'center' }, heroActions: { flexDirection: 'row' }, iconButton: { width: 40, height: 40, borderRadius: 0, borderWidth: 1, borderColor: '#35624D', alignItems: 'center', justifyContent: 'center' }, eyebrow: { color: '#91D8B3', fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: .9 }, title: { color: '#FFFFFF', fontFamily: fonts.title, fontSize: 38, letterSpacing: -.8, marginTop: 5 }, subtitle: { color: '#B9D0C2', fontFamily: fonts.body, fontSize: 13, lineHeight: 21, marginTop: 8 }, stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginVertical: 13 }, stat: { flex: 1, minWidth: 0, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 14 }, statValue: { color: colors.txt, fontFamily: fonts.title, fontSize: 27 }, statLabel: { color: colors.txt3, fontFamily: fonts.bodyMedium, fontSize: 10, marginTop: 4 }, verificationCard: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 0, borderWidth: 1, borderColor: '#E7C77E', backgroundColor: '#FFF8E8', padding: 14, marginBottom: 22 }, verificationCardComplete: { borderColor: '#B9DBC7', backgroundColor: '#F3FAF6' }, verificationIcon: { width: 41, height: 41, borderRadius: 0, backgroundColor: '#FFE5A5', alignItems: 'center', justifyContent: 'center' }, verificationIconComplete: { backgroundColor: colors.verde }, verificationTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 10 }, verificationCopy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, lineHeight: 13, marginTop: 3 }, startCard: { borderRadius: 0, borderWidth: 1, borderColor: '#B9DBC7', backgroundColor: '#F3FAF6', padding: 16, marginBottom: 22 }, startHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }, progressBadge: { width: 39, height: 39, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, progressText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10 }, startRow: { minHeight: 47, flexDirection: 'row', alignItems: 'center', gap: 9, borderTopWidth: 1, borderTopColor: '#D7EADF' }, startIcon: { width: 31, height: 31, borderRadius: 0, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center' }, startIconComplete: { backgroundColor: colors.verde }, startLabel: { flex: 1, color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 11 }, startLabelComplete: { color: colors.txt2 }, section: { padding: 20, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2 }, sectionHead: { flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 21 }, sectionCopy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 17, marginTop: 5 }, editLink: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 11 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 }, chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 0, backgroundColor: colors.vdim, paddingHorizontal: 10, paddingVertical: 7 }, chipText: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 10 }, featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 }, feature: { width: '48%', minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg, padding: 12 }, featureIcon: { width: 34, height: 34, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, featureText: { flex: 1, color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 20 }, players: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 }, player: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 0, backgroundColor: colors.bg }, playerName: { color: colors.txt, fontFamily: fonts.bodyMedium, fontSize: 11 }, meta: { color: colors.txt3, fontFamily: fonts.body, fontSize: 10, lineHeight: 16, marginTop: 3 }, history: { flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 9 }, grow: { flex: 1 }, itemTitle: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 11 }, result: { color: colors.premium, fontFamily: fonts.bodySemiBold, fontSize: 11 }, empty: { minHeight: 86, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 13, marginTop: 9 }, emptyIcon: { width: 42, height: 42, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, emptyCopy: { flex: 1 }, emptyTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 10 }, emptyText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, lineHeight: 13, marginTop: 3 }, emptyAction: { borderRadius: 0, backgroundColor: colors.verde, paddingHorizontal: 10, paddingVertical: 8 }, emptyActionText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 10 },
});
