import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../../constants/theme';
import { LEGAL_DOCS } from '../../lib/legalDocs';

function Inline({ text, style }: { text: string; style?: any }) {
  const parts: any[] = [];
  const re = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) parts.push(<Text key={i++} style={styles.bold}>{tok.slice(2, -2)}</Text>);
    else {
      const [, label, url] = tok.match(/\[([^\]]+)\]\(([^)]+)\)/) || [];
      parts.push(<Text key={i++} style={styles.link} onPress={() => Linking.openURL(url)}>{label}</Text>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <Text style={style}>{parts}</Text>;
}

export default function LegalDocScreen() {
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const item = LEGAL_DOCS[String(doc)];
  const lines = (item?.body || '').split('\n');
  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/auth/login'))} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={21} /></Pressable>
      <Text style={styles.headerTitle} numberOfLines={1}>{item?.title || 'Documento'}</Text>
      <View style={styles.back} />
    </View>
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.sheet}>
        {item?.draft ? <View style={styles.notice}><Ionicons name="information-circle-outline" color="#8A5A00" size={18} /><Text style={styles.noticeText}>Versión inicial en revisión. Puede cambiar antes del lanzamiento oficial.</Text></View> : null}
        {!item ? <Text style={styles.p}>No encontramos este documento.</Text> : lines.map((raw, idx) => {
          const line = raw.trimEnd();
          if (!line.trim()) return null;
          if (line.startsWith('# ')) return <Text key={idx} style={styles.h1}>{line.slice(2)}</Text>;
          if (line.startsWith('## ')) return <Text key={idx} style={styles.h2}>{line.slice(3)}</Text>;
          if (/^[-*] /.test(line)) return <View key={idx} style={styles.li}><Text style={styles.dot}>•</Text><Inline text={line.slice(2)} style={styles.liText} /></View>;
          const num = line.match(/^(\d+)\. (.*)/);
          if (num) return <View key={idx} style={styles.li}><Text style={styles.dot}>{num[1]}.</Text><Inline text={num[2]} style={styles.liText} /></View>;
          return <Inline key={idx} text={line} style={styles.p} />;
        })}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { height: 62, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.linea, backgroundColor: colors.bg2, paddingHorizontal: 14 },
  back: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 15 },
  page: { padding: 16, alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 760, gap: 10 },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#FFF4D6', padding: 12 },
  noticeText: { flex: 1, color: '#6B4700', fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  h1: { color: colors.txt, fontFamily: fonts.title, fontSize: 26, lineHeight: 32, marginTop: 6 },
  h2: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 17, marginTop: 14 },
  p: { color: colors.txt2, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 22 },
  li: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
  dot: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 14.5, lineHeight: 22 },
  liText: { flex: 1, color: colors.txt2, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 22 },
  bold: { fontFamily: fonts.bodyBold, color: colors.txt },
  link: { color: colors.verde, textDecorationLine: 'underline' },
});
