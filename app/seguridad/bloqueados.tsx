import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { colors, fonts } from '../../constants/theme';
import { BlockedAccount, loadBlocked, unblockAccount } from '../../lib/bloqueos';
import { useAuthStore } from '../../store/useAuthStore';
import { useSocialStore } from '../../store/useSocialStore';

export default function BlockedAccountsScreen() {
  const router = useRouter();
  const profile = useAuthStore((state) => state.perfil);
  const demo = !profile || profile.respuestas.demo === 'true';
  const reloadFeed = useSocialStore((state) => state.load);
  const [items, setItems] = useState<BlockedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const refresh = useCallback(async () => {
    if (demo) { setLoading(false); return; }
    setLoading(true);
    try { setItems(await loadBlocked()); setError(''); }
    catch { setError('No pudimos cargar tus cuentas bloqueadas. Revisa tu conexión.'); }
    finally { setLoading(false); }
  }, [demo]);

  useEffect(() => { refresh(); }, [refresh]);

  async function unblock(item: BlockedAccount) {
    if (busyId) return;
    setBusyId(item.id); setError('');
    try {
      await unblockAccount(item.id);
      setItems((current) => current.filter((row) => row.id !== item.id));
      reloadFeed();
    } catch { setError('No pudimos desbloquear esta cuenta. Inténtalo nuevamente.'); }
    finally { setBusyId(''); }
  }

  return <Screen>
    <ScrollView contentContainerStyle={styles.page}>
      <Button label="Volver" variant="ghost" onPress={() => router.canGoBack() ? router.back() : router.replace('/perfil')} />
      <Text style={styles.title}>Cuentas bloqueadas</Text>
      <Text style={styles.copy}>Mientras una cuenta esté bloqueada, ninguna de las dos ve las publicaciones ni los comentarios de la otra, no pueden seguirse ni comentarse. La cuenta bloqueada no recibe aviso.</Text>
      <Card style={styles.card}>
        {demo ? <Text style={styles.copy}>Inicia sesión con una cuenta real para bloquear o desbloquear cuentas.</Text>
          : loading ? <Text style={styles.copy}>Cargando…</Text>
          : !items.length && !error ? <Text style={styles.copy}>No has bloqueado ninguna cuenta. Puedes hacerlo desde el ícono <Ionicons name="ban-outline" size={14} color={colors.txt2} /> de una publicación o con “Bloquear” en un comentario.</Text>
          : items.map((item) => <View key={item.id} style={styles.row}>
            <View style={styles.rowCopy}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>{item.handle ? `${item.handle} · ` : ''}Bloqueada el {item.since}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={'Desbloquear a ' + item.name} disabled={!!busyId} onPress={() => unblock(item)}
              style={({ pressed }) => [styles.unblock, !!busyId && styles.disabled, pressed && styles.pressed]}>
              <Text style={styles.unblockText}>{busyId === item.id ? 'Desbloqueando…' : 'Desbloquear'}</Text>
            </Pressable>
          </View>)}
        {error ? <Text accessibilityRole="alert" style={[styles.copy, { color: colors.rojo }]}>{error}</Text> : null}
      </Card>
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 18, paddingBottom: 44, gap: 14 },
  card: { gap: 4 },
  title: { color: colors.txt, fontFamily: fonts.title, fontSize: 28 },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.linea, paddingVertical: 8 },
  rowCopy: { flex: 1, minWidth: 0 },
  name: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 14 },
  meta: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  unblock: { minHeight: 40, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.linea },
  unblockText: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
