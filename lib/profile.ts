import type { PerfilCuenta } from '../store/useAuthStore';

const textFields = [
  'Nombre del equipo', 'Nombre del responsable', 'Nombre de la liga u organización',
  'Nombre del organizador', 'Teléfono de contacto', 'Ubicación', 'modalidad',
  'modelo', 'rol_responsable', 'identidad_declarada', 'normas_aceptadas', 'mayor_de_edad',
  'aceptacion_fecha', 'cuestionario_version',
] as const;
const listFields = ['categoria', 'dias', 'objetivos', 'funciones'] as const;
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const shortText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= 500;

// Questionnaire data is never a source of authorization or identity verification.
export function profileFromUser(user: { email?: string; ligum_profile_json?: string }): PerfilCuenta | null {
  if (!user.email || typeof user.ligum_profile_json !== 'string' || user.ligum_profile_json.length > 16000) return null;
  try {
    const profile: unknown = JSON.parse(user.ligum_profile_json);
    if (!record(profile) || !shortText(profile.nombre) || typeof profile.rol !== 'string' || !['club', 'liga'].includes(profile.rol) || !record(profile.respuestas)) return null;
    const source = profile.respuestas;
    const answers: Record<string, string | string[]> = {};
    for (const key of textFields) {
      if (source[key] === undefined) continue;
      if (!shortText(source[key])) return null;
      answers[key] = source[key];
    }
    for (const key of listFields) {
      if (source[key] === undefined) continue;
      const value = source[key];
      if (!Array.isArray(value) || value.length > 20 || !value.every(shortText)) return null;
      answers[key] = [...value];
    }
    if (!answers.Ubicación || !answers.rol_responsable || answers.normas_aceptadas !== 'true' || answers.identidad_declarada !== 'true') return null;
    if (profile.rol === 'club' && (!answers.categoria?.length || !answers.modalidad || !answers.dias?.length || !answers.objetivos?.length)) return null;
    if (profile.rol === 'liga' && !answers.modelo) return null;
    return {
      nombre: profile.nombre.trim(), email: user.email, rol: profile.rol as 'club' | 'liga',
      respuestas: { ...answers, 'Correo electrónico': user.email, demo: 'false', estado_verificacion: 'Pendiente', nivel_acreditacion: '0' },
    };
  } catch { return null; }
}
