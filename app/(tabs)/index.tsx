import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { Avatar } from '../../components/ui/Avatar';
import { AdCard } from '../../components/AdCard';
import { useMiPerfilRow } from '../../lib/media';
import { colors, fonts } from '../../constants/theme';
import { addComment, loadComments, PostComment } from '../../lib/social';
import { loadDescubrir } from '../../lib/ligas';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import { SocialPost, useSocialStore } from '../../store/useSocialStore';

const communityStories = [
  { name: 'Liga Ñuñoa', accent: '#168657' },
  { name: 'Barrio Unido', accent: '#E0A122' },
  { name: 'Copa Oriente', accent: '#326BFF' },
  { name: 'Real Macul', accent: '#D94B61' },
  { name: 'Liga Cordillera', accent: '#815AC0' },
];

function Post({ post, demo }: { post: SocialPost; demo: boolean }) {
  const router = useRouter();
  const following = useSocialStore((s) => s.following);
  const me = useSocialStore((s) => s.me);
  const toggleFollow = useSocialStore((s) => s.toggleFollow);
  const toggleLike = useSocialStore((s) => s.toggleLike);
  const load = useSocialStore((s) => s.load);
  const followed = following.includes(post.authorId);
  const isResult = post.tag === 'RESULTADO';
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentError, setCommentError] = useState('');
  const [sending, setSending] = useState(false);
  const blockAuthor = useSocialStore((s) => s.blockAuthor);
  const [confirmBlock, setConfirmBlock] = useState<{ id: string; name: string } | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [blockError, setBlockError] = useState('');

  async function doBlock() {
    if (!confirmBlock || blocking) return;
    setBlocking(true); setBlockError('');
    try {
      await blockAuthor(confirmBlock.id);
      // Si bloqueé al autor, la publicación desaparece del feed junto con este componente.
      if (confirmBlock.id === post.authorId) return;
      setConfirmBlock(null);
      if (!demo) setComments(await loadComments(post.id));
    } catch { setBlockError('No pudimos bloquear esta cuenta. Inténtalo nuevamente.'); }
    finally { setBlocking(false); }
  }

  async function toggleComments() {
    const next = !open;
    setOpen(next);
    if (!next || demo) return;
    try { setComments(await loadComments(post.id)); setCommentError(''); }
    catch { setCommentError('No pudimos cargar los comentarios.'); }
  }
  async function sendComment() {
    if (!commentDraft.trim() || sending) return;
    setSending(true); setCommentError('');
    try { await addComment(post.id, commentDraft); setCommentDraft(''); setComments(await loadComments(post.id)); load(); }
    catch { setCommentError('No pudimos publicar tu comentario. Inténtalo nuevamente.'); }
    finally { setSending(false); }
  }

  return <View style={styles.post}>
    <View style={styles.postHead}><Avatar label={post.author} size={42} /><View style={styles.identity}><Text style={styles.author}>{post.author}</Text><Text style={styles.meta}>{post.role} · {post.time}</Text></View>{post.authorId !== me ? <Pressable accessibilityRole="button" onPress={() => toggleFollow(post.authorId)} style={({ pressed }) => [styles.followButton, pressed && styles.pressed]}><Text style={[styles.followText, followed && styles.followed]}>{followed ? 'Siguiendo' : '+ Seguir'}</Text></Pressable> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Reportar publicación"
        onPress={() => router.push({ pathname: '/seguridad/reportar', params: { target: 'Publicación de ' + post.author + ' (' + post.id + ')', postId: post.id } })}
        style={({ pressed }) => [styles.reportButton, pressed && styles.pressed]}>
        <Ionicons name="flag-outline" size={18} color={colors.txt2} />
      </Pressable>
      {post.authorId !== me ? <Pressable accessibilityRole="button" accessibilityLabel={'Bloquear a ' + post.author}
        onPress={() => { setBlockError(''); setConfirmBlock({ id: post.authorId, name: post.author }); }}
        style={({ pressed }) => [styles.reportButton, pressed && styles.pressed]}>
        <Ionicons name="ban-outline" size={18} color={colors.txt2} />
      </Pressable> : null}
    </View>
    {confirmBlock ? <View accessibilityRole="alert" style={styles.blockBox}>
      <Text style={styles.blockTitle}>¿Bloquear a {confirmBlock.name}?</Text>
      <Text style={styles.blockText}>No verán sus publicaciones ni comentarios entre ustedes, no podrán seguirse ni comentarse y se quitará el seguimiento. No le avisaremos. Puedes desbloquear desde Perfil › Cuentas bloqueadas.</Text>
      {blockError ? <Text style={[styles.meta, { color: colors.rojo }]}>{blockError}</Text> : null}
      <View style={styles.blockActions}>
        <Pressable accessibilityRole="button" onPress={() => setConfirmBlock(null)} style={({ pressed }) => [styles.blockCancel, pressed && styles.pressed]}><Text style={styles.blockCancelText}>Cancelar</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={blocking} onPress={doBlock} style={({ pressed }) => [styles.blockConfirm, blocking && styles.publishDisabled, pressed && styles.pressed]}><Text style={styles.blockConfirmText}>{blocking ? 'Bloqueando…' : 'Bloquear'}</Text></Pressable>
      </View>
    </View> : null}
    <Text style={styles.body}>{post.body}</Text>
    {post.event ? <View style={[styles.event, isResult && styles.resultEvent]}><View style={styles.eventIcon}><Ionicons name={post.tag === 'RESULTADO' ? 'football-outline' : 'trophy-outline'} size={24} color={colors.lima} /></View><View style={styles.identity}><Text style={styles.eventTag}>{post.tag || 'EN LA CANCHA'}</Text><Text style={[styles.eventTitle, isResult && styles.score]}>{post.event.title}</Text><Text style={styles.eventDetail}>{post.event.detail}</Text><Text style={styles.eventMeta}>{post.event.meta}</Text></View></View> : null}
    <View style={styles.counts}><Text style={styles.countText}>{post.likes.toLocaleString('es-CL')} me gusta</Text><Text style={styles.countText}>{post.comments} comentarios</Text></View>
    <View style={styles.postActions}><Pressable accessibilityRole="button" accessibilityLabel="Me gusta" accessibilityState={{ selected: post.liked }} onPress={() => toggleLike(post.id)} style={({ pressed }) => [styles.postAction, pressed && styles.pressed]}><Ionicons name={post.liked ? 'heart' : 'heart-outline'} size={19} color={post.liked ? colors.rojo : colors.txt2} /><Text style={styles.actionText}>Me gusta</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Comentar" accessibilityState={{ expanded: open }} onPress={toggleComments} style={({ pressed }) => [styles.postAction, pressed && styles.pressed]}><Ionicons name="chatbubble-outline" size={18} color={open ? colors.verde : colors.txt3} /><Text style={styles.actionText}>Comentar</Text></Pressable><View style={styles.postAction}><Ionicons name="paper-plane-outline" size={18} color={colors.txt3} /><Text style={styles.actionText}>Compartir</Text></View></View>
    {open ? <View style={styles.commentsBox}>
      {demo ? <Text style={styles.meta}>Los comentarios están disponibles con una cuenta real.</Text> : <>
        {comments.map((comment) => <View key={comment.id} style={styles.comment}><Text style={styles.commentAuthor}>{comment.author} <Text style={styles.meta}>· {comment.time}</Text>{comment.authorId !== me ? <Text accessibilityRole="button" accessibilityLabel={'Bloquear a ' + comment.author} onPress={() => { setBlockError(''); setConfirmBlock({ id: comment.authorId, name: comment.author }); }} style={styles.commentBlock}>  · Bloquear</Text> : null}</Text><Text style={styles.commentBody}>{comment.body}</Text></View>)}
        {!comments.length && !commentError ? <Text style={styles.meta}>Sé el primero en comentar.</Text> : null}
        {commentError ? <Text accessibilityRole="alert" style={[styles.meta, { color: colors.rojo }]}>{commentError}</Text> : null}
        <View style={styles.commentRow}><TextInput accessibilityLabel="Escribir comentario" value={commentDraft} onChangeText={setCommentDraft} maxLength={500} placeholder="Escribe un comentario" placeholderTextColor={colors.txt3} style={styles.commentInput} /><Pressable accessibilityRole="button" disabled={!commentDraft.trim() || sending} onPress={sendComment} style={({ pressed }) => [styles.publish, (!commentDraft.trim() || sending) && styles.publishDisabled, pressed && styles.pressed]}><Text style={styles.publishText}>{sending ? '…' : 'Enviar'}</Text></Pressable></View>
      </>}
    </View> : null}
  </View>;
}

export default function CommunityScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 1100;
  const { rol, perfil } = useAuthStore();
  const posts = useSocialStore((s) => s.posts);
  const addPost = useSocialStore((s) => s.addPost);
  const following = useSocialStore((s) => s.following);
  const me = useSocialStore((s) => s.me);
  const loading = useSocialStore((s) => s.loading);
  const loadError = useSocialStore((s) => s.error);
  const load = useSocialStore((s) => s.load);
  const startDemo = useSocialStore((s) => s.startDemo);
  const demo = perfil?.respuestas.demo === 'true';
  const { row: miRow } = useMiPerfilRow(!perfil?.respuestas.demo);
  const showAds = miRow?.plan === 'gratis';
  const [publishError, setPublishError] = useState('');
  const [publishing, setPublishing] = useState(false);
  useEffect(() => { if (demo) startDemo(); else load(); }, [demo, perfil?.email, load, startDemo]);
  const [descubrir, setDescubrir] = useState<{ id: string; nombre: string; comuna: string | null }[] | null>(null);
  useEffect(() => {
    if (demo || !desktop) return;
    supabase.auth.getUser().then(({ data }) => data.user ? loadDescubrir(data.user.id, 3) : []).then(setDescubrir).catch(() => setDescubrir([]));
  }, [demo, desktop]);
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<'all' | 'following'>('all');
  const isLeague = rol === 'liga';
  const accountName = String(perfil?.respuestas[isLeague ? 'Nombre de la liga u organización' : 'Nombre del equipo'] || perfil?.nombre || (isLeague ? 'Mi liga' : 'Mi equipo'));
  const visiblePosts = filter === 'following' ? posts.filter((p) => following.includes(p.authorId) || p.authorId === me) : posts;
  async function publish() {
    if (!draft.trim() || publishing) return;
    setPublishing(true); setPublishError('');
    try { await addPost(accountName, isLeague ? 'Liga' : 'Equipo', draft.trim()); setDraft(''); }
    catch { setPublishError('No pudimos publicar. Revisa tu conexión e inténtalo nuevamente.'); }
    finally { setPublishing(false); }
  }
  return <Screen><ScrollView contentContainerStyle={[styles.page, desktop && styles.desktopPage]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <View style={styles.feed}>
      <View style={styles.pageTitleRow}><View><Text style={styles.pageTitle}>Tu comunidad</Text><Text style={styles.pageSubtitle}>El fútbol que sigues, en un solo lugar.</Text></View><Ionicons name="football-outline" color={colors.verde} size={24} /></View>
      <View style={styles.welcome}><View style={styles.identity}><Text style={styles.welcomeTitle}>{isLeague ? 'Organiza tu próxima fecha' : 'Encuentra tu próxima liga'}</Text><Text style={styles.welcomeText}>{isLeague ? 'Competencias y equipos, siempre conectados.' : 'Conecta con ligas que juegan como tú.'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={isLeague ? 'Administrar liga' : 'Buscar ligas'} onPress={() => router.push(isLeague ? '/liga-panel' : '/buscar')} style={({ pressed }) => [styles.welcomeAction, pressed && styles.pressed]}><Ionicons name="arrow-forward" size={19} color={colors.lima} /></Pressable></View>
      <View style={styles.composer}><View style={styles.composerTop}><Avatar label={accountName} size={42} /><TextInput accessibilityLabel="Escribir publicación" multiline value={draft} onChangeText={setDraft} placeholder="¿Qué novedades tiene tu equipo o liga?" placeholderTextColor={colors.txt3} style={styles.composerInput} /></View><View style={styles.composerBottom}><Text style={[styles.composerHint, publishError ? { color: colors.rojo } : null]}>{publishError || 'Comparte con la comunidad'}</Text><Pressable accessibilityRole="button" disabled={!draft.trim() || publishing} onPress={publish} style={({ pressed }) => [styles.publish, (!draft.trim() || publishing) && styles.publishDisabled, pressed && styles.pressed]}><Text style={styles.publishText}>{publishing ? 'Publicando…' : 'Publicar'}</Text></Pressable></View></View>
      <View style={styles.filters}>{([{ key: 'all', label: 'Para ti' }, { key: 'following', label: 'Siguiendo' }] as const).map((item) => <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: filter === item.key }} onPress={() => setFilter(item.key)} style={({ pressed }) => [styles.filter, filter === item.key && styles.filterActive, pressed && styles.pressed]}><Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>{item.label}</Text></Pressable>)}</View>
      <View style={styles.posts}>{loadError ? <View style={styles.empty}><Text accessibilityRole="alert" style={styles.author}>{loadError}</Text><Pressable accessibilityRole="button" onPress={load}><Text style={styles.explore}>Reintentar</Text></Pressable></View> : null}{visiblePosts.map((post, idx) => <View key={post.id} style={{ gap: 12 }}><Post post={post} demo={demo} />{showAds && (idx + 1) % 3 === 0 ? <AdCard slot={idx} /> : null}</View>)}{!visiblePosts.length && !loading && !loadError ? <View style={styles.empty}><Text style={styles.author}>{filter === 'following' ? 'Aquí aparecerán las cuentas que sigas' : 'Aún no hay publicaciones'}</Text><Text style={styles.pageSubtitle}>{filter === 'following' ? 'Encuentra equipos y ligas en “Para ti”.' : 'Escribe la primera novedad de tu equipo o liga.'}</Text></View> : null}</View>
    </View>
    {desktop ? <View style={styles.rightColumn}><View style={styles.sideCard}><View style={styles.profileRow}><Avatar label={accountName} size={40} /><View style={styles.identity}><Text style={styles.author}>{accountName}</Text><Text style={styles.meta}>{isLeague ? 'Organizador de liga' : 'Equipo de fútbol'}</Text></View></View><Pressable onPress={() => router.push(isLeague ? '/liga-panel' : '/equipo')} style={styles.manage}><Text style={styles.manageText}>{isLeague ? 'Administrar mi liga' : 'Administrar mi equipo'}</Text><Ionicons name="arrow-forward" color={colors.verde} size={16} /></Pressable></View><View style={styles.sideCard}><Text style={styles.sideTitle}>Descubre tu comunidad</Text>{demo ? communityStories.slice(0, 3).map((story, index) => <Pressable key={story.name} onPress={() => router.push('/buscar')} style={styles.suggestion}><Avatar label={story.name} size={32} /><View style={styles.identity}><Text style={styles.suggestionName}>{story.name}</Text><Text style={styles.meta}>{index === 1 ? 'Equipo' : 'Liga'} · Santiago · demo</Text></View><Ionicons name="chevron-forward" color={colors.txt3} size={15} /></Pressable>) : descubrir === null ? null : descubrir.length === 0 ? <Text style={styles.meta}>Aún no hay otras ligas registradas. ¡Invita a la tuya!</Text> : descubrir.map((liga) => <Pressable key={liga.id} onPress={() => router.push(`/liga/${liga.id}`)} style={styles.suggestion}><Avatar label={liga.nombre} size={32} /><View style={styles.identity}><Text style={styles.suggestionName}>{liga.nombre}</Text><Text style={styles.meta}>Liga{liga.comuna ? ` · ${liga.comuna}` : ''}</Text></View><Ionicons name="chevron-forward" color={colors.txt3} size={15} /></Pressable>)}<Pressable onPress={() => router.push('/buscar')}><Text style={styles.explore}>Explorar ligas →</Text></Pressable></View><Pressable onPress={() => router.push('/legal')}><Text style={styles.footer}>Privacidad y seguridad · Ligum</Text></Pressable></View> : null}
  </ScrollView></Screen>;
}

const surface = {
  borderWidth: 1,
  borderColor: colors.linea,
  backgroundColor: colors.bg2,
  shadowColor: colors.bosqueProfundo,
  shadowOpacity: 0.10,
  shadowRadius: 9,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
};

const styles = StyleSheet.create({
  commentsBox: { borderTopWidth: 1, borderTopColor: colors.linea, marginHorizontal: 12, paddingVertical: 12, gap: 10 }, comment: { gap: 2 }, commentAuthor: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12 }, commentBody: { color: colors.txt, fontSize: 14, lineHeight: 20 }, commentRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, commentInput: { flex: 1, minWidth: 0, minHeight: 38, color: colors.txt, fontSize: 14, paddingHorizontal: 10, backgroundColor: colors.bg, outlineStyle: 'none' } as never,
  reportButton: { minWidth: 40, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  blockBox: { marginHorizontal: 16, marginBottom: 12, padding: 12, gap: 6, borderWidth: 1, borderColor: '#F0C2C8', backgroundColor: '#FFF5F6' },
  blockTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 14 },
  blockText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 17 },
  blockActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  blockCancel: { minHeight: 38, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  blockCancelText: { color: colors.txt2, fontFamily: fonts.bodyBold, fontSize: 13 },
  blockConfirm: { minHeight: 38, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.rojo },
  blockConfirmText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 13 },
  commentBlock: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12 },
  pressed: { backgroundColor: colors.vdim, opacity: 0.8 },
  resultEvent: { backgroundColor: colors.bosqueProfundo },
  eventIcon: { width: 42, height: 42, borderWidth: 1, borderColor: '#668676', alignItems: 'center', justifyContent: 'center' },
  score: { fontFamily: fonts.title, fontSize: 38, lineHeight: 51, fontVariant: ['tabular-nums'] },
  page: { width: '100%', alignItems: 'center', padding: 12, paddingBottom: 90 }, desktopPage: { maxWidth: 1060, alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-start', gap: 20, paddingHorizontal: 24, paddingTop: 20 }, feed: { width: '100%', maxWidth: 660, flex: 1, minWidth: 0 },
  pageTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }, pageTitle: { color: colors.bosqueProfundo, fontFamily: fonts.titleSemiBold, fontSize: 26 }, pageSubtitle: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 17, marginTop: 4 }, welcome: { borderLeftWidth: 3, borderLeftColor: colors.lima, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bosque, padding: 14, marginBottom: 12 }, welcomeTitle: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 13 }, welcomeText: { color: '#BCD2C4', fontFamily: fonts.body, fontSize: 12, lineHeight: 16, marginTop: 3 }, welcomeAction: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: '#244E39' },
  composer: { ...surface, padding: 14 }, composerTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, composerInput: { flex: 1, minWidth: 0, minHeight: 42, maxHeight: 140, color: colors.txt, fontSize: 15, lineHeight: 21, padding: 10, backgroundColor: colors.bg, outlineStyle: 'none' } as never, composerBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 10 }, composerHint: { flex: 1, color: colors.txt3, fontFamily: fonts.body, fontSize: 12 }, publish: { minHeight: 34, justifyContent: 'center', backgroundColor: colors.verde, paddingHorizontal: 16 }, publishDisabled: { backgroundColor: '#88AB98' }, publishText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 13 },
  filters: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.linea, marginBottom: 12, marginTop: 8 }, filter: { paddingHorizontal: 15, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' }, filterActive: { borderBottomColor: colors.verde }, filterText: { color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 12 }, filterTextActive: { color: colors.verde, fontFamily: fonts.bodyBold }, posts: { gap: 12 }, post: { ...surface }, postHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 }, identity: { flex: 1, minWidth: 0 }, author: { color: colors.txt, fontWeight: '700', fontSize: 16, lineHeight: 21 }, meta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 16, marginTop: 2 }, followButton: { paddingVertical: 10, paddingLeft: 8 }, followText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12 }, followed: { color: colors.txt3 }, body: { color: colors.txt, fontSize: 15, lineHeight: 23, paddingHorizontal: 16, paddingBottom: 12 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginBottom: 14, padding: 14, borderLeftWidth: 3, borderLeftColor: colors.lima, backgroundColor: colors.bosque }, eventTag: { color: colors.lima, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: .7 }, eventTitle: { color: '#FFFFFF', fontFamily: fonts.titleSemiBold, fontSize: 20, lineHeight: 26, marginTop: 5 }, eventDetail: { color: '#D9E8DF', fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 17, marginTop: 4 }, eventMeta: { color: '#AFCCBC', fontFamily: fonts.body, fontSize: 12, lineHeight: 16, marginTop: 2 }, counts: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 9 }, countText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 }, postActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.linea, marginHorizontal: 12 }, postAction: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, actionText: { color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 12 },
  rightColumn: { width: 260, flexGrow: 0, flexShrink: 0, gap: 14 }, sideCard: { backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.linea, padding: 15 }, profileRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, manage: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: colors.linea, marginTop: 14, paddingTop: 14 }, manageText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12 }, sideTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12, marginBottom: 8 }, suggestion: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 9 }, suggestionName: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 }, explore: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12, marginTop: 10 }, footer: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12, textAlign: 'center' }, empty: { padding: 20, backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.linea },
});
