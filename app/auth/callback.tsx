import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing } from '../../constants/theme';
import { isRecoveryUrl } from '../../lib/passwordRecovery';
import { createSessionFromUrl } from '../../lib/socialAuth';
import { useAuthStore } from '../../store/useAuthStore';
import { loadAccount, accountError } from '../../lib/account';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const loginSocial = useAuthStore((state) => state.loginSocial);
  const [message, setMessage] = useState('Confirmando tu acceso…');
  const [failed, setFailed] = useState(false);
  // On web the link is the page address; in the native app it arrives as a deep link.
  const nativeUrl = Linking.useLinkingURL();
  const url = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : nativeUrl;

  useEffect(() => {
    let active = true;
    if (Platform.OS !== 'web' && !url) return () => { active = false; };
    async function complete() {
      try {
        if (url && /[?&#](code|access_token|error)=/.test(url)) {
          await createSessionFromUrl(url);
        }
        if (!active) return;
        if (isRecoveryUrl(url)) { router.replace('/auth/nueva-clave'); return; }
        const { profile } = await loadAccount();
        if (!profile) { router.replace('/auth/registro'); return; }
        useAuthStore.getState().completarRegistro(profile);
        router.replace('/');
      } catch (error) {
        if (!active) return;
        setFailed(true);
        const expiredLink = isRecoveryUrl(url) || /error_code=otp_expired/.test(url ?? '');
        setMessage(expiredLink ? 'El enlace venció o ya se usó. Si querías recuperar tu contraseña, pide uno nuevo desde “¿La olvidaste?”.' : accountError(error));
      }
    }
    complete();
    return () => { active = false; };
  }, [loginSocial, router, url]);

  return <SafeAreaView style={styles.safe}><View style={styles.card}><View style={[styles.icon, failed && styles.iconFailed]}>{failed ? <Ionicons name="close" color={colors.rojo} size={28} /> : <ActivityIndicator color={colors.verde} />}</View><Text style={styles.title}>{failed ? 'No pudimos ingresar' : 'Un momento'}</Text><Text style={styles.message}>{message}</Text></View></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: spacing.lg },
  card: { width: '100%', maxWidth: 390, alignItems: 'center', backgroundColor: colors.card, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, padding: 30 },
  icon: { width: 58, height: 58, borderRadius: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.vdim },
  iconFailed: { backgroundColor: '#3B2225' },
  title: { color: colors.txt, fontFamily: fonts.title, fontSize: 25, marginTop: 16 },
  message: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
});
