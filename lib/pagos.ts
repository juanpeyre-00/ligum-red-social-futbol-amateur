import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from './supabase';

export type PlanPago = 'organizador' | 'premium';
export type PrecioPlan = { plan: PlanPago; titulo: string; precio_clp: number; dias: number };
export type MiPlan = { plan: 'gratis' | PlanPago; plan_hasta: string | null };

const CHECKOUT = /^https:\/\/(www\.|sandbox\.)?mercadopago\.(cl|com)\//;

export class PagoError extends Error {
  constructor(public code: string) { super(code); }
}

export const formatoCLP = (monto: number) => `$${monto.toLocaleString('es-CL')} CLP`;

export async function loadPrecios(): Promise<PrecioPlan[]> {
  const { data, error } = await supabase.from('planes_precios').select('plan, titulo, precio_clp, dias');
  if (error) throw error;
  return (data ?? []) as PrecioPlan[];
}

export async function loadMiPlan(): Promise<MiPlan | null> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) return null;
  const { data, error } = await supabase.from('perfiles').select('plan, plan_hasta').eq('id', userId).maybeSingle();
  if (error) throw error;
  return (data as MiPlan | null) ?? null;
}

// Asks the Edge Function for a Mercado Pago checkout; the price always comes from the server.
export async function startCheckout(plan: PlanPago) {
  const { data, error } = await supabase.functions.invoke('mp-crear-pago', { body: { plan } });
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new PagoError(typeof body?.error === 'string' ? body.error : 'sin_conexion');
  }
  const url = (data as { url?: unknown } | null)?.url;
  if (typeof url !== 'string' || !CHECKOUT.test(url)) throw new PagoError('respuesta_invalida');
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.assign(url);
  else await WebBrowser.openBrowserAsync(url);
}

export function pagoErrorMessage(code: string) {
  switch (code) {
    case 'sesion_requerida': return 'Inicia sesión con una cuenta real para pagar.';
    case 'solo_cuentas_de_liga': return 'Este plan es para cuentas de organizador de liga.';
    case 'plan_no_disponible': return 'Este plan todavía no está a la venta.';
    case 'demasiados_intentos': return 'Hiciste varios intentos seguidos. Espera unos minutos y vuelve a intentarlo.';
    case 'cuenta_no_habilitada': return 'Tu cuenta no puede contratar planes en este momento. Escríbenos desde el Centro de Seguridad.';
    case 'pagos_no_configurados': return 'El pago en línea aún no está habilitado.';
    default: return 'No pudimos conectar con Mercado Pago. Inténtalo nuevamente en unos minutos.';
  }
}
