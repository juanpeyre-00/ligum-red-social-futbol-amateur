import { Auspicio, Equipo, Historial, Jugador, Liga, Partido } from '../types';

export const mockLigas: Liga[] = [
  { id: 'liga-1', nombre: 'Liga Ñuñoa 7', comuna: 'Ñuñoa', formato: 'Fútbol 7', dia_partido: 'Martes', hora_partido: '20:30', mensualidad: 25000, inscripcion: 85000, cupos_total: 12, cupos_disponibles: 3, cancha: 'Complejo San Eugenio', activa: true, distancia: '3,2 km', arbitro: 'Incluido', fecha_inicio: '18 de agosto', categoria: 'Junior', acreditacion_minima: 100 },
  { id: 'liga-2', nombre: 'Metropolitana Macul', comuna: 'Macul', formato: 'Fútbol 7', dia_partido: 'Jueves', hora_partido: '21:00', mensualidad: 30000, inscripcion: 90000, cupos_total: 10, cupos_disponibles: 2, cancha: 'Club Deportivo Macul', activa: true, distancia: '1,8 km', arbitro: 'Incluido', fecha_inicio: '21 de agosto', categoria: 'Senior', acreditacion_minima: 60 },
  { id: 'liga-3', nombre: 'Liga Cordillera', comuna: 'La Florida', formato: 'Fútbol 11', dia_partido: 'Sábado', hora_partido: '16:00', mensualidad: 28000, inscripcion: 110000, cupos_total: 16, cupos_disponibles: 5, cancha: 'Estadio Bicentenario', activa: true, distancia: '6,4 km', arbitro: 'ANFA', fecha_inicio: '23 de agosto', categoria: 'Dorado', acreditacion_minima: 0 },
  { id: 'liga-4', nombre: 'Copa Peñalolén', comuna: 'Peñalolén', formato: 'Futsal', dia_partido: 'Viernes', hora_partido: '22:00', mensualidad: 22000, inscripcion: 70000, cupos_total: 12, cupos_disponibles: 0, cancha: 'Polideportivo Peñalolén', activa: true, distancia: '7,1 km', arbitro: 'Incluido', fecha_inicio: '29 de agosto', categoria: 'Junior', acreditacion_minima: 100 },
  { id: 'liga-5', nombre: 'Liga Oriente', comuna: 'Las Condes', formato: 'Fútbol 7', dia_partido: 'Lunes', hora_partido: '20:00', mensualidad: 35000, inscripcion: 120000, cupos_total: 14, cupos_disponibles: 4, cancha: 'Estadio Italiano', activa: true, distancia: '9,3 km', arbitro: 'Incluido', fecha_inicio: '25 de agosto', categoria: 'Supersenior', acreditacion_minima: 60 },
];

export const mockEquipo: Equipo = { id: 'equipo-1', nombre: 'Los Tornillos FC', comuna: 'Macul', categoria: 'Senior', capitan_id: 'usuario-1', jugadores: 12, temporadas: 4, titulos: 2, victorias: 68 };
export const mockJugadores: Jugador[] = [
  { id: 'j1', nombre: 'Matías Rojas', posicion: 'Arquero', es_capitan: false, pago: 'pagado' },
  { id: 'j2', nombre: 'Benjamín Soto', posicion: 'Defensa', es_capitan: false, pago: 'pagado' },
  { id: 'j3', nombre: 'Cristóbal Muñoz', posicion: 'Defensa', es_capitan: true, pago: 'pendiente' },
  { id: 'j4', nombre: 'Tomás Reyes', posicion: 'Mediocampo', es_capitan: false, pago: 'pagado' },
  { id: 'j5', nombre: 'Ignacio Fuentes', posicion: 'Delantero', es_capitan: false, pago: 'pendiente' },
];
export const mockPartidos: Partido[] = [
  { id: 'p1', fecha: 'MAR 11 AGO', rival: 'Barrio Unido', hora: '20:30', cancha: 'Cancha 2 · Macul' },
  { id: 'p2', fecha: 'SÁB 15 AGO', rival: 'Deportivo Sur', hora: '17:00', cancha: 'Cancha 1 · Ñuñoa' },
];
export const mockHistorial: Historial[] = [
  { id: 'h1', liga: 'Liga Macul Apertura', anio: 2025, resultado: 'Campeones' },
  { id: 'h2', liga: 'Copa Metropolitana', anio: 2024, resultado: 'Semifinal' },
];
export const equiposInscritos = ['Barrio Unido', 'Real Macul', 'Deportivo Sur', 'Los Galácticos'];

export const mockAuspicios: Auspicio[] = [
  { id: 'a1', equipo_id: 'equipo-1', pyme_nombre: 'Ferretería El Maestro', rubro: 'Ferretería', comuna: 'Macul', monto: 180000, ubicacion: 'centro', prioridad: 1, estado: 'confirmado' },
  { id: 'a2', equipo_id: 'equipo-1', pyme_nombre: 'Pizzería La 10', rubro: 'Gastronomía', comuna: 'Macul', monto: 95000, ubicacion: 'espalda', prioridad: 2, estado: 'negociacion' },
  { id: 'a3', equipo_id: 'equipo-1', pyme_nombre: 'Dental Barrio Alto', rubro: 'Salud', comuna: 'Ñuñoa', monto: 60000, ubicacion: 'manga', prioridad: 3, estado: 'propuesto' },
];

export const mockOportunidades: Auspicio[] = [
  { id: 'o1', equipo_id: 'equipo-1', pyme_nombre: 'Lubricentro Macul', rubro: 'Automotriz', comuna: 'Macul', monto: 80000, ubicacion: 'pecho', prioridad: 4, estado: 'propuesto' },
  { id: 'o2', equipo_id: 'equipo-1', pyme_nombre: 'Kinesiología Activa', rubro: 'Salud y deporte', comuna: 'La Florida', monto: 70000, ubicacion: 'manga', prioridad: 5, estado: 'propuesto' },
  { id: 'o3', equipo_id: 'equipo-1', pyme_nombre: 'Botillería Don Lucho', rubro: 'Comercio local', comuna: 'Peñalolén', monto: 50000, ubicacion: 'espalda', prioridad: 6, estado: 'propuesto' },
];
