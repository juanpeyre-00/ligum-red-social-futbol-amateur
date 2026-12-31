import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { colors, fonts } from '../constants/theme';
import { supabase } from '../lib/supabase';

type Ad = { id: string; anunciante: string; titulo: string; texto: string | null; url: string | null };
const HOUSE: Ad = { id: 'house', anunciante: 'Ligum', titulo: 'Tu negocio aquí', texto: 'Auspicia con Ligum: llega a equipos y ligas de tu comuna.', url: 'mailto:juanpeyre@gmail.com?subject=Auspicio%20Ligum' };

// Anuncio identificado ("Auspiciado"). Solo se monta para cuentas del plan gratis.
export function AdCard({ slot }: { slot: number }) {
  const [ad, setAd] = useState<Ad>(HOUSE);
  useEffect(() => {
    let alive = true;
    supabase.from('anuncios').select('id,anunciante,titulo,texto,url').limit(10).then(({ data }) => {
      if (!alive || !data?.length) return;
      const pick = data[slot % data.length] as Ad;
      setAd(pick);
      supabase.rpc('registrar_impresion', { p_id: pick.id }).then(() => {}, () => {});
    }, () => {});
    return () => { alive = false; };
  }, [slot]);
  const open = () => { if (ad.url && /^(https:|mailto:)/.test(ad.url)) Linking.openURL(ad.url).catch(() => {}); };
  return <Pressable accessibilityRole="link" onPress={open} style={styles.card}>
    <View style={styles.tag}><Text style={styles.tagText}>AUSPICIADO</Text></View>
    <Text style={styles.advertiser}>{ad.anunciante}</Text>
    <Text style={styles.title}>{ad.titulo}</Text>
    {ad.texto ? <Text style={styles.copy}>{ad.texto}</Text> : null}
  </Pressable>;
}
const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.linea, borderStyle: 'dashed', backgroundColor: colors.bg2, padding: 14, gap: 4 },
  tag: { alignSelf: 'flex-start', backgroundColor: colors.vdim, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1 },
  advertiser: { color: colors.txt3, fontFamily: fonts.bodyMedium, fontSize: 12 },
  title: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 16 },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
});
