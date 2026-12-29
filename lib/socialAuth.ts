import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { RolCuenta } from '../store/useAuthStore';
import { supabase } from './supabase';

export type SocialProvider = 'google' | 'facebook';

const PENDING_ROLE_KEY = 'ligum.pendingOAuthRole';
const PROVIDER_NAMES: Record<SocialProvider, string> = { google: 'Google', facebook: 'Facebook' };

WebBrowser.maybeCompleteAuthSession();

export async function getPendingSocialRole(): Promise<RolCuenta> {
  const stored = await AsyncStorage.getItem(PENDING_ROLE_KEY);
  return stored === 'liga' ? 'liga' : 'club';
}

export async function createSessionFromUrl(url: string) {
  const parsed = new URL(url);
  const query = new URLSearchParams(parsed.search);
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  const errorDescription = query.get('error_description') ?? hash.get('error_description');

  if (errorDescription) throw new Error(errorDescription);

  const code = query.get('code');
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return data.session;
  }

  const accessToken = query.get('access_token') ?? hash.get('access_token');
  const refreshToken = query.get('refresh_token') ?? hash.get('refresh_token');
  if (!accessToken || !refreshToken) return null;

  const { data, error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (error) throw error;
  return data.session;
}

/**
 * Which providers are switched on in Supabase (Authentication › Providers).
 * Reads the public /auth/v1/settings endpoint; on any failure assumes "not enabled".
 */
export async function enabledSocialProviders(): Promise<Record<SocialProvider, boolean>> {
  const none = { google: false, facebook: false };
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return none;
  try {
    const response = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, { headers: { apikey: key } });
    if (!response.ok) return none;
    const external = ((await response.json()) as { external?: Record<string, boolean> }).external ?? {};
    return { google: !!external.google, facebook: !!external.facebook };
  } catch {
    return none;
  }
}

/** Where the provider sends the person back: the web callback page, or ligum://auth/callback in the app. */
export function socialRedirectUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}/auth/callback`;
  return Linking.createURL('auth/callback');
}

/**
 * Starts sign-in or sign-up with Google or Facebook through Supabase.
 * Web: redirects the page. App: opens the provider in a secure browser and returns the session.
 * New accounts land on /auth/callback, which sends them to /auth/registro to complete the profile.
 */
export async function startSocialAuth(provider: SocialProvider, rol: RolCuenta) {
  if (!Object.prototype.hasOwnProperty.call(PROVIDER_NAMES, provider)) throw new Error('Este proveedor todavía no está activado. Por ahora usa tu correo y contraseña.');
  const name = PROVIDER_NAMES[provider];
  const enabled = await enabledSocialProviders();
  if (!enabled[provider]) throw new Error(`El ingreso con ${name} todavía no está activado. Por ahora usa tu correo y contraseña.`);

  await AsyncStorage.setItem(PENDING_ROLE_KEY, rol);
  const redirectTo = socialRedirectUrl();

  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) throw new Error(`No pudimos abrir ${name}. Inténtalo nuevamente.`);
    return null;
  }

  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data?.url) throw new Error(`No pudimos abrir ${name}. Inténtalo nuevamente.`);
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return null; // la persona cerró la ventana
  return createSessionFromUrl(result.url);
}
