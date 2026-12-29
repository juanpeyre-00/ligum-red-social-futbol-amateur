import { StyleSheet } from 'react-native';
import { colors, fonts } from '../../constants/theme';

// Shared look for the small account screens (password recovery and reset).
export const authFormStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg }, scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 480, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 24 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 6, marginBottom: 18 }, backText: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 12 },
  eyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.1 },
  title: { color: colors.txt, fontFamily: fonts.title, fontSize: 30, lineHeight: 37, letterSpacing: -.8, marginTop: 8 },
  subtitle: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 21, marginTop: 10, marginBottom: 22 },
  label: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 11, marginBottom: 8 },
  inputWrap: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, paddingHorizontal: 15, marginBottom: 16 },
  input: { flex: 1, minWidth: 0, height: '100%', color: colors.txt, fontFamily: fonts.body, fontSize: 14, outlineStyle: 'none' } as never,
  notice: { flexDirection: 'row', gap: 10, backgroundColor: '#F1FAF5', borderWidth: 1, borderColor: '#B8DDC8', padding: 14, marginTop: 16, marginBottom: 4 }, noticeText: { flex: 1, color: colors.txt, fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FCECEF', padding: 12, marginBottom: 12 }, errorText: { flex: 1, color: colors.rojo, fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 18 },
  primary: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.verde, marginTop: 16 }, primaryText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.2 },
  disabled: { opacity: .6 }, secondary: { alignItems: 'center', paddingVertical: 16 }, link: { color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
