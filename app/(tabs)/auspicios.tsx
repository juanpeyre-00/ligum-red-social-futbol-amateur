import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { Card } from '../../components/ui/Card';
import { Pill } from '../../components/ui/Pill';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { useAuthStore } from '../../store/useAuthStore';
import { Proximamente } from '../../components/Proximamente';
import { colors, fonts, radius, spacing } from '../../constants/theme';
import { mockAuspicios, mockOportunidades } from '../../lib/mockData';
import { Auspicio, EstadoAuspicio, UbicacionAuspicio } from '../../types';

const ubicaciones: UbicacionAuspicio[] = ['centro', 'pecho', 'manga', 'espalda'];
const ubicacionLabel: Record<UbicacionAuspicio, string> = {
  centro: 'Centro principal', pecho: 'Pecho superior', manga: 'Manga', espalda: 'Espalda',
};
const estadoVariant: Record<EstadoAuspicio, 'green' | 'yellow' | 'dim'> = {
  confirmado: 'green', negociacion: 'yellow', propuesto: 'dim',
};

function Money({ value }: { value: number }) {
  return <Text style={styles.money}>${value.toLocaleString('es-CL')}</Text>;
}

function DemoAuspiciosScreen() {
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 1000;
  const [auspicios, setAuspicios] = useState(mockAuspicios);
  const [oportunidades, setOportunidades] = useState(mockOportunidades);
  const total = useMemo(() => auspicios.reduce((sum, item) => sum + item.monto, 0), [auspicios]);
  const confirmados = useMemo(() => auspicios.filter((item) => item.estado === 'confirmado').reduce((sum, item) => sum + item.monto, 0), [auspicios]);

  function mover(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= auspicios.length) return;
    const next = [...auspicios];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    setAuspicios(next.map((item, itemIndex) => ({ ...item, prioridad: itemIndex + 1 })));
  }

  function cambiarUbicacion(id: string) {
    setAuspicios((current) => current.map((item) => {
      if (item.id !== id) return item;
      const index = ubicaciones.indexOf(item.ubicacion);
      return { ...item, ubicacion: ubicaciones[(index + 1) % ubicaciones.length] };
    }));
  }

  function agregar(oportunidad: Auspicio) {
    setAuspicios((current) => [...current, { ...oportunidad, prioridad: current.length + 1 }]);
    setOportunidades((current) => current.filter((item) => item.id !== oportunidad.id));
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={[styles.content, desktop && styles.desktopContent]} showsVerticalScrollIndicator={false}>
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <Text style={styles.eyebrow}>AUSPICIOS EN EQUIPO · DEMO</Text>
            <Text style={styles.title}>Haz rentable tu camiseta</Text>
            <Text style={styles.lead}>Combina varias pymes, define cuánto aporta cada una y ordénalas según la visibilidad que tendrán.</Text>
          </View>
          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>APORTE TOTAL PROYECTADO</Text>
            <Text style={styles.total}>${total.toLocaleString('es-CL')}</Text>
            <Text style={styles.totalMeta}>${confirmados.toLocaleString('es-CL')} ya confirmados</Text>
          </View>
        </View>

        <Card style={{ marginBottom: spacing.lg }}>
          <Text style={styles.eyebrow}>PAQUETE COMUNIDAD · PROPUESTA</Text>
          <Text style={styles.lead}>Para empresas, iglesias y otras organizaciones que organizan torneos. Incluye inscripción de equipos, calendario y tabla, más un espacio de auspicio identificado para quien financie el torneo.</Text>
        </Card>

        <View style={[styles.columns, desktop && styles.desktopColumns]}>
          <View style={styles.mainColumn}>
            <SectionHeader title={`Mis auspiciadores (${auspicios.length})`} action="Orden de prioridad" />
            <Text style={styles.helper}>El primero obtiene la ubicación más visible. Puedes cambiar la zona de cada marca.</Text>

            {auspicios.map((auspicio, index) => (
              <Card key={auspicio.id} style={styles.sponsorCard}>
                <View style={styles.priority}><Text style={styles.priorityNumber}>{index + 1}</Text></View>
                <View style={styles.sponsorInfo}>
                  <View style={styles.sponsorTitleRow}>
                    <Text style={styles.sponsorName}>{auspicio.pyme_nombre}</Text>
                    <Pill label={auspicio.estado} variant={estadoVariant[auspicio.estado]} />
                  </View>
                  <Text style={styles.sponsorMeta}>{auspicio.rubro} · {auspicio.comuna}</Text>
                  <View style={styles.cardFooter}>
                    <Money value={auspicio.monto} />
                    <Pressable onPress={() => cambiarUbicacion(auspicio.id)} style={styles.placementButton}>
                      <Ionicons name="shirt-outline" color={colors.verde} size={15} />
                      <Text style={styles.placementText}>{ubicacionLabel[auspicio.ubicacion]}</Text>
                      <Ionicons name="swap-horizontal" color={colors.txt3} size={14} />
                    </Pressable>
                  </View>
                </View>
                <View style={styles.orderButtons}>
                  <Pressable disabled={index === 0} onPress={() => mover(index, -1)} style={[styles.orderButton, index === 0 && styles.disabled]}><Ionicons name="chevron-up" color={colors.txt} size={18} /></Pressable>
                  <Pressable disabled={index === auspicios.length - 1} onPress={() => mover(index, 1)} style={[styles.orderButton, index === auspicios.length - 1 && styles.disabled]}><Ionicons name="chevron-down" color={colors.txt} size={18} /></Pressable>
                </View>
              </Card>
            ))}
          </View>

          <View style={styles.sideColumn}>
            <SectionHeader title="Vista de camiseta" />
            <Card style={styles.shirtCard}>
              <View style={styles.shirtSleeves}><View style={styles.sleeveLeft} /><View style={styles.sleeveRight} /></View>
              <View style={styles.shirt}>
                <View style={styles.collar} />
                {auspicios.slice(0, 4).map((item, index) => (
                  <View key={item.id} style={[styles.logoSlot, index === 0 ? styles.logoMain : index === 1 ? styles.logoTop : index === 2 ? styles.logoSide : styles.logoBottom]}>
                    <Text numberOfLines={1} style={styles.logoText}>{item.pyme_nombre}</Text>
                  </View>
                ))}
                <Text style={styles.teamName}>LOS TORNILLOS FC</Text>
              </View>
              <Text style={styles.previewNote}>Vista referencial. La ubicación final se acuerda con cada pyme.</Text>
            </Card>

            <Card style={styles.insightCard}>
              <Ionicons name="trending-up" color={colors.verde} size={22} />
              <View style={styles.insightCopy}>
                <Text style={styles.insightTitle}>Modelo multi-auspiciador</Text>
                <Text style={styles.insightText}>Reparte el costo entre varias pymes: baja la barrera de entrada y aumenta el ingreso total del equipo.</Text>
              </View>
            </Card>
          </View>
        </View>

        <View style={styles.opportunities}>
          <SectionHeader title="Pymes interesadas" action={`${oportunidades.length} disponibles`} />
          <Text style={styles.helper}>Agrega más auspiciadores hasta completar los espacios de tu indumentaria.</Text>
          <View style={[styles.opportunityGrid, desktop && styles.desktopOpportunityGrid]}>
            {oportunidades.map((item) => (
              <Card key={item.id} style={styles.opportunityCard}>
                <View style={styles.opportunityIcon}><Ionicons name="storefront-outline" color={colors.verde} size={22} /></View>
                <Text style={styles.opportunityName}>{item.pyme_nombre}</Text>
                <Text style={styles.sponsorMeta}>{item.rubro} · {item.comuna}</Text>
                <View style={styles.opportunityFooter}>
                  <Money value={item.monto} />
                  <Pressable onPress={() => agregar(item)} style={styles.addButton}><Ionicons name="add" color={colors.black} size={19} /><Text style={styles.addText}>Agregar</Text></Pressable>
                </View>
              </Card>
            ))}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xxl }, desktopContent: { paddingHorizontal: 40, paddingVertical: 32 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 18, marginBottom: spacing.xl }, headingCopy: { flex: 1, minWidth: 280, maxWidth: 680 },
  eyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.2 }, title: { color: colors.txt, fontFamily: fonts.title, fontSize: 40, lineHeight: 54 }, lead: { color: colors.txt2, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 5 },
  totalBox: { minWidth: 240, backgroundColor: colors.vdim, borderWidth: 1, borderColor: colors.verde, borderRadius: 0, padding: 15 }, totalLabel: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: .8 }, total: { color: colors.txt, fontFamily: fonts.title, fontSize: 31 }, totalMeta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10 },
  columns: { gap: spacing.lg }, desktopColumns: { flexDirection: 'row', alignItems: 'flex-start' }, mainColumn: { flex: 1.45, gap: 10 }, sideColumn: { flex: 1, gap: 12 }, helper: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, marginBottom: 5 },
  sponsorCard: { flexDirection: 'row', alignItems: 'center', gap: 12 }, priority: { width: 32, height: 32, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, priorityNumber: { color: colors.verde, fontFamily: fonts.title, fontSize: 18 }, sponsorInfo: { flex: 1 }, sponsorTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, sponsorName: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 19 }, sponsorMeta: { color: colors.txt3, fontFamily: fonts.body, fontSize: 10, marginTop: 2 }, cardFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 11 }, money: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 14 }, placementButton: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.bg3, borderRadius: 0, paddingHorizontal: 9, paddingVertical: 7 }, placementText: { color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 10 }, orderButtons: { gap: 6 }, orderButton: { width: 30, height: 30, borderRadius: 0, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: .25 },
  shirtCard: { alignItems: 'center', minHeight: 330, justifyContent: 'center', overflow: 'hidden' }, shirtSleeves: { position: 'absolute', top: 50, width: 260, flexDirection: 'row', justifyContent: 'space-between' }, sleeveLeft: { width: 62, height: 85, backgroundColor: colors.bg3, transform: [{ rotate: '22deg' }], borderRadius: 0 }, sleeveRight: { width: 62, height: 85, backgroundColor: colors.bg3, transform: [{ rotate: '-22deg' }], borderRadius: 0 }, shirt: { width: 180, height: 245, backgroundColor: colors.bg3, borderRadius: 0, alignItems: 'center', position: 'relative', overflow: 'hidden', borderWidth: 1, borderColor: colors.linea }, collar: { width: 52, height: 25, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, backgroundColor: colors.card }, logoSlot: { position: 'absolute', backgroundColor: colors.vdim, borderWidth: 1, borderColor: colors.verde, borderRadius: 0, paddingHorizontal: 6, paddingVertical: 4, maxWidth: 125 }, logoMain: { top: 82 }, logoTop: { top: 48, right: 18, maxWidth: 70 }, logoSide: { top: 126, left: 12, maxWidth: 65 }, logoBottom: { top: 160 }, logoText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, textTransform: 'uppercase' }, teamName: { position: 'absolute', bottom: 14, color: colors.txt3, fontFamily: fonts.titleSemiBold, fontSize: 10 }, previewNote: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, textAlign: 'center', marginTop: 12 },
  insightCard: { flexDirection: 'row', gap: 12, backgroundColor: colors.bg2 }, insightCopy: { flex: 1 }, insightTitle: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 }, insightText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 10, lineHeight: 16, marginTop: 3 },
  opportunities: { marginTop: spacing.xl, gap: 8 }, opportunityGrid: { gap: 10 }, desktopOpportunityGrid: { flexDirection: 'row' }, opportunityCard: { flex: 1, minWidth: 220 }, opportunityIcon: { width: 40, height: 40, backgroundColor: colors.vdim, borderRadius: 0, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }, opportunityName: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 18 }, opportunityFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }, addButton: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.verde, borderRadius: 0, paddingHorizontal: 10, paddingVertical: 7 }, addText: { color: colors.black, fontFamily: fonts.bodyBold, fontSize: 10 },
});

export default function AuspiciosScreen() {
  const { isAuthenticated, perfil } = useAuthStore();
  if (isAuthenticated && perfil?.respuestas.demo !== 'true') return <Proximamente title="Auspicios" copy="Estamos preparando un espacio para que ligas y equipos muestren a sus auspiciadores. Mientras tanto, puedes mencionarlos en tus publicaciones." icon="megaphone-outline" />;
  return <DemoAuspiciosScreen />;
}
