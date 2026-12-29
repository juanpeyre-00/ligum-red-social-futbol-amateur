import { create } from 'zustand';
import { mockEquipo } from '../lib/mockData';
import { Equipo } from '../types';

type EquipoState = { equipo: Equipo; setEquipo: (equipo: Equipo) => void };
export const useEquipoStore = create<EquipoState>((set) => ({ equipo: mockEquipo, setEquipo: (equipo) => set({ equipo }) }));
