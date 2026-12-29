import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Verificación de identidad con Didit. La app nunca recibe fotos ni números de documento:
// la persona hace el flujo en la página de Didit y Ligum solo conoce el estado final.

export type EstadoIdentidad = 'creada' | 'en_curso' | 'en_revision' | 'aprobada' | 'rechazada' | 'abandonada' | 'expirada';

export class IdentidadError extends Error {
  constructor(public code: string) { super(code); }
}

const DIDIT_URL = /^https:\/\/([a-z0-9-]+\.)*didit\.me(\/|$)/i;

/** Último estado de verificación de identidad de mi cuenta, o null si nunca la inició. */
export async function loadMiIdentidad(): Promise<EstadoIdentidad | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase.from('verificaciones_identidad').select('estado').eq('usuario_id', auth.user.id)
    .order('created_at', { ascending: false }).limit(1);
  return ((data as { estado: EstadoIdentidad }[] | null)?.[0]?.estado) ?? null;
}

/** Pide al servidor una sesión de Didit y abre su flujo. */
export async function iniciarVerificacionIdentidad() {
  const { data, error } = await supabase.functions.invoke('didit-crear-sesion', { body: {} });
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new IdentidadError(typeof body?.error === 'string' ? body.error : 'sin_conexion');
  }
  const url = (data as { url?: unknown } | null)?.url;
  if (typeof url !== 'string' || !DIDIT_URL.test(url)) throw new IdentidadError('respuesta_invalida');
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.assign(url);
  else await WebBrowser.openBrowserAsync(url);
}

export function identidadErrorMessage(code: string) {
  switch (code) {
    case 'sesion_requerida': return 'Inicia sesión con una cuenta real para verificar tu identidad.';
    case 'ya_verificada': return 'Tu cuenta ya está verificada.';
    case 'en_revision': return 'Tu verificación anterior está en revisión. Te avisaremos con la insignia cuando termine.';
    case 'demasiados_intentos': return 'Hiciste varios intentos hoy. Vuelve a intentarlo mañana.';
    case 'cuenta_no_habilitada': return 'Tu cuenta no puede verificarse en este momento. Escríbenos desde el Centro de Seguridad.';
    case 'identidad_no_configurada': return 'La verificación con documento aún no está habilitada. Mientras tanto puedes pedir la revisión manual.';
    default: return 'No pudimos conectar con el servicio de verificación. Inténtalo nuevamente en unos minutos.';
  }
}

export function identidadEstadoTexto(estado: EstadoIdentidad | null) {
  switch (estado) {
    case 'aprobada': return 'Identidad confirmada';
    case 'en_revision': return 'En revisión por el proveedor';
    case 'en_curso': case 'creada': return 'Verificación iniciada, sin terminar';
    case 'rechazada': return 'No se pudo confirmar. Puedes intentarlo otra vez';
    case 'abandonada': case 'expirada': return 'Verificación sin terminar. Puedes intentarlo otra vez';
    default: return 'Cédula y selfie en la página segura de Didit';
  }
}
