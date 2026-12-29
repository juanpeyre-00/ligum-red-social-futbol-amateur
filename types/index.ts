export type Liga = {
  id: string; nombre: string; comuna: string; formato: string; dia_partido: string;
  hora_partido: string; mensualidad: number; inscripcion: number; cupos_total: number;
  cupos_disponibles: number; cancha: string; activa: boolean; distancia: string;
  arbitro: string; fecha_inicio: string; categoria: string;
  acreditacion_minima: NivelAcreditacion;
};

export type NivelAcreditacion = 0 | 60 | 100;

export type Equipo = {
  id: string; nombre: string; comuna: string; categoria: string; capitan_id: string;
  jugadores: number; temporadas: number; titulos: number; victorias: number; liga_activa?: string;
};

export type Jugador = {
  id: string; nombre: string; posicion: string; es_capitan: boolean;
  pago: 'pendiente' | 'pagado' | 'vencido';
};

export type Pago = {
  id: string; jugador_id: string; mes: number; anio: number; monto: number;
  estado: 'pendiente' | 'pagado' | 'vencido'; metodo_pago?: string;
};

export type Inscripcion = {
  id: string; equipo_id: string; liga_id: string; estado: 'pendiente' | 'aprobada' | 'rechazada';
};

export type Partido = { id: string; fecha: string; rival: string; hora: string; cancha: string };
export type Historial = { id: string; liga: string; anio: number; resultado: string };

export type UbicacionAuspicio = 'centro' | 'pecho' | 'manga' | 'espalda';
export type EstadoAuspicio = 'propuesto' | 'negociacion' | 'confirmado';
export type Auspicio = {
  id: string;
  equipo_id: string;
  pyme_nombre: string;
  rubro: string;
  comuna: string;
  monto: number;
  ubicacion: UbicacionAuspicio;
  prioridad: number;
  estado: EstadoAuspicio;
};
