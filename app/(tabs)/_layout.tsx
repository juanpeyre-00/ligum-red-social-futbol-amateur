import { Ionicons } from '@expo/vector-icons';
import { SymbolIcon } from '../../components/ui/SymbolIcon';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Redirect, Tabs, useRouter } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { clickFeedback } from '../../lib/media';
import { Animated } from 'react-native';
import { useRef } from 'react';
import { useMiVerificacion } from '../../lib/moderacion';

function TabButton(props: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40 }).start();
  return <Pressable {...props} onPressIn={(e) => { to(0.88); props.onPressIn?.(e); }} onPressOut={(e) => { to(1); props.onPressOut?.(e); }} onPress={(e) => { clickFeedback(); props.onPress?.(e); }} style={[props.style, { alignItems: 'center', justifyContent: 'center' }]}><Animated.View style={{ transform: [{ scale }], alignItems: 'center' }}>{props.children}</Animated.View></Pressable>;
}

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 900;
  const { isAuthenticated, rol, perfil } = useAuthStore();

  if (!isAuthenticated) return <Redirect href="/auth/login" />;

  const tabOptions = (title: string, icon: string) => ({
    title,
    tabBarIcon: ({ color, size }: { color: any; size: number }) => <SymbolIcon name={icon} color={color} size={desktop ? 20 : size} />,
  });

  return <Tabs tabBar={desktop ? (props) => <DesktopSidebar {...props} role={rol} profile={perfil} /> : undefined} screenOptions={{
    animation: 'shift',
    tabBarButton: desktop ? undefined : (props: any) => <TabButton {...props} />,
    headerShown: desktop,
    header: desktop ? () => <View style={styles.webHeader}><View style={styles.logo}><BrandLogo size={38} /><Text style={styles.brand}>Ligum</Text><Text style={styles.brandMotto}>EL FÚTBOL NOS ENCUENTRA.</Text></View><View style={styles.roleBadge}><Text style={styles.roleText}>{rol === 'liga' ? 'CUENTA DE LIGA' : 'CUENTA DE EQUIPO'}{perfil?.respuestas.demo === 'true' ? ' · DEMO' : ''}</Text></View></View> : undefined,
    tabBarPosition: desktop ? 'left' : 'bottom',
    tabBarActiveTintColor: colors.verde,
    tabBarInactiveTintColor: colors.txt3,
    tabBarActiveBackgroundColor: desktop ? colors.vdim : 'transparent',
    tabBarStyle: desktop ? undefined : styles.mobileBar,
    tabBarItemStyle: desktop ? undefined : styles.mobileItem,
    tabBarLabelStyle: desktop ? undefined : styles.mobileLabel,
  }}>
    <Tabs.Screen name="index" options={tabOptions('Inicio', 'home')} />
    <Tabs.Screen name="buscar" options={tabOptions(rol === 'liga' ? 'Explorar' : 'Buscar ligas', 'search')} />
    <Tabs.Screen name="equipo" options={{ ...tabOptions('Mi equipo', 'checkroom'), href: rol === 'club' ? '/equipo' : null }} />
    <Tabs.Screen name="liga-panel" options={{ ...tabOptions('Mi liga', 'trophy'), href: rol === 'liga' ? '/liga-panel' : null }} />
    <Tabs.Screen name="perfil" options={tabOptions('Perfil', 'person')} />
    <Tabs.Screen name="auspicios" options={{ href: null }} />
  </Tabs>;
}

function DesktopSidebar({ state, navigation, role, profile }: any) {
  const router = useRouter();
  const isLeague = role === 'liga';
  const answers = profile?.respuestas || {};
  const accountName = String(answers[isLeague ? 'Nombre de la liga u organización' : 'Nombre del equipo'] || profile?.nombre || (isLeague ? 'Mi liga' : 'Mi equipo'));
  const isDemo = answers.demo === 'true';
  const verif = useMiVerificacion(!isDemo);
  const verified = isDemo || verif.verificado;
  const visibleRoutes = state.routes.filter((route: any) => ['index', 'buscar', isLeague ? 'liga-panel' : 'equipo', 'perfil'].includes(route.name));
  const routeLabels: Record<string, string> = { index: 'Mi cancha', buscar: isLeague ? 'Explorar ligas' : 'Buscar ligas', equipo: 'Mi equipo', 'liga-panel': 'Mi liga', perfil: 'Perfil' };
  const routeIcons: Record<string, string> = { index: 'home', buscar: 'search', equipo: 'checkroom', 'liga-panel': 'trophy', perfil: 'person' };
  const quickActions: Array<[string, string, string]> = isLeague
    ? [['layers', 'Campeonatos', '/dirigente/campeonatos'], ['groups', 'Postulaciones', '/liga-panel'], ['verified', 'Verificación', '/seguridad/verificacion']]
    : [['groups', 'Plantel', '/equipo'], ['send', 'Mis postulaciones', '/equipo'], ['verified', 'Verificación', '/seguridad/verificacion']];

  return <View style={styles.sidebarFrame}><ScrollView style={styles.sidebar} contentContainerStyle={styles.sidebarContent} showsVerticalScrollIndicator={false}>
    <View style={styles.workspace}><View style={styles.workspaceIcon}><SymbolIcon name={isLeague ? 'trophy' : 'checkroom'} color="#FFFFFF" size={19} /></View><View style={styles.workspaceCopy}><Text style={styles.workspaceEyebrow}>{isLeague ? 'ORGANIZACIÓN' : 'EQUIPO'}</Text><Text numberOfLines={1} style={styles.workspaceName}>{accountName}</Text></View><Ionicons name="chevron-down" color={colors.txt3} size={15} /></View>

    <Text style={styles.sectionLabel}>PRINCIPAL</Text>
    <View style={styles.navList}>{visibleRoutes.map((route: any) => { const routeIndex = state.routes.findIndex((item: any) => item.key === route.key); const active = state.index === routeIndex; return <Pressable key={route.key} onPress={() => { clickFeedback(); navigation.navigate(route.name); }} style={[styles.navItem, active && styles.navItemActive]}><View style={[styles.navIcon, active && styles.navIconActive]}><SymbolIcon name={routeIcons[route.name]} color={active ? colors.verde : colors.txt2} size={19} /></View><Text style={[styles.navText, active && styles.navTextActive]}>{routeLabels[route.name]}</Text>{active ? <View style={styles.activeDot} /> : null}</Pressable>; })}</View>

    <Text style={styles.sectionLabel}>GESTIÓN RÁPIDA</Text>
    <View style={styles.quickList}>{quickActions.map(([icon, label, path]) => <Pressable key={label} onPress={() => router.push(path as any)} style={styles.quickItem}><SymbolIcon name={icon} color={colors.txt3} size={17} /><Text style={styles.quickText}>{label}</Text><Ionicons name="chevron-forward" color={colors.linea} size={14} /></Pressable>)}</View>

    <Pressable onPress={() => router.push(isLeague ? '/dirigente/campeonatos' : '/buscar')} style={styles.sidebarCta}><View style={styles.ctaIcon}><SymbolIcon name={isLeague ? 'add' : 'search'} color="#123F2D" size={18} /></View><View style={styles.ctaCopy}><Text style={styles.ctaEyebrow}>{isLeague ? 'ACCIÓN RÁPIDA' : 'DESCUBRIR'}</Text><Text style={styles.ctaTitle}>{isLeague ? 'Crear torneo' : 'Encontrar liga'}</Text></View><Ionicons name="arrow-forward" color="#123F2D" size={17} /></Pressable>

    <View style={styles.sidebarSpacer} />
    <Pressable onPress={() => router.push('/seguridad/verificacion')} style={styles.statusCard}><View style={styles.statusHead}><View style={[styles.statusIcon, verified && styles.statusIconVerified]}><SymbolIcon name={verified ? 'verified' : 'shield'} color={verified ? '#FFFFFF' : '#8A5A00'} size={17} /></View><View style={styles.statusCopy}><Text style={styles.statusTitle}>{verified ? 'Cuenta verificada' : verif.solicitada ? 'Verificación en revisión' : 'Cuenta sin verificar'}</Text><Text style={styles.statusText}>{verified ? 'Tu cuenta muestra la insignia.' : verif.solicitada ? 'Te avisaremos por correo.' : 'Pide la revisión manual.'}</Text></View></View></Pressable>
    <Pressable onPress={() => navigation.navigate('perfil')} style={styles.settings}><SymbolIcon name="settings" color={colors.txt3} size={17} /><Text style={styles.settingsText}>Configuración y ayuda</Text></Pressable>
  </ScrollView></View>;
}

const styles = StyleSheet.create({
  sidebarFrame: { width: 240, minWidth: 240, maxWidth: 240, flexBasis: 240, flexGrow: 0, flexShrink: 0, alignSelf: 'stretch', backgroundColor: colors.bg2, borderRightColor: colors.linea, borderRightWidth: 1 },
  webHeader: { height: 76, backgroundColor: colors.bosqueProfundo, borderBottomColor: colors.bosque, borderBottomWidth: 1, paddingHorizontal: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandMotto: { color: '#A6C5B3', fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.3, marginLeft: 16 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 9 }, logoMark: { width: 34, height: 34, borderRadius: 0, backgroundColor: colors.verde, alignItems: 'center', justifyContent: 'center' }, brand: { color: '#FFFFFF', fontFamily: fonts.title, fontSize: 25, letterSpacing: -1 },
  roleBadge: { borderRadius: 0, backgroundColor: colors.vdim, paddingHorizontal: 14, paddingVertical: 9 }, roleText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: .7 },
  sidebar: { flex: 1, width: '100%', backgroundColor: colors.bg2 }, sidebarContent: { flexGrow: 1, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 14 },
  workspace: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 8, marginBottom: 20 }, workspaceIcon: { width: 30, height: 30, borderRadius: 0, backgroundColor: '#123F2D', alignItems: 'center', justifyContent: 'center' }, workspaceCopy: { flex: 1 }, workspaceEyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: .7 }, workspaceName: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18, marginTop: 2 },
  sectionLabel: { color: colors.txt3, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1, marginLeft: 12, marginBottom: 10 }, navList: { gap: 5, marginBottom: 24 }, navItem: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, paddingHorizontal: 7 }, navItemActive: { backgroundColor: colors.vdim }, navIcon: { width: 33, height: 33, borderRadius: 0, alignItems: 'center', justifyContent: 'center' }, navIconActive: { backgroundColor: colors.bg2 }, navText: { flex: 1, color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20 }, navTextActive: { color: colors.txt, fontFamily: fonts.bodyBold }, activeDot: { width: 6, height: 6, borderRadius: 0, backgroundColor: colors.verde },
  quickList: { gap: 3, marginBottom: 18 }, quickItem: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, paddingHorizontal: 12 }, quickText: { flex: 1, color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  sidebarCta: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, backgroundColor: '#DDF56A', padding: 12 }, ctaIcon: { width: 37, height: 37, borderRadius: 0, backgroundColor: 'rgba(255,255,255,.55)', alignItems: 'center', justifyContent: 'center' }, ctaCopy: { flex: 1 }, ctaEyebrow: { color: '#5B6B29', fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: .7 }, ctaTitle: { color: '#123F2D', fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19, marginTop: 3 }, sidebarSpacer: { flex: 1, minHeight: 18 },
  statusCard: { borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 12 }, statusHead: { flexDirection: 'row', alignItems: 'center', gap: 10 }, statusIcon: { width: 34, height: 34, borderRadius: 0, backgroundColor: '#FFF1C9', alignItems: 'center', justifyContent: 'center' }, statusIconVerified: { backgroundColor: colors.verde }, statusCopy: { flex: 1 }, statusTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18 }, statusText: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, lineHeight: 15, marginTop: 3 }, completionRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }, completionLabel: { color: colors.txt3, fontFamily: fonts.bodyMedium, fontSize: 11 }, completionValue: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 11 }, completionTrack: { height: 4, borderRadius: 0, backgroundColor: colors.bg3, overflow: 'hidden', marginTop: 7 }, completionFill: { height: '100%', borderRadius: 0, backgroundColor: colors.verde },
  settings: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, settingsText: { color: colors.txt3, fontFamily: fonts.bodyMedium, fontSize: 12 },
  mobileBar: { backgroundColor: colors.bg2, borderTopColor: colors.linea, height: 72, paddingTop: 8, paddingBottom: 8 }, mobileItem: {}, mobileLabel: { fontFamily: fonts.bodySemiBold, fontSize: 10 },
});
