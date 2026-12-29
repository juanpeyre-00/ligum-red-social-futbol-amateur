import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { Screen } from '../../components/Screen';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { colors, fonts } from '../../constants/theme';
import { isUuid } from '../../lib/social';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';

const reasons = ['Suplantación', 'Cobro sospechoso', 'Acoso o discriminación', 'Datos personales expuestos', 'Otro'];
const privacyReasons = ['Acceso a mis datos', 'Rectificación de mis datos', 'Eliminación de mis datos', 'Oposición al tratamiento', 'Portabilidad de mis datos', 'Bloqueo de mis datos'];

export default function ReportScreen() {
  const params = useLocalSearchParams<{ target?: string; privacy?: string; postId?: string; profileId?: string }>();
  const privacy = params.privacy === '1';
  const reference = typeof params.target === 'string' ? params.target.slice(0, 180) : '';
  const postId = isUuid(params.postId) ? params.postId : undefined;
  const profileId = !postId && isUuid(params.profileId) ? params.profileId : undefined;
  return <ReportForm key={JSON.stringify([privacy, reference, postId, profileId])} privacy={privacy} reference={reference} postId={postId} profileId={profileId} />;
}

function ReportForm({ privacy, reference, postId, profileId }: { privacy: boolean; reference: string; postId?: string; profileId?: string }) {
  const router = useRouter();
  const profile = useAuthStore((state) => state.perfil);
  const demo = profile?.respuestas.demo === 'true';
  const [reason, setReason] = useState('');
  const [target, setTarget] = useState(privacy ? 'Mi cuenta' : reference);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const ready = !!profile && !demo && !!reason && !!target.trim() && details.trim().length >= 10;

  async function submit() {
    if (!ready || pending.current || sent) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw authError ?? new Error('Sesión requerida');
      const { error: insertError } = await supabase.from('reportes').insert({
        reportante_id: auth.user.id, tipo: privacy ? 'privacidad' : postId ? 'publicacion' : profileId ? 'perfil' : 'otro', objetivo_id: postId ?? profileId ?? null,
        motivo: reason, referencia: privacy ? null : target.trim().slice(0, 180), detalle: details.trim(),
      });
      if (insertError) throw insertError;
      setSent(true);
    } catch (e) {
      const code = (e as { code?: string } | null)?.code;
      setError(code === '54000' ? 'Enviaste muchos reportes en poco tiempo. Inténtalo en una hora.' : 'No pudimos confirmar el envío. Revisa tu conexión o vuelve a iniciar sesión.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <Screen>
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Button label="Volver" variant="ghost" onPress={() => router.canGoBack() ? router.back() : router.replace('/legal')} />
      <Text style={styles.title}>{privacy ? 'Solicitar privacidad' : 'Reportar un problema'}</Text>
      <Card style={styles.card}>
        {sent ? <Text accessibilityRole="alert" style={styles.copy}>{privacy ? 'Recibimos tu solicitud.' : 'Recibimos tu reporte.'} Queda disponible para revisión privada del equipo de Ligum.</Text> : <>
          <Text style={styles.copy}>{privacy ? 'Indica qué necesitas respecto a los datos de tu cuenta.' : 'Describe la cuenta, liga o publicación.'} Evita incluir contraseñas, cédulas o datos bancarios.</Text>
          {demo && <Text style={styles.copy}>La demo permite ver el formulario. Inicia sesión con una cuenta real para enviarlo.</Text>}
          {!profile && <Button label="Iniciar sesión" onPress={() => router.push('/auth/login')} />}
          {(privacy ? privacyReasons : reasons).map((item) => <Button key={item} label={item} size="md" variant={item === reason ? 'primary' : 'outline'} onPress={() => setReason(item)} />)}
          {!privacy && <>
            <Text style={styles.copy}>Cuenta, liga o publicación</Text>
            <TextInput accessibilityLabel="Cuenta, liga o publicación" value={target} onChangeText={setTarget} maxLength={180} style={styles.input} />
          </>}
          <Text style={styles.copy}>{privacy ? 'Detalla tu solicitud' : 'Qué pasó'} (mínimo 10 caracteres)</Text>
          <TextInput accessibilityLabel="Detalles" value={details} onChangeText={setDetails} maxLength={1000} multiline style={[styles.input, styles.details]} />
          {error ? <Text accessibilityRole="alert" style={styles.copy}>{error}</Text> : null}
          <Button label={busy ? 'Enviando…' : privacy ? 'Enviar solicitud' : 'Enviar reporte'} disabled={!ready || busy} onPress={submit} />
        </>}
      </Card>
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 18, paddingBottom: 44, gap: 14 },
  card: { gap: 10 },
  title: { color: colors.txt, fontFamily: fonts.title, fontSize: 28 },
  copy: { color: colors.txt, fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  input: { borderWidth: 1, borderColor: colors.linea, color: colors.txt, padding: 12, fontSize: 15 },
  details: { minHeight: 94, textAlignVertical: 'top' },
});
