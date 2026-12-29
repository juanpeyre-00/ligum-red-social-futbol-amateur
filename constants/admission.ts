import { NivelAcreditacion } from '../types';

export const ADMISSION_POLICIES: { value: NivelAcreditacion; label: string; shortLabel: string; description: string }[] = [
  { value: 0, label: 'Postulación libre', shortLabel: 'Libre · sin requisitos', description: 'No exige acreditación ni porcentaje mínimo. Cualquier equipo puede enviar su postulación y la liga decide.' },
  { value: 60, label: 'Identidad acreditada', shortLabel: 'Acreditación 60%', description: 'Exige identidad y datos de contacto validados antes de postular.' },
  { value: 100, label: 'Acreditación completa', shortLabel: 'Acreditación 100%', description: 'Solo permite postular a equipos con todos los controles de seguridad aprobados.' },
];

export function getAdmissionPolicy(value: NivelAcreditacion) {
  return ADMISSION_POLICIES.find((policy) => policy.value === value) ?? ADMISSION_POLICIES[0];
}

export function getProfileAccreditation(answers: Record<string, string | string[]> | undefined): number {
  const explicit = Number(answers?.nivel_acreditacion || 0);
  if (Number.isFinite(explicit) && explicit > 0) return Math.min(100, explicit);
  return answers?.estado_verificacion === 'Verificada' ? 100 : 0;
}
