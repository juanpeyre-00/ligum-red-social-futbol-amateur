import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { supabase } from './supabase';

export const MIN_PASSWORD_LENGTH = 8;

// Recovery links come back through the same callback that OAuth already uses,
// so only one redirect URL has to be allowed in Supabase.
export function recoveryRedirectUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}/auth/callback`;
  return Linking.createURL('auth/callback');
}

// Supabase marks password-recovery links with type=recovery (query or hash).
export function isRecoveryUrl(url: string | null | undefined) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    return parsed.searchParams.get('type') === 'recovery' || hash.get('type') === 'recovery';
  } catch {
    return false;
  }
}

export function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function passwordProblem(password: string, confirm: string) {
  if (password.length < MIN_PASSWORD_LENGTH) return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (password !== confirm) return 'Las contraseñas no coinciden.';
  return '';
}

export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: recoveryRedirectUrl() });
  if (error) throw error;
}

// Sets the new password with the recovery session, then closes every session
// of the account so that anyone who had access is signed out too.
export async function setNewPassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  await supabase.auth.signOut({ scope: 'global' }).catch(() => supabase.auth.signOut({ scope: 'local' }));
}
