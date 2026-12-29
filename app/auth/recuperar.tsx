import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authFormStyles as styles } from '../../components/auth/authFormStyles';
import { colors } from '../../constants/theme';
import { accountError } from '../../lib/account';
import { requestPasswordReset, validEmail } from '../../lib/passwordRecovery';

export default function RecoverPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function send() {
    if (sending) return;
    if (!validEmail(email)) { setError('Ingresa un correo electrónico válido.'); return; }
    setError(''); setSending(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (sendError) {
      // Rate limits and connection problems are shown; nothing reveals whether the address has an account.
      const { status, code } = (sendError ?? {}) as { status?: number; code?: string };
      if (status === 429 || code?.includes('rate_limit')) setError(accountError(sendError));
      else if (sendError instanceof Error && /fetch|network/i.test(sendError.message)) setError(accountError(sendError));
      else setSent(true);
    } finally { setSending(false); }
  }

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel="Volver a iniciar sesión" onPress={() => router.replace('/auth/login')} style={styles.back}>
        <Ionicons name="chevron-back" color={colors.txt} size={18} /><Text style={styles.backText}>Iniciar sesión</Text>
      </Pressable>
      <Text style={styles.eyebrow}>RECUPERAR ACCESO</Text>
      <Text style={styles.title}>{sent ? 'Revisa tu correo' : '¿Olvidaste tu contraseña?'}</Text>
      {sent ? <>
        <View style={styles.notice}><Ionicons name="mail-open-outline" color={colors.verde} size={20} /><Text style={styles.noticeText}>Si existe una cuenta con {email.trim()}, te enviamos un enlace para crear una contraseña nueva. Puede tardar unos minutos; revisa también la carpeta de spam.</Text></View>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/auth/login')} style={styles.primary}><Text style={styles.primaryText}>Volver a iniciar sesión</Text><Ionicons name="arrow-forward" color="#FFFFFF" size={18} /></Pressable>
        <Pressable accessibilityRole="button" onPress={() => { setSent(false); setError(''); }} style={styles.secondary}><Text style={styles.link}>Usar otro correo</Text></Pressable>
      </> : <>
        <Text style={styles.subtitle}>Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.</Text>
        <Text style={styles.label}>Correo electrónico</Text>
        <View style={styles.inputWrap}><Ionicons name="mail-outline" color={colors.txt3} size={18} /><TextInput accessibilityLabel="Correo electrónico" value={email} onChangeText={(value) => { setEmail(value); setError(''); }} onSubmitEditing={send} placeholder="tu@correo.cl" placeholderTextColor={colors.txt3} autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={styles.input} /></View>
        {error ? <View style={styles.error}><Ionicons name="alert-circle-outline" color={colors.rojo} size={18} /><Text style={styles.errorText}>{error}</Text></View> : null}
        <Pressable accessibilityRole="button" disabled={sending} onPress={send} style={[styles.primary, sending && styles.disabled]}><Text style={styles.primaryText}>{sending ? 'Enviando…' : 'Enviar enlace'}</Text><Ionicons name="arrow-forward" color="#FFFFFF" size={18} /></Pressable>
      </>}
    </View>
  </ScrollView></SafeAreaView>;
}
