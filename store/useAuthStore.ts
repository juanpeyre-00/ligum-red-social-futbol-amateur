import { create } from 'zustand';
import { TEAM_TOOLS } from '../constants/account';

export type RolCuenta = 'club' | 'liga';
export type PerfilCuenta = { nombre: string; email: string; rol: RolCuenta; respuestas: Record<string, string | string[]> };
type AuthState = {
  isAuthenticated: boolean;
  signedOut: boolean;
  nombre: string;
  email: string;
  rol: RolCuenta | null;
  perfil: PerfilCuenta | null;
  login: (email: string, rol: RolCuenta) => void;
  loginSocial: (email: string, nombre: string, rol: RolCuenta) => void;
  completarRegistro: (perfil: PerfilCuenta) => void;
  logout: () => void;
  setUsuario: (nombre: string, email: string) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  signedOut: false,
  nombre: '',
  email: '',
  rol: null,
  perfil: null,
  login: (email, rol) => {
    const perfil: PerfilCuenta = rol === 'liga'
      ? { nombre: 'Liga Metropolitana', email, rol, respuestas: { demo: 'true', 'Nombre de la liga u organización': 'Liga Metropolitana', 'Nombre del organizador': 'Carlos Soto', modelo: 'Varias competencias', Ubicación: 'Santiago, Región Metropolitana', estado_verificacion: 'Verificada' } }
      : { nombre: 'Los Tornillos FC', email, rol, respuestas: { demo: 'true', 'Nombre del equipo': 'Los Tornillos FC', 'Nombre del responsable': 'Juan Pérez', categoria: ['Senior', 'Supersenior'], modalidad: 'Fútbol 7', Ubicación: 'Macul, Santiago, Región Metropolitana', estado_verificacion: 'Verificada', nivel_acreditacion: '100', funciones: [...TEAM_TOOLS] } };
    set({ isAuthenticated: true, signedOut: false, email, rol, nombre: perfil.nombre, perfil });
  },
  loginSocial: (email, nombre, rol) => set({ isAuthenticated: true, signedOut: false, email, nombre, rol, perfil: { nombre, email, rol, respuestas: {} } }),
  completarRegistro: (perfil) => set({ isAuthenticated: true, signedOut: false, perfil, nombre: perfil.nombre, email: perfil.email, rol: perfil.rol }),
  logout: () => set({ isAuthenticated: false, signedOut: true, nombre: '', email: '', rol: null, perfil: null }),
  setUsuario: (nombre, email) => set({ nombre, email }),
}));
