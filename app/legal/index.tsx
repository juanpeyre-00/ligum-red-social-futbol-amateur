import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable } from 'react-native';
import { colors, fonts } from '../../constants/theme';

const protections = [
  { icon: 'person-circle-outline' as const, title: 'Identidad y representación', copy: 'El código de correo confirma acceso al buzón. La verificación de identidad y representación está pendiente de habilitación.' },
  { icon: 'lock-closed-outline' as const, title: 'Acceso mínimo', copy: 'Cada equipo y liga puede consultar únicamente la información necesaria para administrar su propia cuenta.' },
  { icon: 'flag-outline' as const, title: 'Denuncias y antifraude', copy: 'Reporta una liga, cuenta o publicación sospechosa. El reporte queda disponible para revisión privada de administradores de Ligum.' },
  { icon: 'people-outline' as const, title: 'Protección de menores', copy: 'Los datos de menores no deben exponerse públicamente y requieren controles reforzados del adulto responsable.' },
];

const documents = [
  { key: 'terminos', title: 'Términos de uso', status: 'Borrador', copy: 'Qué puedes hacer en Ligum, cómo funcionan las cuentas, los pagos y las sanciones.' },
  { key: 'privacidad', title: 'Política de privacidad', status: 'Borrador', copy: 'Qué datos guardamos, para qué, con quién los compartimos y cómo ejercer tus derechos.' },
  { key: 'normas', title: 'Normas de convivencia', status: 'Base activa', copy: 'Respeto, información verdadera, protección de menores y cómo evitar estafas.' },
];

export default function LegalCenterScreen() {
  const router = useRouter();
  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}><Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={21} /></Pressable><Text style={styles.headerTitle}>Confianza y protección</Text><View style={styles.headerSpace} /></View>
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.hero}><View style={styles.heroIcon}><Ionicons name="shield-checkmark" color="#FFFFFF" size={28} /></View><Text style={styles.kicker}>CENTRO DE CONFIANZA</Text><Text style={styles.title}>Seguridad entendible, no escondida.</Text><Text style={styles.copy}>Aquí podrás conocer cómo Ligum protege a equipos y organizadores. Los documentos contractuales están siendo preparados para revisión profesional antes de recibir usuarios reales.</Text></View>

      <Text style={styles.sectionTitle}>Protecciones de la plataforma</Text>
      <View style={styles.grid}>{protections.map((item) => <View key={item.title} style={styles.card}><View style={styles.cardIcon}><Ionicons name={item.icon} color={colors.verde} size={21} /></View><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.cardCopy}>{item.copy}</Text></View>)}</View>

      <Text style={styles.sectionTitle}>Documentos y reglas</Text>
      <View style={styles.documentList}>{documents.map((item) => <Pressable key={item.title} accessibilityRole="button" onPress={() => router.push(`/legal/${item.key}` as any)} style={styles.document}><View style={styles.documentTop}><Text style={styles.documentTitle}>{item.title}</Text><View style={[styles.status, item.status === 'Base activa' && styles.statusActive]}><Text style={[styles.statusText, item.status === 'Base activa' && styles.statusTextActive]}>{item.status}</Text></View></View><Text style={styles.documentCopy}>{item.copy}</Text><Text style={{ color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 13, marginTop: 8 }}>Leer completo →</Text></Pressable>)}</View>

      <View style={styles.warning}><Ionicons name="information-circle-outline" color="#8A5A00" size={20} /><View style={styles.warningCopy}><Text style={styles.warningTitle}>Publicación responsable</Text><Text style={styles.warningText}>Antes del lanzamiento completaremos la razón social, proveedores, plazos de conservación, pagos y canales formales. Los textos serán revisados por un abogado en Chile.</Text></View></View>

      <Pressable accessibilityRole="button" onPress={() => router.push('/seguridad/reportar')} style={({ pressed }) => [styles.contact, { opacity: pressed ? 0.75 : 1 }]}>
        <Ionicons name="flag-outline" color={colors.verde} size={20} />
        <View><Text style={styles.contactTitle}>Reportar fraude, suplantación o abuso</Text><Text style={styles.contactCopy}>Disponible para equipos y organizadores con sesión iniciada.</Text></View>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/seguridad/reportar', params: { privacy: '1' } })} style={({ pressed }) => [styles.contact, { opacity: pressed ? 0.75 : 1 }]}>
        <Ionicons name="lock-closed-outline" color={colors.verde} size={20} />
        <View><Text style={styles.contactTitle}>Ejercer mis derechos de privacidad</Text><Text style={styles.contactCopy}>Envía una solicitud privada sobre los datos de tu cuenta.</Text></View>
      </Pressable>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg }, header: { height: 62, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.linea, backgroundColor: colors.bg2, paddingHorizontal: 14 }, back: { width: 38, height: 38, borderRadius: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg3 }, headerTitle: { flex: 1, color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 17, textAlign: 'center' }, headerSpace: { width: 38 }, page: { width: '100%', maxWidth: 900, alignSelf: 'center', padding: 18, paddingBottom: 60 }, hero: { borderRadius: 0, backgroundColor: '#123F2D', padding: 25 }, heroIcon: { width: 52, height: 52, borderRadius: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.verde }, kicker: { color: '#9FE0BF', fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, marginTop: 20 }, title: { maxWidth: 590, color: '#FFFFFF', fontFamily: fonts.title, fontSize: 34, lineHeight: 46, marginTop: 5 }, copy: { maxWidth: 650, color: '#C5D8CD', fontFamily: fonts.body, fontSize: 11, lineHeight: 18, marginTop: 9 }, sectionTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 18, marginTop: 26, marginBottom: 11 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, card: { flexGrow: 1, flexBasis: 300, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 16 }, cardIcon: { width: 40, height: 40, borderRadius: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.vdim }, cardTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 11, marginTop: 12 }, cardCopy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 15, marginTop: 5 }, documentList: { gap: 9 }, document: { borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 15 }, documentTop: { flexDirection: 'row', alignItems: 'center', gap: 10 }, documentTitle: { flex: 1, color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 11 }, documentCopy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 15, marginTop: 6 }, status: { borderRadius: 0, backgroundColor: '#FFF1C9', paddingHorizontal: 8, paddingVertical: 5 }, statusActive: { backgroundColor: colors.vdim }, statusText: { color: '#8A5A00', fontFamily: fonts.bodyBold, fontSize: 10 }, statusTextActive: { color: colors.verde }, warning: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 0, backgroundColor: '#FFF8E7', padding: 15, marginTop: 18 }, warningCopy: { flex: 1 }, warningTitle: { color: '#6E4900', fontFamily: fonts.bodyBold, fontSize: 10 }, warningText: { color: '#7C6638', fontFamily: fonts.body, fontSize: 11, lineHeight: 15, marginTop: 3 }, contact: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, borderWidth: 1, borderColor: '#B9DBC7', backgroundColor: '#F3FAF6', padding: 15, marginTop: 10 }, contactTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 10 }, contactCopy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, marginTop: 2 },
});
