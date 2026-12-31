import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../../constants/theme';
import { enabledSocialProviders, SocialProvider, startSocialAuth } from '../../lib/socialAuth';
import { RolCuenta, useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import { accountError, loadAccount } from '../../lib/account';
import { clearLocalSession } from '../../lib/session';
import { useSocialStore } from '../../store/useSocialStore';

const roleContent = {
  club: { label: 'Equipo', icon: 'shirt-outline' as const, title: 'Entra con tu equipo', copy: 'Administra tu plantel, encuentra ligas y participa en la comunidad.' },
  liga: { label: 'Liga', icon: 'trophy-outline' as const, title: 'Entra como organizador', copy: 'Gestiona competencias, equipos, sedes y fechas desde tu cuenta de liga.' },
};

export default function LoginScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 920;
  const [rol, setRol] = useState<RolCuenta>('club');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [socialLoading, setSocialLoading] = useState<SocialProvider | null>(null);
  // Solo se muestran los botones de los proveedores activados en Supabase.
  const [socialEnabled, setSocialEnabled] = useState<Record<SocialProvider, boolean>>({ google: false, facebook: false });
  useEffect(() => { let active = true; enabledSocialProviders().then((value) => { if (active) setSocialEnabled(value); }); return () => { active = false; }; }, []);
  const socialProviders = ([['google', 'logo-google'], ['facebook', 'logo-facebook']] as const);
  // Los botones se muestran siempre. Si el proveedor aún no está activado en Supabase, al tocarlo se explica y se ofrece el correo.
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((state) => state.login);
  const content = roleContent[rol];

  async function enter() {
    if (loading) return;
    if (!email.trim() || !email.includes('@')) { setError('Ingresa un correo electrónico válido.'); return; }
    if (password.length < 6) { setError('La contraseña debe tener al menos 6 caracteres.'); return; }
    setError(''); setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      const { profile } = await loadAccount();
      if (!profile) { router.replace('/auth/registro'); return; }
      if (profile.rol !== rol) { setError(`Esta cuenta corresponde a ${profile.rol === 'liga' ? 'organizador de liga' : 'equipo'}. Selecciona ese tipo de cuenta.`); return; }
      useAuthStore.getState().completarRegistro(profile);
      router.replace('/');
    } catch (error) { setError(accountError(error)); }
    finally { setLoading(false); }
  }

  function enterDemo() {
    setError('');
    clearLocalSession();
    login(rol === 'liga' ? 'organizador@demo.ligum.cl' : 'equipo@demo.ligum.cl', rol);
    useSocialStore.getState().startDemo();
    router.replace('/');
  }

  async function enterSocial(provider: SocialProvider) {
    setError(''); setSocialLoading(provider);
    try {
      const session = await startSocialAuth(provider, rol);
      // En la app la sesión vuelve aquí; en web la página se redirige a /auth/callback.
      if (session) {
        const { profile } = await loadAccount();
        if (!profile) { router.replace('/auth/registro'); return; }
        useAuthStore.getState().completarRegistro(profile);
        router.replace('/');
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'No fue posible iniciar sesión. Inténtalo nuevamente.');
    } finally { setSocialLoading(null); }
  }

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <View style={[styles.layout, desktop && styles.desktopLayout]}>
      {desktop ? <View style={styles.brandPanel}>
        <View style={styles.brand}><View style={styles.brandMark}><Ionicons name="football" color="#FFFFFF" size={22} /></View><Text style={styles.brandName}>Ligum</Text></View>
        <Text style={styles.heroTitle}>Donde el fútbol amateur se organiza y conecta.</Text>
        <Text style={styles.heroCopy}>Una plataforma para equipos y organizadores de ligas. Cada cuenta tiene herramientas, perfil y experiencia propia.</Text>
        <View style={styles.accountPreview}><Text style={styles.previewLabel}>DOS EXPERIENCIAS, UNA COMUNIDAD</Text>{(['club', 'liga'] as RolCuenta[]).map((item) => <View key={item} style={styles.previewRow}><View style={styles.previewIcon}><Ionicons name={roleContent[item].icon} color="#FFFFFF" size={18} /></View><View><Text style={styles.previewTitle}>{item === 'club' ? 'Cuenta de equipo' : 'Cuenta de organizador'}</Text><Text style={styles.previewCopy}>{item === 'club' ? 'Plantel, postulaciones y búsqueda de ligas' : 'Competencias, sedes y equipos inscritos'}</Text></View></View>)}</View>
      </View> : null}

      <View style={styles.formArea}>
        {!desktop ? <View style={styles.mobileBrand}><View style={styles.mobileMark}><Ionicons name="football" color="#FFFFFF" size={19} /></View><Text style={styles.mobileName}>Ligum</Text></View> : null}
        <View style={styles.card}>
          <View style={styles.authSwitch}><View style={[styles.authSwitchItem, styles.authSwitchActive]}><Text style={styles.authSwitchActiveText}>Iniciar sesión</Text></View><Pressable onPress={() => router.push('/auth/registro')} style={styles.authSwitchItem}><Text style={styles.authSwitchText}>Crear cuenta</Text></Pressable></View>
          <Text style={styles.eyebrow}>ACCESO A LIGUM</Text><Text style={styles.title}>{content.title}</Text><Text style={styles.subtitle}>{content.copy}</Text>

          <Text style={styles.fieldLabel}>Tipo de cuenta</Text>
          <View style={styles.roleSelector}>{(['club', 'liga'] as RolCuenta[]).map((item) => { const active = rol === item; return <Pressable key={item} accessibilityRole="button" onPress={() => { setRol(item); setError(''); }} style={[styles.roleButton, active && styles.roleButtonActive]}><View style={[styles.roleIcon, active && styles.roleIconActive]}><Ionicons name={roleContent[item].icon} color={active ? '#FFFFFF' : colors.txt2} size={18} /></View><View style={styles.roleTextWrap}><Text style={[styles.roleTitle, active && styles.roleTitleActive]}>{item === 'club' ? 'Equipo' : 'Organizador de liga'}</Text><Text style={styles.roleHint}>{item === 'club' ? 'Capitán o delegado' : 'Dueño o administrador'}</Text></View>{active ? <Ionicons name="checkmark-circle" color={colors.verde} size={18} /> : null}</Pressable>; })}</View>

          <><View style={styles.socialRow}>{socialProviders.map(([provider, icon]) => <Pressable key={provider} accessibilityLabel={`Continuar con ${provider === 'google' ? 'Google' : 'Facebook'}`} accessibilityRole="button" disabled={socialLoading !== null} onPress={() => enterSocial(provider)} style={styles.socialButton}>{socialLoading === provider ? <ActivityIndicator color={colors.txt} /> : <><Ionicons name={icon as keyof typeof Ionicons.glyphMap} color={colors.txt} size={20} /><Text style={styles.socialText}>{provider === 'google' ? 'Google' : 'Facebook'}{socialEnabled[provider] ? '' : ' · pronto'}</Text></>}</Pressable>)}</View>
          <View style={styles.divider}><View style={styles.line} /><Text style={styles.dividerText}>O CON CORREO</Text><View style={styles.line} /></View></>

          <Text style={styles.fieldLabel}>Correo electrónico</Text><View style={styles.inputWrap}><Ionicons name="mail-outline" color={colors.txt3} size={18} /><TextInput value={email} onChangeText={setEmail} placeholder={rol === 'liga' ? 'organizador@liga.cl' : 'capitan@equipo.cl'} placeholderTextColor={colors.txt3} autoCapitalize="none" keyboardType="email-address" style={styles.input} /></View>
          <View style={styles.passwordLabel}><Text style={styles.fieldLabel}>Contraseña</Text><Pressable accessibilityRole="link" onPress={() => router.push('/auth/recuperar')}><Text style={styles.forgot}>¿La olvidaste?</Text></Pressable></View><View style={styles.inputWrap}><Ionicons name="lock-closed-outline" color={colors.txt3} size={18} /><TextInput value={password} onChangeText={setPassword} placeholder="Mínimo 6 caracteres" placeholderTextColor={colors.txt3} secureTextEntry={!showPassword} style={styles.input} /><Pressable onPress={() => setShowPassword((current) => !current)}><Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} color={colors.txt3} size={19} /></Pressable></View>
          {error ? <View style={styles.error}><Ionicons name="alert-circle-outline" color={colors.rojo} size={18} /><Text style={styles.errorText}>{error}</Text></View> : null}
<Pressable accessibilityRole="button" disabled={loading} onPress={enter} style={styles.primary}><Text style={styles.primaryText}>{loading ? 'Comprobando acceso…' : `Entrar a mi cuenta de ${rol === 'liga' ? 'liga' : 'equipo'}`}</Text><Ionicons name="arrow-forward" color="#FFFFFF" size={18} /></Pressable>
          <Pressable accessibilityRole="button" onPress={enterDemo} style={styles.demo}><View style={styles.demoIcon}><Ionicons name="play" color={colors.verde} size={13} /></View><View style={styles.demoCopy}><Text style={styles.demoTitle}>Ver demo como {rol === 'liga' ? 'organizador' : 'equipo'}</Text><Text style={styles.demoText}>No necesitas correo ni contraseña</Text></View><Ionicons name="chevron-forward" color={colors.verde} size={18} /></Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push('/legal')} style={{ marginTop: 18, paddingVertical: 8 }}>
            <Text style={styles.forgot}>Privacidad, normas y seguridad</Text>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push('/planes')} style={{ paddingVertical: 8 }}>
            <Text style={styles.forgot}>Planes y auspicios</Text>
          </Pressable>
        </View>
      </View>
    </View>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg }, scroll: { flexGrow: 1 }, layout: { flex: 1, padding: 16 },
  desktopLayout: { width: '100%', maxWidth: 1240, alignSelf: 'center', minHeight: 760, flexDirection: 'row', alignItems: 'stretch', padding: 28, gap: 28 },
  brandPanel: { flex: 0.9, maxWidth: 700, backgroundColor: '#123F2D', borderRadius: 0, padding: 40, justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 }, brandMark: { width: 42, height: 42, borderRadius: 0, backgroundColor: colors.verde, alignItems: 'center', justifyContent: 'center' }, brandName: { color: '#FFFFFF', fontFamily: fonts.title, fontSize: 23, letterSpacing: -.5 },
  heroTitle: { maxWidth: 560, color: '#FFFFFF', fontFamily: fonts.title, fontSize: 44, lineHeight: 59, letterSpacing: -1.4, marginTop: 44 },
  heroCopy: { maxWidth: 520, color: '#C4D5CB', fontFamily: fonts.body, fontSize: 15, lineHeight: 24, marginTop: 20 },
  accountPreview: { maxWidth: 520, borderRadius: 0, borderWidth: 1, borderColor: '#32624B', backgroundColor: '#194B37', padding: 20, marginTop: 36 },
  previewLabel: { color: '#8DD4AF', fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: .9, marginBottom: 14 }, previewRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  previewIcon: { width: 38, height: 38, borderRadius: 0, backgroundColor: '#286347', alignItems: 'center', justifyContent: 'center' }, previewTitle: { color: '#FFFFFF', fontFamily: fonts.bodySemiBold, fontSize: 13 }, previewCopy: { color: '#AFC8B9', fontFamily: fonts.body, fontSize: 11, lineHeight: 17, marginTop: 3 },
  formArea: { flex: 1.1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  mobileBrand: { width: '100%', maxWidth: 510, flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14 }, mobileMark: { width: 38, height: 38, borderRadius: 0, backgroundColor: colors.verde, alignItems: 'center', justifyContent: 'center' }, mobileName: { color: colors.txt, fontFamily: fonts.title, fontSize: 21 },
  card: { width: '100%', maxWidth: 510, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 24 },
  authSwitch: { height: 48, flexDirection: 'row', borderRadius: 0, backgroundColor: colors.bg3, padding: 4, marginBottom: 28 }, authSwitchItem: { flex: 1, borderRadius: 0, alignItems: 'center', justifyContent: 'center' }, authSwitchActive: { backgroundColor: colors.bg2 },
  authSwitchText: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 12 }, authSwitchActiveText: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12 },
  eyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.1 }, title: { color: colors.txt, fontFamily: fonts.title, fontSize: 32, lineHeight: 43, letterSpacing: -.9, marginTop: 8 }, subtitle: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 21, marginTop: 10, marginBottom: 24 },
  fieldLabel: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 11, marginBottom: 8 }, roleSelector: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  roleButton: { flex: 1, minHeight: 86, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 10 }, roleButtonActive: { borderColor: '#7CB89A', backgroundColor: '#F1FAF5' },
  roleIcon: { width: 34, height: 34, borderRadius: 0, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, roleIconActive: { backgroundColor: colors.verde }, roleTextWrap: { flex: 1, minWidth: 0 }, roleTitle: { color: colors.txt2, fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 16 }, roleTitleActive: { color: colors.txt }, roleHint: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, lineHeight: 15, marginTop: 3 },
  socialRow: { flexDirection: 'row', gap: 10 }, socialText: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 13 }, socialButton: { flex: 1, height: 48, flexDirection: 'row', gap: 8, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 20 }, line: { flex: 1, height: 1, backgroundColor: colors.linea }, dividerText: { color: colors.txt3, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: .7 },
  inputWrap: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, paddingHorizontal: 15, marginBottom: 16 }, input: { flex: 1, minWidth: 0, height: '100%', color: colors.txt, fontFamily: fonts.body, fontSize: 14, outlineStyle: 'none' } as never,
  passwordLabel: { flexDirection: 'row', justifyContent: 'space-between' }, forgot: { color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 11 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 0, backgroundColor: '#FCECEF', padding: 12, marginBottom: 12 }, errorText: { flex: 1, color: colors.rojo, fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 18 },
  primary: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 0, backgroundColor: colors.verde, shadowColor: colors.black, shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5 }, primaryText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.2 },
  demo: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, borderWidth: 1, borderColor: '#B8DDC8', backgroundColor: '#F3FAF6', paddingHorizontal: 14, paddingVertical: 12, marginTop: 14 }, demoIcon: { width: 32, height: 32, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, demoCopy: { flex: 1 }, demoTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12 }, demoText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, lineHeight: 16, marginTop: 3 },
});
