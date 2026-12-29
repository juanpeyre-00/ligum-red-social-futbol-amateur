import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { blockAccount } from '../lib/bloqueos';
import { timeAgo } from '../lib/social';
import { useAuthStore } from './useAuthStore';

export type SocialPost = {
  id: string;
  authorId: string;
  author: string;
  handle: string;
  role: 'Liga' | 'Equipo';
  time: string;
  body: string;
  likes: number;
  comments: number;
  liked: boolean;
  accent: string;
  tag?: string;
  event?: { title: string; detail: string; meta: string };
};

type SocialState = {
  posts: SocialPost[];
  following: string[];
  me: string;
  loading: boolean;
  error: string;
  startDemo: () => void;
  load: () => Promise<void>;
  addPost: (author: string, role: 'Liga' | 'Equipo', body: string) => Promise<void>;
  toggleLike: (id: string) => Promise<void>;
  toggleFollow: (authorId: string) => Promise<void>;
  blockAuthor: (authorId: string) => Promise<void>;
};

const DEMO_ME = '@tuperfil';

const demoPosts: SocialPost[] = [
  {
    id: 'post-liga-nunoa', authorId: '@liganunoa7', author: 'Liga Ñuñoa 7', handle: '@liganunoa7', role: 'Liga', time: 'Hace 18 min',
    body: 'Abrimos 3 cupos para la temporada de primavera. Partidos los martes desde las 20:30 y fixture publicado con anticipación.',
    likes: 48, comments: 12, liked: false, accent: '#24E07A', tag: 'CUPOS ABIERTOS',
    event: { title: 'Temporada Primavera', detail: 'Fútbol 7 · Senior', meta: 'Ñuñoa · Martes 20:30' },
  },
  {
    id: 'post-barrio-unido', authorId: '@barriounido', author: 'Barrio Unido FC', handle: '@barriounido', role: 'Equipo', time: 'Hace 1 h',
    body: 'Gran fecha, gran equipo. Nos quedamos con los tres puntos y seguimos creciendo juntos. ⚽',
    likes: 126, comments: 23, liked: true, accent: '#FFB547', tag: 'RESULTADO',
    event: { title: '3 — 1', detail: 'Barrio Unido · Real Macul', meta: 'Fecha 8 · Liga Metropolitana' },
  },
  {
    id: 'post-copa-oriente', authorId: '@copaoriente', author: 'Copa Oriente', handle: '@copaoriente', role: 'Liga', time: 'Hace 3 h',
    body: 'Publicamos las bases de nuestra nueva competencia de Fútbol 11. Los equipos interesados ya pueden revisar fechas, sedes y valores.',
    likes: 31, comments: 9, liked: false, accent: '#326BFF', tag: 'NUEVA COMPETENCIA',
    event: undefined,
  },
];

const isDemoSession = () => {
  const { isAuthenticated, perfil } = useAuthStore.getState();
  return !isAuthenticated || perfil?.respuestas.demo === 'true';
};

type PostRow = {
  id: string; cuerpo: string; etiqueta: string | null; created_at: string; autor_id: string;
  autor: { handle: string; nombre: string; rol: 'club' | 'liga' } | null;
  reacciones: { count: number }[]; comentarios: { count: number }[];
};

export const useSocialStore = create<SocialState>((set, get) => ({
  posts: [],
  following: [],
  me: DEMO_ME,
  loading: false,
  error: '',

  startDemo: () => {
    if (get().posts.length) return;
    set({ posts: demoPosts, following: ['@liganunoa7'], me: DEMO_ME, error: '' });
  },

  load: async () => {
    if (isDemoSession()) return;
    set({ loading: true, error: '' });
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw authError ?? new Error('Sesión requerida');
      const uid = auth.user.id;
      const { data, error } = await supabase.from('publicaciones')
        .select('id,cuerpo,etiqueta,created_at,autor_id,autor:perfiles!autor_id(handle,nombre,rol),reacciones(count),comentarios(count)')
        .order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      const rows = (data ?? []) as unknown as PostRow[];
      const ids = rows.map((row) => row.id);
      const [likes, follows] = await Promise.all([
        ids.length ? supabase.from('reacciones').select('publicacion_id').eq('usuario_id', uid).in('publicacion_id', ids) : Promise.resolve({ data: [], error: null }),
        supabase.from('seguidores').select('seguido_id').eq('seguidor_id', uid),
      ]);
      if (likes.error) throw likes.error;
      if (follows.error) throw follows.error;
      const likedIds = new Set((likes.data ?? []).map((row: { publicacion_id: string }) => row.publicacion_id));
      const posts: SocialPost[] = rows.map((row) => ({
        id: row.id,
        authorId: row.autor_id,
        author: row.autor?.nombre ?? 'Cuenta de Ligum',
        handle: `@${row.autor?.handle ?? 'ligum'}`,
        role: row.autor?.rol === 'liga' ? 'Liga' : 'Equipo',
        time: timeAgo(row.created_at),
        body: row.cuerpo,
        likes: row.reacciones?.[0]?.count ?? 0,
        comments: row.comentarios?.[0]?.count ?? 0,
        liked: likedIds.has(row.id),
        accent: row.autor?.rol === 'liga' ? '#24E07A' : '#FFB547',
        tag: row.etiqueta ?? undefined,
      }));
      set({ posts, me: uid, following: (follows.data ?? []).map((row: { seguido_id: string }) => row.seguido_id), loading: false });
    } catch {
      set({ loading: false, error: 'No pudimos cargar las publicaciones. Revisa tu conexión e inténtalo nuevamente.' });
    }
  },

  addPost: async (author, role, body) => {
    if (isDemoSession()) {
      set((state) => ({
        posts: [{
          id: `post-${Date.now()}`, authorId: DEMO_ME, author, handle: DEMO_ME, role, time: 'Ahora', body,
          likes: 0, comments: 0, liked: false, accent: '#24E07A', tag: 'NUEVO',
        }, ...state.posts],
      }));
      return;
    }
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw authError ?? new Error('Sesión requerida');
    const { error } = await supabase.from('publicaciones').insert({ autor_id: auth.user.id, cuerpo: body.slice(0, 1000) });
    if (error) throw error;
    await get().load();
  },

  toggleLike: async (id) => {
    const target = get().posts.find((post) => post.id === id);
    if (!target) return;
    const apply = (liked: boolean) => set((state) => ({
      posts: state.posts.map((post) => post.id === id ? { ...post, liked, likes: Math.max(0, post.likes + (liked ? 1 : -1)) } : post),
    }));
    const next = !target.liked;
    apply(next);
    if (isDemoSession()) return;
    const uid = get().me;
    const { error } = next
      ? await supabase.from('reacciones').insert({ publicacion_id: id, usuario_id: uid })
      : await supabase.from('reacciones').delete().eq('publicacion_id', id).eq('usuario_id', uid);
    if (error) apply(!next);
  },

  toggleFollow: async (authorId) => {
    const was = get().following.includes(authorId);
    const apply = (follow: boolean) => set((state) => ({
      following: follow ? [...state.following.filter((item) => item !== authorId), authorId] : state.following.filter((item) => item !== authorId),
    }));
    apply(!was);
    if (isDemoSession()) return;
    const uid = get().me;
    const { error } = was
      ? await supabase.from('seguidores').delete().eq('seguidor_id', uid).eq('seguido_id', authorId)
      : await supabase.from('seguidores').insert({ seguidor_id: uid, seguido_id: authorId });
    if (error) apply(was);
  },

  blockAuthor: async (authorId) => {
    const hide = () => set((state) => ({
      posts: state.posts.filter((post) => post.authorId !== authorId),
      following: state.following.filter((item) => item !== authorId),
    }));
    if (isDemoSession()) { hide(); return; }
    await blockAccount(authorId);
    hide();
    await get().load();
  },
}));
