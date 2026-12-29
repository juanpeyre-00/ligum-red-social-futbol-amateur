import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { colors, fonts } from '../constants/theme';
import { formatoCLP, loadMiPlan, loadPrecios, type MiPlan, PagoError, pagoErrorMessage, type PlanPago, type PrecioPlan, startCheckout } from '../lib/pagos';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';

const offers = [
  { id: 'league', name: 'Gestión de campeonatos', price: '$19.990 CLP al mes · precio piloto propuesto', copy: 'Un campeonato activo por liga. Organiza equipos, sedes, partidos y resultados.', action: 'Solicitar piloto' },
  { id: 'premium', name: 'Premium de página', price: 'En preparación', copy: 'Propuesta de herramientas de visibilidad, analíticas avanzadas y una experiencia sin anuncios.', action: 'Me interesa Premium' },
  { id: 'sponsor', name: 'Publicidad y auspicios', price: 'Según alcance y duración', copy: 'Un espacio identificado para comercios y organizaciones que quieran llegar a equipos del plan gratis.', action: 'Consultar por auspicios' },
] as const;

// Links de pago públicos de Mercado Pago (se crean en la cuenta de Mercado Pago, no son secretos).
const payLinks: Record<string, string | undefined> = {
  league: process.env.EXPO_PUBLIC_MP_LINK_ORGANIZADOR,
  premium: process.env.EXPO_PUBLIC_MP_LINK_PREMIUM,
};
const safePayLink = (url?: string) => (url && /^https:\/\/(www\.)?(mpago\.(la|li)|mercadopago\.cl)\//.test(url) ? url : undefined);

const offerKey = { league: 'organizador', premium: 'premium', sponsor: 'auspicio' } as const;
const offerPlan: Record<string, PlanPago | undefined> = { league: 'organizador', premium: 'premium' };
const planName: Record<string, string> = { organizador: 'Gestión de campeonatos', premium: 'Premium de página' };
const returnNotice: Record<string, string> = {
  aprobado: 'Recibimos tu pago. Estamos activando tu plan; puede tardar unos segundos.',
  pendiente: 'Tu pago quedó pendiente en Mercado Pago. Activaremos el plan apenas se confirme.',
  rechazado: 'El pago no se completó y no se hizo ningún cobro. Puedes intentarlo de nuevo.',
};

export default function PlansScreen() {
  const profile = useAuthStore((state) => state.perfil);
  return <Plans key={profile?.email ?? 'guest'} />;
}

function Plans() {
  const router = useRouter();
  const profile = useAuthStore((state) => state.perfil);
  const canRequest = !!profile && profile.respuestas.demo !== 'true';
  const [sent, setSent] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [precios, setPrecios] = useState<PrecioPlan[]>([]);
  const [miPlan, setMiPlan] = useState<MiPlan | null>(null);
  const [paying, setPaying] = useState('');
  const pending = useRef(false);
  const { pago } = useLocalSearchParams<{ pago?: string }>();
  const notice = typeof pago === 'string' ? returnNotice[pago] : undefined;

  useEffect(() => {
    let active = true;
    loadPrecios().then((rows) => { if (active) setPrecios(rows); }).catch(() => {});
    if (!canRequest) return () => { active = false; };
    // After an approved checkout the webhook activates the plan; poll briefly until it shows.
    let tries = pago === 'aprobado' ? 20 : 1;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => loadMiPlan().then((row) => {
      if (!active) return;
      setMiPlan(row);
      tries -= 1;
      if (tries > 0 && (!row || row.plan === 'gratis')) timer = setTimeout(refresh, 3000);
    }).catch(() => {});
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [canRequest, pago]);

  async function pay(offer: typeof offers[number]) {
    const plan = offerPlan[offer.id];
    if (!plan || paying) return;
    setPaying(offer.id); setError('');
    try {
      await startCheckout(plan);
    } catch (payError) {
      const code = payError instanceof PagoError ? payError.code : '';
      const link = safePayLink(payLinks[offer.id]);
      if (code === 'pagos_no_configurados' && link) { request(offer); Linking.openURL(link).catch(() => {}); }
      else setError(pagoErrorMessage(code));
    } finally { setPaying(''); }
  }

  async function request(offer: typeof offers[number]) {
    if (!canRequest || pending.current || sent.includes(offer.id)) return;
    pending.current = true;
    setBusy(offer.id);
    setError('');
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw authError ?? new Error('Sesión requerida');
      const { error: insertError } = await supabase.from('interes_comercial').insert({ usuario_id: auth.user.id, oferta: offerKey[offer.id] });
      if (insertError) throw insertError;
      setSent((current) => [...current, offer.id]);
    } catch {
      setError('No pudimos guardar el interés. Revisa tu sesión e inténtalo nuevamente.');
    } finally {
      pending.current = false;
      setBusy('');
    }
  }

  return <Screen>
    <ScrollView contentContainerStyle={styles.page}>
      <Button label="Volver" variant="ghost" size="md" onPress={() => router.canGoBack() ? router.back() : router.replace('/auth/login')} />
      <Text style={styles.title}>Planes de Ligum</Text>
      <Card style={styles.free}>
        <Text style={styles.heading}>Página gratuita</Text>
        <Text style={styles.copy}>Crea un perfil de equipo o liga. Los clubes vinculados pueden consultar sus resultados gratis.</Text>
        <Text style={styles.copy}>Las publicaciones compartidas entre cuentas, el contenido multimedia y las analíticas básicas son parte del plan de desarrollo de la página gratuita.</Text>
        {!profile && <Button label="Crear cuenta gratis" onPress={() => router.push('/auth/registro')} />}
      </Card>
      <Text style={styles.copy}>{canRequest ? 'Al enviar una solicitud, Ligum usa el correo de tu cuenta para contactarte. El envío no genera un cobro.' : 'Inicia sesión con una cuenta real para solicitar una opción.'}</Text>
      {!canRequest && <Button label="Iniciar sesión" variant="outline" onPress={() => router.push('/auth/login')} />}
      {notice ? <Card style={styles.free}><Text accessibilityRole="alert" style={styles.copy}>{notice}</Text></Card> : null}
      {miPlan && miPlan.plan !== 'gratis' ? <Card style={styles.free}>
        <Text style={styles.heading}>Tu plan: {planName[miPlan.plan] ?? miPlan.plan}</Text>
        {miPlan.plan_hasta ? <Text style={styles.copy}>Vigente hasta el {new Date(miPlan.plan_hasta).toLocaleDateString('es-CL')}. Si pagas otra vez, los días se suman.</Text> : null}
      </Card> : null}
      {error ? <Text accessibilityRole="alert" style={styles.copy}>{error}</Text> : null}
      <View style={styles.options}>
        {offers.map((offer) => {
          const precio = precios.find((row) => row.plan === offerPlan[offer.id]);
          const onlyLiga = offer.id === 'league' && profile?.rol !== 'liga';
          const link = safePayLink(payLinks[offer.id]);
          return <Card key={offer.id} style={styles.card}>
          <Text style={styles.heading}>{offer.name}</Text>
          <Text style={styles.price}>{precio ? `${formatoCLP(precio.precio_clp)} por ${precio.dias} días` : offer.price}</Text>
          <Text style={styles.copy}>{offer.copy}</Text>
          {canRequest && <Button label={sent.includes(offer.id) ? 'Solicitud recibida' : busy === offer.id ? 'Enviando…' : offer.action}
            variant="outline" size="md" disabled={!!busy || sent.includes(offer.id)} onPress={() => request(offer)} />}
          {canRequest && precio && !onlyLiga ? <>
            <Button label={paying === offer.id ? 'Abriendo Mercado Pago…' : 'Pagar con Mercado Pago'} size="md" disabled={!!paying} onPress={() => pay(offer)} />
            <Text style={styles.copy}>Pagas en el sitio seguro de Mercado Pago; Ligum no ve tus datos de tarjeta. El plan se activa solo cuando Mercado Pago confirma el pago.</Text>
          </> : null}
          {canRequest && precio && onlyLiga ? <Text style={styles.copy}>Disponible para cuentas de organizador de liga.</Text> : null}
          {canRequest && !precio && link ? <>
            <Button label="Pagar con Mercado Pago" size="md" onPress={() => { request(offer); Linking.openURL(link).catch(() => {}); }} />
            <Text style={styles.copy}>Pagas en el sitio seguro de Mercado Pago; Ligum no ve tus datos de tarjeta. Activamos tu plan tras confirmar el pago, normalmente dentro de 24 horas. Si necesitas ayuda: juanpeyre@gmail.com.</Text>
          </> : null}
        </Card>; })}
      </View>
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 18, paddingBottom: 48, gap: 16 },
  title: { color: colors.bosque, fontFamily: fonts.title, fontSize: 32 },
  heading: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 20 },
  price: { color: colors.bosque, fontFamily: fonts.bodyBold, fontSize: 14 },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 14, lineHeight: 22 },
  options: { gap: 12 },
  card: { gap: 10 },
  free: { gap: 10, borderLeftWidth: 4, borderLeftColor: colors.verde },
});
