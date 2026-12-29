import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authFormStyles as styles } from '../../components/auth/authFormStyles';
import { colors } from '../../constants/theme';
import { accountError } from '../../lib/account';
import { MIN_PASSWORD_LENGTH, passwordProblem, setNewPassword } from '../../lib/passwordRecovery';
import { clearLocalSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';

type Status = 'checking' | 'ready' | 'invalid' | 'done';

export default function NewPasswordScreen() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    // The recovery link has already opened a session in /auth/callback.
    supabase.auth.getSession()
      .then(({ data }) => { if (active) setStatus(data.session ? 'ready' : 'invalid'); })
      .catch(() => { if (active) setStatus('invalid'); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (saving) return;
    const problem = passwordProblem(password, confirm);
    if (problem) { setError(problem); return; }
    setError(''); setSaving(true);
    try {
      await setNewPassword(password);
      clearLocalSession();
      setPassword(''); setConfirm('');
      setStatus('done');
    } catch (saveError) {
      const { code } = (saveError ?? {}) as { code?: string };
      setError(code === 'same_password' ? 'La contraseña nueva debe ser distinta de la anterior.' : accountError(saveError));
    } finally { setSaving(false); }
  }

  const secureInput = (value: string, onChange: (text: string) => void, label: string) => <View style={styles.inputWrap}>
    <Ionicons name="lock-closed-outline" color={colors.txt3} size={18} />
    <TextInput accessibilityLabel={label} value={value} onChangeText={(text) => { onChange(text); setError(''); }} placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`} placeholderTextColor={colors.txt3} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" style={styles.input} />
    <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} onPress={() => setShow((current) => !current)}><Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} color={colors.txt3} size={19} /></Pressable>
  </View>;

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
    <View style={styles.card}>
      <Text style={styles.eyebrow}>RECUPERAR ACCESO</Text>
      {status === 'checking' ? <View style={{ paddingVertical: 30, alignItems: 'center' }}><ActivityIndicator color={colors.verde} /></View> : null}
      {status === 'invalid' ? <>
        <Text style={styles.title}>El enlace no es válido</Text>
        <Text style={styles.subtitle}>El enlace venció o ya se usó. Pide uno nuevo para crear tu contraseña.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/auth/recuperar')} style={styles.primary}><Text style={styles.primaryText}>Pedir un enlace nuevo</Text><Ionicons name="arrow-forward" color="#FFFFFF" size={18} /></Pressable>
      </> : null}
      {status === 'ready' ? <>
        <Text style={styles.title}>Crea una contraseña nueva</Text>
        <Text style={styles.subtitle}>Al guardarla se cerrará la sesión en todos tus dispositivos y entrarás con la contraseña nueva.</Text>
        <Text style={styles.label}>Contraseña nueva</Text>
        {secureInput(password, setPassword, 'Contraseña nueva')}
        <Text style={styles.label}>Confirmar contraseña</Text>
        {secureInput(confirm, setConfirm, 'Confirmar contraseña')}
        {error ? <View style={styles.error}><Ionicons name="alert-circle-outline" color={colors.rojo} size={18} /><Text style={styles.errorText}>{error}</Text></View> : null}
        <Pressable accessibilityRole="button" disabled={saving} onPress={save} style={[styles.primary, saving && styles.disabled]}><Text style={styles.primaryText}>{saving ? 'Guardando…' : 'Guardar contraseña'}</Text><Ionicons name="checkmark" color="#FFFFFF" size={18} /></Pressable>
      </> : null}
      {status === 'done' ? <>
        <Text style={styles.title}>Contraseña actualizada</Text>
        <View style={styles.notice}><Ionicons name="checkmark-circle-outline" color={colors.verde} size={20} /><Text style={styles.noticeText}>Ya puedes iniciar sesión con tu contraseña nueva.</Text></View>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/auth/login')} style={styles.primary}><Text style={styles.primaryText}>Iniciar sesión</Text><Ionicons name="arrow-forward" color="#FFFFFF" size={18} /></Pressable>
      </> : null}
    </View>
  </ScrollView></SafeAreaView>;
}
