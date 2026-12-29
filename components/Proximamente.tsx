import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../constants/theme';

/** Pantalla honesta para funciones que todavía no existen en cuentas reales. */
export function Proximamente({ title, copy, icon = 'time-outline', back = '/' }: { title: string; copy: string; icon?: keyof typeof Ionicons.glyphMap; back?: string }) {
  const router = useRouter();
  return <SafeAreaView style={styles.safe}>
    <View style={styles.box}>
      <View style={styles.icon}><Ionicons name={icon} color={colors.verde} size={28} /></View>
      <Text style={styles.tag}>PRÓXIMAMENTE</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.copy}>{copy}</Text>
      <Pressable accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace(back as never)} style={styles.btn}><Text style={styles.btnText}>Volver</Text></Pressable>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 460, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 28 },
  icon: { width: 56, height: 56, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' },
  tag: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1 },
  title: { color: colors.txt, fontFamily: fonts.title, fontSize: 22, textAlign: 'center' },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  btn: { marginTop: 8, height: 40, paddingHorizontal: 20, backgroundColor: colors.verde, justifyContent: 'center' },
  btnText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 12 },
});
