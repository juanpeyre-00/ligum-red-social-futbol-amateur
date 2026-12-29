import type { User } from '@supabase/supabase-js';
import { useAuthStore, type PerfilCuenta } from '../store/useAuthStore';
import { profileFromUser } from './profile';
import { supabase } from './supabase';
export { profileFromUser } from './profile';

// Questionnaire answers live in the account's own metadata. They are never a
// source of authorization: access rules are enforced by the database policies.
function storedProfile(user: User) {
  const raw = user.user_metadata?.ligum_profile_json;
  return profileFromUser({ email: user.email, ligum_profile_json: typeof raw === 'string' ? raw : undefined });
}

const slug = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 18) || 'ligum';

function comunaOf(location: string | string[] | undefined) {
  const text = Array.isArray(location) ? location[0] : location;
  return text ? text.split(',')[0].trim().slice(0, 80) : null;
}

// Creates the public profile row (handle, name, role, comuna) the social tables depend on.
export async function ensurePerfilRow(userId: string, profile: PerfilCuenta, refresh = false) {
  const { data: existing, error: selectError } = await supabase.from('perfiles').select('id').eq('id', userId).maybeSingle();
  if (selectError) throw selectError;
  const nombre = profile.nombre.trim().slice(0, 80);
  const comuna = comunaOf(profile.respuestas.Ubicación);
  if (existing) {
    if (!refresh) return;
    const { error } = await supabase.from('perfiles').update({ nombre, rol: profile.rol, comuna }).eq('id', userId);
    if (error) throw error;
    return;
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const handle = `${slug(profile.nombre)}_${Math.random().toString(36).slice(2, 6)}`;
    const { error } = await supabase.from('perfiles').insert({ id: userId, handle, nombre, rol: profile.rol, comuna });
    if (!error) return;
    if (error.code !== '23505') throw error;
  }
  throw new Error('No pudimos crear tu perfil público. Inténtalo nuevamente.');
}

export async function loadAccount() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error ?? new Error('Sesión requerida');
  const profile = storedProfile(data.user);
  if (profile) await ensurePerfilRow(data.user.id, profile).catch(() => {});
  return { user: data.user, profile };
}

export async function saveAccount(profile: PerfilCuenta) {
  if (useAuthStore.getState().perfil?.respuestas.demo === 'true') throw new Error('La demo no guarda cambios en cuentas reales.');
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user?.email) throw authError ?? new Error('Sesión requerida');
  const safeProfile = profileFromUser({ email: auth.user.email, ligum_profile_json: JSON.stringify(profile) });
  if (!safeProfile) throw new Error('Completa todos los pasos del cuestionario.');
  const { data, error } = await supabase.auth.updateUser({ data: { ligum_profile_json: JSON.stringify(safeProfile) } });
  if (error) throw error;
  const saved = storedProfile(data.user);
  if (!saved) throw new Error('No pudimos confirmar el guardado del perfil. Inténtalo nuevamente.');
  await ensurePerfilRow(data.user.id, saved, true);
  return saved;
}

export function accountError(error: unknown) {
  const { status, code } = (error ?? {}) as { status?: number; code?: string };
  const message = error instanceof Error ? error.message : '';
  if (code === 'email_not_confirmed' || message.toLowerCase().includes('email not confirmed')) return 'Verifica tu correo con el código recibido antes de iniciar sesión.';
  if (code === 'invalid_credentials' || message.toLowerCase().includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (code === 'user_already_exists') return 'Ese correo ya tiene una cuenta. Inicia sesión.';
  if (code === 'weak_password') return 'La contraseña es muy débil. Usa al menos 8 caracteres.';
  if (code === 'otp_expired' || message.toLowerCase().includes('expired')) return 'El código venció. Vuelve a crear la cuenta para recibir uno nuevo.';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || status === 429) return 'Demasiados intentos. Espera unos minutos.';
  if (status === 401) return 'Correo o contraseña incorrectos.';
  if (status === 403) return 'Verifica tu correo o revisa los permisos de la cuenta.';
  if (message.includes('Network') || message.includes('Failed to fetch')) return 'No pudimos conectar. Revisa tu conexión a internet.';
  return message || 'No pudimos completar la operación. Inténtalo nuevamente.';
}
