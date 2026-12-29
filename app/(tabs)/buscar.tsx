import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { LigaItem } from '../../components/liga/LigaItem';
import { Screen } from '../../components/Screen';
import { colors, fonts, radius, spacing } from '../../constants/theme';
import { mockLigas } from '../../lib/mockData';
import { LigaPublica, searchLigas } from '../../lib/ligas';
import { Avatar } from '../../components/ui/Avatar';
import { useAuthStore } from '../../store/useAuthStore';
import { mapsSearchUrl, normalizeLocation } from '../../lib/maps';
const filtros = ['Todos', 'Fútbol 7', 'Fútbol 11', 'Futsal', 'Junior', 'Senior', 'Supersenior', 'Dorado', 'Con cupo'];
function DemoBuscar() { const router = useRouter(); const [query, setQuery] = useState(''); const [filtro, setFiltro] = useState('Todos'); const ligas = useMemo(() => mockLigas.filter((l) => { const search = normalizeLocation(`${l.nombre} ${l.comuna} ${l.cancha}`).includes(normalizeLocation(query)); const filter = filtro === 'Todos' || (filtro === 'Con cupo' ? l.cupos_disponibles > 0 : (l.categoria === filtro || l.formato === filtro)); return search && filter; }), [query, filtro]); return <Screen><FlatList data={ligas} keyExtractor={(item) => item.id} contentContainerStyle={styles.content} renderItem={({ item }) => <LigaItem liga={item} onPress={() => router.push(`/liga/${item.id}`)} />} ListHeaderComponent={<><Text style={styles.eyebrow}>ENCUENTRA TU COMPETENCIA</Text><Text style={styles.title}>Buscar liga</Text><View style={styles.search}><Ionicons name="search" color={colors.txt3} size={19} /><TextInput value={query} onChangeText={setQuery} accessibilityLabel="Comuna, liga o cancha" maxLength={200} placeholder="Comuna, liga o cancha" placeholderTextColor={colors.txt3} style={styles.input} /></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{filtros.map((item) => <Pressable key={item} onPress={() => setFiltro(item)} style={[styles.chip, filtro === item && styles.chipActive]}><Text style={[styles.chipText, filtro === item && styles.chipTextActive]}>{item}</Text></Pressable>)}</ScrollView><Link href={mapsSearchUrl(query.trim() || 'canchas de fútbol')} target="_blank" style={styles.mapTitle}>{query.trim() ? 'Buscar ubicación en Google Maps' : 'Buscar canchas en Google Maps'}</Link><Text style={styles.results}>{ligas.length} ligas encontradas</Text></>} /></Screen>; }
const baseStyles = StyleSheet.create({ content: { padding: spacing.md, paddingBottom: spacing.xxl }, eyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1 }, title: { color: colors.txt, fontFamily: fonts.title, fontSize: 36, marginBottom: spacing.md }, search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea, borderRadius: 0, paddingHorizontal: 14 }, input: { flex: 1, color: colors.txt, fontFamily: fonts.body, fontSize: 14 }, filters: { gap: 8, paddingVertical: 14 }, chip: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 0 }, chipActive: { backgroundColor: colors.verde, borderColor: colors.verde }, chipText: { color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 12 }, chipTextActive: { color: colors.black }, mapTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 16, paddingVertical: 14 }, results: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 12, marginBottom: 10 } });

export default function BuscarScreen() {
  const { isAuthenticated, perfil } = useAuthStore();
  const demo = !isAuthenticated || perfil?.respuestas.demo === 'true';
  return demo ? <DemoBuscar /> : <RealBuscar />;
}

function RealBuscar() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [ligas, setLigas] = useState<LigaPublica[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => {
      searchLigas(query).then((rows) => { if (alive) { setLigas(rows); setError(''); } })
        .catch(() => { if (alive) setError('No pudimos cargar las ligas. Revisa tu conexión.'); })
        .finally(() => { if (alive) setLoading(false); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [query]);
  return <Screen><FlatList data={ligas} keyExtractor={(item) => item.id} contentContainerStyle={styles.content}
    renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => router.push(`/liga/${item.id}`)} style={({ pressed }) => [styles.real, pressed && { opacity: 0.8 }]}>
      <Avatar label={item.nombre} size={44} uri={item.avatarUrl} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.realHead}><Text numberOfLines={1} style={styles.realName}>{item.nombre}</Text>{item.verificado ? <Ionicons name="shield-checkmark" color={colors.verde} size={15} accessibilityLabel="Organizador verificado" /> : null}</View>
        <Text style={styles.realMeta}>{[item.comuna, item.handle].filter(Boolean).join(' · ')}</Text>
        {item.bio ? <Text numberOfLines={2} style={styles.realBio}>{item.bio}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" color={colors.txt3} size={18} />
    </Pressable>}
    ListEmptyComponent={loading ? <Text style={styles.results}>Buscando…</Text> : error ? <Text style={[styles.results, { color: colors.rojo }]}>{error}</Text>
      : <View style={styles.empty}><Ionicons name="trophy-outline" color={colors.verde} size={26} /><Text style={styles.emptyTitle}>{query.trim() ? 'No encontramos ligas con esa búsqueda' : 'Aún no hay ligas publicadas'}</Text><Text style={styles.emptyText}>Ligum está empezando. Cuando una liga cree su cuenta aparecerá aquí y podrás postular con tu equipo.</Text></View>}
    ListHeaderComponent={<><Text style={styles.eyebrow}>ENCUENTRA TU COMPETENCIA</Text><Text style={styles.title}>Buscar liga</Text>
      <View style={styles.search}><Ionicons name="search" color={colors.txt3} size={19} /><TextInput value={query} onChangeText={setQuery} accessibilityLabel="Nombre de la liga o comuna" maxLength={60} placeholder="Nombre de la liga o comuna" placeholderTextColor={colors.txt3} style={styles.input} /></View>
      <Link href={mapsSearchUrl(query.trim() || 'canchas de fútbol')} target="_blank" style={styles.mapTitle}>{query.trim() ? 'Buscar ubicación en Google Maps' : 'Buscar canchas en Google Maps'}</Link>
      {!loading && ligas.length ? <Text style={styles.results}>{ligas.length === 1 ? '1 liga' : `${ligas.length} ligas`}</Text> : null}</>} /></Screen>;
}

const realStyles = StyleSheet.create({
  real: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea, borderLeftWidth: 3, borderLeftColor: colors.verde, padding: 14, marginBottom: 10 },
  realHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  realName: { flexShrink: 1, color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 16 },
  realMeta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  realBio: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, marginTop: 4 },
  empty: { alignItems: 'center', gap: 8, padding: 28, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea },
  emptyTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 15, textAlign: 'center' },
  emptyText: { maxWidth: 420, color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, textAlign: 'center' },
});
const styles = { ...baseStyles, ...realStyles };
