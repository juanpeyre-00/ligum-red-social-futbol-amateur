import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../../constants/theme';
import {
  cerrarReporte, esAdmin, loadObjetivo, loadReportes, Objetivo, ocultarComentario, ocultarPublicacion, Reporte, suspenderPerfil, verificarPerfil,
} from '../../lib/moderacion';
import { useAuthStore } from '../../store/useAuthStore';

const TIPO: Record<string, string> = { publicacion: 'Publicación', comentario: 'Comentario', perfil: 'Cuenta', verificacion: 'Solicitud de verificación' };

export default function ModeracionScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [filtro, setFiltro] = useState<'abiertos' | 'todos'>('abiertos');
  const [items, setItems] = useState<Reporte[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { if (isAuthenticated) esAdmin().then(setAdmin).catch(() => setAdmin(false)); }, [isAuthenticated]);
  const reload = useCallback(() => {
    setError('');
    loadReportes(filtro).then(setItems).catch(() => { setItems([]); setError('No pudimos cargar los reportes.'); });
  }, [filtro]);
  useEffect(() => { if (admin) reload(); }, [admin, reload]);

  if (!isAuthenticated) return <Redirect href="/auth/login" />;
  if (admin === false) return <Redirect href="/" />;

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={() => router.canGoBack() ? router.back() : router.replace('/perfil')} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={21} /></Pressable>
      <View style={styles.grow}><Text style={styles.title}>Moderación</Text><Text style={styles.meta}>Solo visible para administradores</Text></View>
    </View>
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.tabs}>{(['abiertos', 'todos'] as const).map((f) => <Pressable key={f} accessibilityRole="tab" accessibilityState={{ selected: filtro === f }} onPress={() => setFiltro(f)} style={[styles.tab, filtro === f && styles.tabOn]}><Text style={[styles.tabText, filtro === f && styles.tabTextOn]}>{f === 'abiertos' ? 'Abiertos' : 'Todos'}</Text></Pressable>)}</View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {admin === null || items === null ? <ActivityIndicator color={colors.verde} /> : items.length === 0 ? <Text style={styles.meta}>No hay reportes {filtro === 'abiertos' ? 'abiertos' : ''}. 🎉</Text> : items.map((r) => <ReporteCard key={r.id} reporte={r} onDone={reload} />)}
    </ScrollView>
  </SafeAreaView>;
}

function ReporteCard({ reporte, onDone }: { reporte: Reporte; onDone: () => void }) {
  const [obj, setObj] = useState<Objetivo | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(() => { loadObjetivo(reporte).then(setObj).catch(() => setObj(null)); }, [reporte]);
  useEffect(refresh, [refresh]);

  async function run(action: () => Promise<void>, close?: 'accion_tomada' | 'descartado' | 'revisado') {
    if (busy) return;
    setBusy(true); setError('');
    try { await action(); if (close) { await cerrarReporte(reporte.id, close); onDone(); } else refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos completar la acción.'); }
    finally { setBusy(false); }
  }
  const abierto = reporte.estado === 'abierto';

  return <View style={styles.card}>
    <View style={styles.row}><Text style={styles.badge}>{TIPO[reporte.tipo] ?? reporte.tipo}</Text><Text style={styles.meta}>{reporte.cuando} · por {reporte.reportante}{abierto ? '' : ` · ${reporte.estado.replace('_', ' ')}`}</Text></View>
    <Text style={styles.motivo}>{reporte.motivo}</Text>
    {reporte.detalle ? <Text selectable style={styles.detalle}>{reporte.detalle}</Text> : null}
    {reporte.referencia ? <Text selectable style={styles.meta}>Referencia: {reporte.referencia}</Text> : null}
    <View style={styles.target}>
      {obj === undefined ? <Text style={styles.meta}>Cargando contenido…</Text> : obj === null ? <Text style={styles.meta}>El contenido ya no existe.</Text>
        : obj.kind === 'perfil' ? <>
          <Text style={styles.targetTitle}>{obj.nombre} · {obj.rol === 'liga' ? 'Liga' : 'Equipo'}</Text>
          <Text style={styles.meta}>{obj.verificado ? 'Verificada' : 'Sin verificar'} · {obj.suspendido ? 'Suspendida' : 'Activa'}</Text>
          <View style={styles.actions}>
            <Action label={obj.verificado ? 'Quitar verificación' : 'Verificar cuenta'} disabled={busy} onPress={() => run(() => verificarPerfil(obj.id, !obj.verificado), reporte.tipo === 'verificacion' && !obj.verificado && abierto ? 'accion_tomada' : undefined)} />
            <Action label={obj.suspendido ? 'Reactivar cuenta' : 'Suspender cuenta'} danger={!obj.suspendido} disabled={busy} onPress={() => run(() => suspenderPerfil(obj.id, !obj.suspendido))} />
          </View>
        </> : <>
          <Text style={styles.targetTitle}>{obj.autor || 'Autor'} escribió:</Text>
          <Text selectable style={styles.detalle}>“{obj.texto}”</Text>
          <Text style={styles.meta}>{obj.oculta ? 'Oculto para la comunidad' : 'Visible'}</Text>
          <View style={styles.actions}>
            <Action label={obj.oculta ? 'Volver a mostrar' : 'Ocultar'} danger={!obj.oculta} disabled={busy} onPress={() => run(() => (obj.kind === 'publicacion' ? ocultarPublicacion : ocultarComentario)(obj.id, !obj.oculta), !obj.oculta && abierto ? 'accion_tomada' : undefined)} />
            <Action label="Suspender al autor" danger disabled={busy} onPress={() => run(() => suspenderPerfil(obj.autorId, true))} />
          </View>
        </>}
    </View>
    {abierto ? <View style={styles.actions}>
      <Action label="Marcar revisado" disabled={busy} onPress={() => run(async () => undefined, 'revisado')} />
      <Action label="Descartar" disabled={busy} onPress={() => run(async () => undefined, 'descartado')} />
    </View> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </View>;
}

function Action({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, danger && styles.actionDanger, disabled && { opacity: 0.5 }]}><Text style={[styles.actionText, danger && styles.actionTextDanger]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg }, grow: { flex: 1 },
  header: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.linea, backgroundColor: colors.bg2 },
  back: { width: 38, height: 38, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 17 }, meta: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11 },
  page: { width: '100%', maxWidth: 820, alignSelf: 'center', padding: 16, gap: 12, paddingBottom: 80 },
  tabs: { flexDirection: 'row', gap: 6 }, tab: { borderWidth: 1, borderColor: colors.linea, paddingHorizontal: 14, paddingVertical: 8 }, tabOn: { backgroundColor: colors.verde, borderColor: colors.verde },
  tabText: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 }, tabTextOn: { color: '#FFFFFF' },
  card: { borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 14, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  badge: { backgroundColor: colors.vdim, color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, paddingHorizontal: 8, paddingVertical: 4 },
  motivo: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 14 }, detalle: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  target: { borderLeftWidth: 3, borderLeftColor: colors.linea, paddingLeft: 10, gap: 4 }, targetTitle: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 13 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  action: { borderWidth: 1, borderColor: colors.linea, paddingHorizontal: 12, paddingVertical: 8 }, actionText: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 },
  actionDanger: { borderColor: colors.rojo }, actionTextDanger: { color: colors.rojo },
  error: { color: colors.rojo, fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
