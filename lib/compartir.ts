import { Linking, Platform, Share } from 'react-native';

const SITIO = 'https://ligum.netlify.app';

/** Dirección pública de una ruta de Ligum: en la web, el mismo sitio; en la app, el sitio público. */
export function enlacePublico(ruta: string) {
  const base = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : SITIO;
  return `${base}${ruta.startsWith('/') ? ruta : `/${ruta}`}`;
}

/** Abre WhatsApp con el mensaje listo para elegir el chat del equipo. */
export async function compartirPorWhatsApp(texto: string) {
  const url = `https://wa.me/?text=${encodeURIComponent(texto)}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') { window.open(url, '_blank', 'noopener'); return; }
  await Linking.openURL(url);
}

/** Copia el texto (web) o abre el menú de compartir del teléfono. Devuelve true si quedó copiado. */
export async function copiarOCompartir(texto: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(texto);
    return true;
  }
  await Share.share({ message: texto });
  return false;
}
