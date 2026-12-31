import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Pill } from '../../components/ui/Pill';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { ADMISSION_POLICIES, getAdmissionPolicy } from '../../constants/admission';
import { colors, fonts, radius, spacing } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { NivelAcreditacion } from '../../types';

const postulaciones = [
  { id: 'p1', equipo: 'Los Tornillos FC', comuna: 'Macul', categoria: 'Senior', jugadores: 12, fecha: 'Hoy, 10:24' },
  { id: 'p2', equipo: 'Deportivo Central', comuna: 'Ñuñoa', categoria: 'Junior', jugadores: 14, fecha: 'Ayer, 18:40' },
  { id: 'p3', equipo: 'Unión Grecia', comuna: 'Peñalolén', categoria: 'Dorado', jugadores: 11, fecha: '1 ago, 12:15' },
];

const equipos = [
  { nombre: 'Barrio Unido', estado: 'Al día', monto: 25000 },
  { nombre: 'Real Macul', estado: 'Pendiente', monto: 25000 },
  { nombre: 'Deportivo Sur', estado: 'Al día', monto: 25000 },
];

type ManagedCompetition = {
  id: string;
  nombre: string;
  dia: string;
  modalidad: string;
  categorias: CompetitionCategory[];
  sede: string;
  estado: string;
  acreditacionMinima: NivelAcreditacion;
};

type CompetitionCategory = {
  nombre: string;
  inicio: string;
  termino: string;
  cupos: number;
  equipos: string[];
};

const competitionDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const competitionModes = ['Fútbol 7', 'Fútbol 11', 'Futsal'];
const competitionCategories = ['Junior', 'Senior', 'Supersenior', 'Dorado'];

const demoCompetencias: ManagedCompetition[] = [
  { id: 'c1', nombre: 'Apertura Nocturno', dia: 'Mar', modalidad: 'Fútbol 7', sede: 'San Eugenio', estado: 'En curso', acreditacionMinima: 100, categorias: [
    { nombre: 'Junior', inicio: '19:00', termino: '20:30', cupos: 10, equipos: ['Barrio Unido', 'Deportivo Central', 'Atlético Oriente'] },
    { nombre: 'Senior', inicio: '20:30', termino: '22:00', cupos: 10, equipos: ['Los Tornillos FC', 'Real Macul', 'Unión Grecia'] },
    { nombre: 'Supersenior', inicio: '22:00', termino: '23:30', cupos: 8, equipos: ['Vieja Escuela', 'Cóndores FC'] },
  ] },
  { id: 'c2', nombre: 'Copa Senior', dia: 'Jue', modalidad: 'Fútbol 7', sede: 'Club Oriente', estado: 'En curso', acreditacionMinima: 60, categorias: [
    { nombre: 'Senior', inicio: '21:00', termino: '23:00', cupos: 10, equipos: ['Club Oriente', 'Deportivo Sur', 'Real Macul'] },
  ] },
  { id: 'c3', nombre: 'Copa Domingo', dia: 'Dom', modalidad: 'Fútbol 11', sede: 'La Florida', estado: 'Inscripciones', acreditacionMinima: 0, categorias: [
    { nombre: 'Supersenior', inicio: '10:00', termino: '14:00', cupos: 8, equipos: ['Cóndores FC', 'Vieja Escuela'] },
  ] },
];

const categoryDefaults = Object.fromEntries(competitionCategories.map((nombre, index) => [nombre, {
  inicio: `${19 + index}:00`, termino: `${20 + index}:30`, cupos: '10',
}])) as Record<string, { inicio: string; termino: string; cupos: string }>;

const competitionTotals = (competition: ManagedCompetition) => ({
  inscritos: competition.categorias.reduce((sum, category) => sum + category.equipos.length, 0),
  cupos: competition.categorias.reduce((sum, category) => sum + category.cupos, 0),
});

function Metric({ icon, value, label, detail, tone = colors.verde }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string; detail: string; tone?: string }) {
  return (
    <Card style={styles.metricCard}>
      <View style={styles.metricTop}><View style={styles.metricIcon}><Ionicons name={icon} color={tone} size={19} /></View><Text style={[styles.metricDetail, { color: tone }]}>{detail}</Text></View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </Card>
  );
}

function CompetitionCreator({ onSave, onCancel }: { onSave: (competition: ManagedCompetition) => void; onCancel: () => void }) {
  const [nombre, setNombre] = useState('');
  const [dia, setDia] = useState('');
  const [sede, setSede] = useState('');
  const [modalidad, setModalidad] = useState('Fútbol 7');
  const [acreditacionMinima, setAcreditacionMinima] = useState<NivelAcreditacion>(0);
  const [categorias, setCategorias] = useState<string[]>(['Junior']);
  const [categoryConfig, setCategoryConfig] = useState(categoryDefaults);
  const [error, setError] = useState('');

  function toggleCategory(category: string) {
    setCategorias((current) => current.includes(category) ? current.filter((item) => item !== category) : [...current, category]);
    setError('');
  }

  function updateCategory(category: string, field: 'inicio' | 'termino' | 'cupos', value: string) {
    setCategoryConfig((current) => ({ ...current, [category]: { ...current[category], [field]: value } }));
  }

  function save() {
    if (!nombre.trim() || !dia || !sede.trim() || categorias.length === 0) {
      setError('Completa el nombre, el día, la sede y elige al menos una categoría.');
      return;
    }
    onSave({
      id: `competition-${Date.now()}`,
      nombre: nombre.trim(),
      dia,
      modalidad,
      categorias: categorias.map((category) => ({
        nombre: category,
        inicio: categoryConfig[category].inicio || '--:--',
        termino: categoryConfig[category].termino || '--:--',
        cupos: Math.max(2, Number(categoryConfig[category].cupos) || 2),
        equipos: [],
      })),
      sede: sede.trim(),
      estado: 'Configuración',
      acreditacionMinima,
    });
  }

  return <Card style={styles.creatorCard}>
    <View style={styles.creatorHeader}><View><Text style={styles.cardEyebrow}>NUEVA COMPETENCIA</Text><Text style={styles.creatorTitle}>Una jornada, varias categorías</Text><Text style={styles.creatorLead}>Selecciona todas las divisiones que tendrá la competencia y define el bloque horario de cada una.</Text></View><Pressable onPress={onCancel} style={styles.closeCreator}><Ionicons name="close" color={colors.txt2} size={20} /></Pressable></View>
    <View style={styles.creatorFields}>
      <View style={styles.creatorFieldWide}><Text style={styles.fieldLabel}>Nombre</Text><TextInput value={nombre} onChangeText={setNombre} placeholder="Ej. Liga de los martes" placeholderTextColor={colors.txt3} style={styles.creatorInput} /></View>
      <View style={styles.creatorFieldWide}><Text style={styles.fieldLabel}>Día de juego</Text><View style={styles.choiceRow}>{competitionDays.map((item) => <Pressable key={item} onPress={() => setDia(item)} style={[styles.smallChoice, dia === item && styles.smallChoiceActive]}><Text style={[styles.smallChoiceText, dia === item && styles.smallChoiceTextActive]}>{item}</Text></Pressable>)}</View></View>
      <View style={styles.creatorFieldWide}><Text style={styles.fieldLabel}>Sede o dirección</Text><TextInput value={sede} onChangeText={setSede} placeholder="Ej. Club Oriente, Las Condes" placeholderTextColor={colors.txt3} style={styles.creatorInput} /></View>
      <View style={styles.creatorFieldWide}><Text style={styles.fieldLabel}>Modalidad</Text><View style={styles.choiceRow}>{competitionModes.map((item) => <Pressable key={item} onPress={() => setModalidad(item)} style={[styles.mediumChoice, modalidad === item && styles.smallChoiceActive]}><Text style={[styles.smallChoiceText, modalidad === item && styles.smallChoiceTextActive]}>{item}</Text></Pressable>)}</View></View>
      <View style={styles.creatorFieldWide}><Text style={styles.fieldLabel}>Categorías · puedes elegir varias</Text><View style={styles.choiceRow}>{competitionCategories.map((item) => { const selected = categorias.includes(item); return <Pressable key={item} onPress={() => toggleCategory(item)} style={[styles.categoryChoice, selected && styles.smallChoiceActive]}><Ionicons name={selected ? 'checkmark-circle' : 'add-circle-outline'} color={selected ? colors.verde : colors.txt3} size={15} /><Text style={[styles.smallChoiceText, selected && styles.smallChoiceTextActive]}>{item}</Text></Pressable>; })}</View></View>
      <View style={styles.creatorFieldWide}><Text style={styles.fieldLabel}>Quién puede postular</Text><Text style={styles.admissionHint}>Todos envían una postulación. Tú siempre decides si aceptar o rechazar.</Text><View style={styles.admissionChoices}>{ADMISSION_POLICIES.map((policy) => { const selected = acreditacionMinima === policy.value; return <Pressable key={policy.value} onPress={() => setAcreditacionMinima(policy.value)} style={[styles.admissionChoice, selected && styles.admissionChoiceActive]}><View style={[styles.admissionChoiceIcon, selected && styles.admissionChoiceIconActive]}><Ionicons name={policy.value === 100 ? 'shield-checkmark' : policy.value === 60 ? 'shield-half-outline' : 'people-outline'} color={selected ? '#FFFFFF' : colors.verde} size={18} /></View><View style={styles.admissionChoiceCopy}><Text style={[styles.admissionChoiceTitle, selected && styles.admissionChoiceTitleActive]}>{policy.label}</Text><Text style={styles.admissionChoiceText}>{policy.description}</Text></View><Text style={[styles.admissionPercent, selected && styles.admissionPercentActive]}>{policy.value}%</Text></Pressable>; })}</View></View>
      {categorias.length > 0 ? <View style={styles.categorySetupList}>{categorias.map((category) => <View key={category} style={styles.categorySetup}><View style={styles.categorySetupHeader}><View style={styles.categoryMark}><Ionicons name="people" color={colors.verde} size={15} /></View><View style={styles.categorySetupCopy}><Text style={styles.categorySetupTitle}>{category}</Text><Text style={styles.categorySetupHint}>Su horario, equipos y tabla serán independientes</Text></View><Pressable onPress={() => toggleCategory(category)}><Ionicons name="close-circle" color={colors.txt3} size={19} /></Pressable></View><View style={styles.categorySetupFields}><View style={styles.categoryTimeField}><Text style={styles.miniLabel}>Desde</Text><TextInput value={categoryConfig[category].inicio} onChangeText={(value) => updateCategory(category, 'inicio', value)} placeholder="20:00" placeholderTextColor={colors.txt3} style={styles.creatorInput} /></View><View style={styles.categoryTimeField}><Text style={styles.miniLabel}>Hasta</Text><TextInput value={categoryConfig[category].termino} onChangeText={(value) => updateCategory(category, 'termino', value)} placeholder="21:30" placeholderTextColor={colors.txt3} style={styles.creatorInput} /></View><View style={styles.categoryTimeField}><Text style={styles.miniLabel}>Cupos</Text><TextInput value={categoryConfig[category].cupos} onChangeText={(value) => updateCategory(category, 'cupos', value)} keyboardType="numeric" placeholder="10" placeholderTextColor={colors.txt3} style={styles.creatorInput} /></View></View></View>)}</View> : <View style={styles.noCategory}><Ionicons name="information-circle-outline" color={colors.premium} size={17} /><Text style={styles.noCategoryText}>Elige una o más categorías para configurar sus horarios.</Text></View>}
    </View>
    {error ? <Text style={styles.creatorError}>{error}</Text> : null}
    <View style={styles.creatorActions}><View style={styles.creatorButton}><Button label="Guardar competencia" onPress={save} /></View><Pressable onPress={onCancel} style={styles.cancelCreator}><Text style={styles.cancelCreatorText}>Cancelar</Text></Pressable></View>
  </Card>;
}

function CompetitionWorkspace({ competition, onClose }: { competition: ManagedCompetition; onClose: () => void }) {
  const [activeCategory, setActiveCategory] = useState(competition.categorias[0]?.nombre || '');
  const category = competition.categorias.find((item) => item.nombre === activeCategory) || competition.categorias[0];
  const admissionPolicy = getAdmissionPolicy(competition.acreditacionMinima);
  if (!category) return null;

  return <Card style={styles.workspaceCard}>
    <View style={styles.workspaceHeader}><View><Text style={styles.cardEyebrow}>CENTRO DE COMPETENCIA</Text><Text style={styles.workspaceTitle}>{competition.nombre}</Text><Text style={styles.workspaceLead}>{competition.dia} · {competition.modalidad} · {competition.sede}</Text></View><Pressable onPress={onClose} style={styles.closeCreator}><Ionicons name="close" color={colors.txt2} size={20} /></Pressable></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryTabs}>{competition.categorias.map((item) => { const selected = item.nombre === category.nombre; return <Pressable key={item.nombre} onPress={() => setActiveCategory(item.nombre)} style={[styles.categoryTab, selected && styles.categoryTabActive]}><Text style={[styles.categoryTabText, selected && styles.categoryTabTextActive]}>{item.nombre}</Text><Text style={[styles.categoryTabMeta, selected && styles.categoryTabMetaActive]}>{item.equipos.length}/{item.cupos} equipos · {item.inicio}</Text></Pressable>; })}</ScrollView>
    <View style={styles.workspaceNotice}><Ionicons name="layers-outline" color={colors.verde} size={18} /><Text style={styles.workspaceNoticeText}>Estás administrando solo <Text style={styles.workspaceNoticeStrong}>{category.nombre}</Text>. Los cambios de equipos, partidos y posiciones no afectan las otras categorías.</Text></View>
    <View style={styles.workspaceAdmission}><View style={styles.workspaceAdmissionIcon}><Ionicons name={competition.acreditacionMinima === 100 ? 'shield-checkmark' : 'shield-outline'} color={colors.verde} size={18} /></View><View style={styles.admissionChoiceCopy}><Text style={styles.panelTitle}>{admissionPolicy.label}</Text><Text style={styles.panelSubtitle}>{admissionPolicy.description}</Text></View><Pill label={`${competition.acreditacionMinima}% mínimo`} variant={competition.acreditacionMinima === 100 ? 'green' : 'dim'} /></View>
    <View style={styles.workspaceGrid}>
      <View style={styles.workspacePanel}><View style={styles.panelHead}><View style={styles.panelIcon}><Ionicons name="calendar-outline" color={colors.verde} size={18} /></View><View><Text style={styles.panelTitle}>Programación</Text><Text style={styles.panelSubtitle}>Bloque de {category.nombre}</Text></View></View><View style={styles.scheduleBlock}><Text style={styles.scheduleDay}>{competition.dia}</Text><Text style={styles.scheduleTime}>{category.inicio} — {category.termino}</Text><Text style={styles.scheduleVenue}>{competition.sede}</Text></View><Pressable style={styles.panelAction}><Text style={styles.panelActionText}>Programar partidos</Text><Ionicons name="add" color={colors.verde} size={16} /></Pressable></View>
      <View style={styles.workspacePanel}><View style={styles.panelHead}><View style={styles.panelIcon}><Ionicons name="people-outline" color={colors.verde} size={18} /></View><View><Text style={styles.panelTitle}>Equipos</Text><Text style={styles.panelSubtitle}>{category.equipos.length} inscritos · {category.cupos - category.equipos.length} cupos</Text></View></View>{category.equipos.length ? <View style={styles.teamList}>{category.equipos.slice(0, 4).map((team) => <View key={team} style={styles.teamRow}><Avatar label={team} size={28} /><Text style={styles.teamName}>{team}</Text><Ionicons name="chevron-forward" color={colors.txt3} size={14} /></View>)}</View> : <Text style={styles.panelEmpty}>Aún no hay equipos en esta categoría.</Text>}<Pressable style={styles.panelAction}><Text style={styles.panelActionText}>Gestionar equipos</Text><Ionicons name="arrow-forward" color={colors.verde} size={15} /></Pressable></View>
      <View style={styles.workspacePanel}><View style={styles.panelHead}><View style={styles.panelIcon}><Ionicons name="podium-outline" color={colors.verde} size={18} /></View><View><Text style={styles.panelTitle}>Planilla y tabla</Text><Text style={styles.panelSubtitle}>Clasificación de {category.nombre}</Text></View></View>{category.equipos.length ? <View style={styles.standings}><View style={styles.standingHeader}><Text style={styles.standingPos}>#</Text><Text style={styles.standingTeam}>Equipo</Text><Text style={styles.standingValue}>PJ</Text><Text style={styles.standingValue}>PTS</Text></View>{category.equipos.slice(0, 4).map((team, index) => <View key={team} style={styles.standingRow}><Text style={styles.standingPos}>{index + 1}</Text><Text numberOfLines={1} style={styles.standingTeam}>{team}</Text><Text style={styles.standingValue}>{Math.max(0, 3 - index)}</Text><Text style={styles.standingPoints}>{Math.max(0, 9 - index * 2)}</Text></View>)}</View> : <Text style={styles.panelEmpty}>La tabla se creará al agregar equipos.</Text>}<Pressable style={styles.panelAction}><Text style={styles.panelActionText}>Abrir planilla</Text><Ionicons name="arrow-forward" color={colors.verde} size={15} /></Pressable></View>
    </View>
  </Card>;
}

function CompetitionSummary({ competition, onOpen }: { competition: ManagedCompetition; onOpen: () => void }) {
  const totals = competitionTotals(competition);
  const firstCategory = competition.categorias[0];
  const lastCategory = competition.categorias[competition.categorias.length - 1];
  return <Card style={styles.competitionCard}><View style={styles.competitionTop}><View style={styles.competitionIcon}><Ionicons name="trophy-outline" color={colors.verde} size={19} /></View><Pill label={competition.estado} variant={competition.estado === 'En curso' ? 'green' : 'yellow'} /></View><Text style={styles.competitionName}>{competition.nombre}</Text><Text style={styles.competitionMeta}>{competition.dia} · {firstCategory?.inicio || '--:--'} — {lastCategory?.termino || '--:--'} · {competition.modalidad}</Text><View style={styles.categoryPills}>{competition.categorias.map((category) => <View key={category.nombre} style={styles.categoryPill}><Text style={styles.categoryPillText}>{category.nombre}</Text><Text style={styles.categoryPillTime}>{category.inicio}</Text></View>)}</View><View style={styles.competitionDivider} /><View style={styles.competitionDetail}><Ionicons name="people-outline" color={colors.txt3} size={15} /><Text style={styles.competitionDetailText}>{totals.inscritos}/{totals.cupos} equipos en {competition.categorias.length} {competition.categorias.length === 1 ? 'categoría' : 'categorías'}</Text></View><View style={styles.competitionDetail}><Ionicons name="shield-checkmark-outline" color={competition.acreditacionMinima === 100 ? colors.verde : colors.txt3} size={15} /><Text style={styles.competitionDetailText}>{getAdmissionPolicy(competition.acreditacionMinima).shortLabel}</Text></View><View style={styles.competitionDetail}><Ionicons name="location-outline" color={colors.txt3} size={15} /><Text style={styles.competitionDetailText}>{competition.sede}</Text></View><Pressable onPress={onOpen} style={styles.manageCompetition}><Text style={styles.manageCompetitionText}>Gestionar categorías</Text><Ionicons name="arrow-forward" color={colors.verde} size={15} /></Pressable></Card>;
}

function DemoDirigente() {
  const router = useRouter();
  const perfil = useAuthStore((state) => state.perfil);
  const nombreUsuario = useAuthStore((state) => state.nombre);
  const [managedCompetitions, setManagedCompetitions] = useState<ManagedCompetition[]>(() => perfil ? [] : demoCompetencias);
  const [showCreator, setShowCreator] = useState(false);
  const [openCompetitionId, setOpenCompetitionId] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 1000;
  const modelAnswer = perfil?.respuestas.modelo;
  const isMulti = Array.isArray(modelAnswer) ? modelAnswer.includes('Varias competencias') : true;
  const organizationName = String(perfil?.respuestas['Nombre de la liga u organización'] || 'Liga Premier Santiago');
  const profileName = nombreUsuario || 'Carlos';
  const currentName = organizationName;
  const currentInitials = currentName.split(' ').map((word) => word[0]).join('').slice(0, 3).toUpperCase();
  const totalTeams = managedCompetitions.reduce((sum, competition) => sum + competitionTotals(competition).inscritos, 0);
  const totalCapacity = managedCompetitions.reduce((sum, competition) => sum + competitionTotals(competition).cupos, 0);
  const hasCompetitions = managedCompetitions.length > 0;
  const actions: { icon: keyof typeof Ionicons.glyphMap; label: string; route?: '/dirigente/organizacion'; onPress?: () => void }[] = [
    ...((isMulti || !hasCompetitions) ? [{ icon: 'add-circle-outline' as const, label: isMulti ? 'Agregar competencia' : 'Crear mi campeonato', onPress: () => setShowCreator(true) }] : [{ icon: 'create-outline' as const, label: 'Editar campeonato' }]),
    { icon: 'people-outline', label: 'Equipo organizador', route: '/dirigente/organizacion' },
    { icon: 'calendar-outline', label: 'Programar fecha' },
    { icon: 'person-add-outline', label: 'Invitar equipo' },
  ];

  function saveCompetition(competition: ManagedCompetition) {
    setManagedCompetitions((current) => isMulti ? [...current, competition] : [competition]);
    setShowCreator(false);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={21} /></Pressable>
        <View style={styles.headerCopy}><Text style={styles.brand}>LIGUM DIRIGENTES</Text><Text style={styles.headerSubtitle}>Centro de administración</Text></View>
        <Pressable style={styles.notification}><Ionicons name="notifications-outline" color={colors.txt} size={21} /><View style={styles.notificationDot} /></Pressable>
        <Avatar label={profileName} size={40} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, desktop && styles.desktopContent]} showsVerticalScrollIndicator={false}>
        <View style={styles.welcomeRow}>
          <View style={styles.welcomeCopy}><Text style={styles.eyebrow}>PANEL DEL ORGANIZADOR</Text><Text style={styles.title}>Hola, {profileName.split(' ')[0]}</Text><Text style={styles.lead}>{hasCompetitions ? `Gestiona tus competencias de ${organizationName}.` : 'Tu cuenta está lista. Ahora crea tu primera competencia cuando quieras.'}</Text><View style={styles.modelBadge}><Ionicons name={isMulti ? 'layers-outline' : 'trophy-outline'} color={colors.verde} size={13} /><Text style={styles.modelBadgeText}>{isMulti ? 'VARIAS COMPETENCIAS' : 'UNA COMPETENCIA'}</Text></View></View>
          <View style={styles.leagueSelector}><View style={styles.leagueMark}><Text style={styles.leagueInitials}>{currentInitials}</Text></View><View style={styles.selectorCopy}><Text style={styles.leagueName}>{currentName}</Text><Text style={styles.leagueMeta}>{hasCompetitions ? `${managedCompetitions.length} ${managedCompetitions.length === 1 ? 'competencia' : 'competencias'}` : 'Sin competencias todavía'}</Text></View></View>
        </View>

        {hasCompetitions && <View style={[styles.metrics, desktop && styles.desktopMetrics]}>
          <Metric icon="trophy-outline" value={String(managedCompetitions.length)} label={managedCompetitions.length === 1 ? 'Competencia creada' : 'Competencias creadas'} detail={hasCompetitions ? 'Configuración independiente' : 'Comienza cuando quieras'} />
          <Metric icon="people-outline" value={`${totalTeams} / ${totalCapacity}`} label="Equipos inscritos" detail={hasCompetitions ? `${Math.max(0, totalCapacity - totalTeams)} cupos disponibles` : 'Sin equipos todavía'} />
          <Metric icon="document-text-outline" value={hasCompetitions && !perfil ? '7' : '0'} label="Postulaciones nuevas" detail={hasCompetitions && !perfil ? 'Requieren revisión' : 'Todo al día'} tone={colors.premium} />
        </View>}

        <View style={styles.portfolio}><View style={styles.portfolioHeader}><View><Text style={styles.portfolioTitle}>Mis competencias</Text><Text style={styles.sectionHint}>Una competencia puede reunir varias categorías el mismo día, cada una con gestión independiente.</Text></View>{(isMulti || !hasCompetitions) && !showCreator ? <View style={styles.addCompetitionButton}><Button label={hasCompetitions ? 'Agregar otra' : 'Crear competencia'} onPress={() => setShowCreator(true)} size="md" /></View> : null}</View>{showCreator ? <CompetitionCreator onSave={saveCompetition} onCancel={() => setShowCreator(false)} /> : null}{!hasCompetitions && !showCreator ? <Card style={styles.emptyState}><View style={styles.emptyIcon}><Ionicons name="trophy-outline" color={colors.verde} size={25} /></View><Text style={styles.emptyTitle}>Todavía no hay competencias</Text><Text style={styles.emptyText}>Crea una ficha corta y agrega todas las categorías que funcionarán durante la jornada.</Text><View style={styles.emptyButton}><Button label="Crear la primera" onPress={() => setShowCreator(true)} /></View></Card> : null}{hasCompetitions ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.competitionList}>{managedCompetitions.map((competition) => <CompetitionSummary key={competition.id} competition={competition} onOpen={() => setOpenCompetitionId(competition.id)} />)}</ScrollView> : null}{openCompetitionId ? <CompetitionWorkspace key={openCompetitionId} competition={managedCompetitions.find((item) => item.id === openCompetitionId)!} onClose={() => setOpenCompetitionId(null)} /> : null}</View>

        {hasCompetitions && perfil ? <View style={styles.nextSteps}><SectionHeader title="Siguiente paso" /><Text style={styles.sectionHint}>Avanza cuando lo necesites; no es obligatorio completar todo ahora.</Text><View style={styles.nextStepGrid}><Pressable style={styles.nextStepCard}><View style={styles.actionIcon}><Ionicons name="calendar-outline" color={colors.verde} size={21} /></View><View style={styles.nextStepCopy}><Text style={styles.nextStepTitle}>Programar la primera fecha</Text><Text style={styles.nextStepText}>Agrega partidos y canchas a esta competencia.</Text></View><Ionicons name="chevron-forward" color={colors.txt3} size={17} /></Pressable><Pressable style={styles.nextStepCard}><View style={styles.actionIcon}><Ionicons name="person-add-outline" color={colors.verde} size={21} /></View><View style={styles.nextStepCopy}><Text style={styles.nextStepTitle}>Invitar equipos</Text><Text style={styles.nextStepText}>Comparte el cupo o revisa postulaciones.</Text></View><Ionicons name="chevron-forward" color={colors.txt3} size={17} /></Pressable><Pressable onPress={() => router.push('/dirigente/organizacion')} style={styles.nextStepCard}><View style={styles.actionIcon}><Ionicons name="people-outline" color={colors.verde} size={21} /></View><View style={styles.nextStepCopy}><Text style={styles.nextStepTitle}>Agregar organizadores</Text><Text style={styles.nextStepText}>Invita apoyo y asigna permisos.</Text></View><Ionicons name="chevron-forward" color={colors.txt3} size={17} /></Pressable></View></View> : null}

        {hasCompetitions && !perfil && <View style={[styles.columns, desktop && styles.desktopColumns]}>
          <View style={styles.mainColumn}>
            <SectionHeader title="Postulaciones pendientes" action="Ver todas" />
            <Text style={styles.sectionHint}>Revisa el plantel y acepta a los equipos que cumplen los requisitos.</Text>
            {postulaciones.map((item) => (
              <Card key={item.id} style={styles.application}>
                <Avatar label={item.equipo} size={46} />
                <View style={styles.applicationInfo}><Text style={styles.applicationName}>{item.equipo}</Text><Text style={styles.applicationMeta}>{item.comuna} · {item.categoria} · {item.jugadores} jugadores</Text><Text style={styles.applicationDate}>{item.fecha}</Text></View>
                <View style={styles.applicationActions}><Pressable style={styles.rejectButton}><Ionicons name="close" color={colors.rojo} size={18} /></Pressable><Pressable style={styles.acceptButton}><Ionicons name="checkmark" color={colors.black} size={18} /><Text style={styles.acceptText}>Aceptar</Text></Pressable></View>
              </Card>
            ))}

            <View style={styles.section}><SectionHeader title="Equipos y mensualidades" action="Gestionar pagos" />
              <Card style={styles.paymentCard}>
                {equipos.map((equipo) => <View key={equipo.nombre} style={styles.paymentRow}><Avatar label={equipo.nombre} size={34} /><Text style={styles.paymentName}>{equipo.nombre}</Text><Text style={styles.paymentAmount}>${equipo.monto.toLocaleString('es-CL')}</Text><Pill label={equipo.estado} variant={equipo.estado === 'Al día' ? 'green' : 'yellow'} /></View>)}
              </Card>
            </View>
          </View>

          <View style={styles.sideColumn}>
            <SectionHeader title="Acciones rápidas" />
            <View style={styles.actionGrid}>{actions.map((action) => <Pressable key={action.label} onPress={() => action.onPress ? action.onPress() : action.route && router.push(action.route as '/dirigente/organizacion')} style={styles.action}><View style={styles.actionIcon}><Ionicons name={action.icon} color={colors.verde} size={21} /></View><Text style={styles.actionLabel}>{action.label}</Text><Ionicons name="chevron-forward" color={colors.txt3} size={16} /></Pressable>)}</View>

            <Card style={styles.nextDate}>
              <View style={styles.nextDateHeader}><View><Text style={styles.cardEyebrow}>PRÓXIMA COMPETENCIA</Text><Text style={styles.nextDateTitle}>{managedCompetitions[0].nombre}</Text></View><Pill label={`${competitionTotals(managedCompetitions[0]).inscritos}/${competitionTotals(managedCompetitions[0]).cupos} equipos`} variant="green" /></View>
              <View style={styles.divider} />
              <View style={styles.dateRow}><Ionicons name="calendar-outline" color={colors.verde} size={18} /><Text style={styles.dateText}>{managedCompetitions[0].dia}</Text></View>
              <View style={styles.dateRow}><Ionicons name="time-outline" color={colors.verde} size={18} /><Text style={styles.dateText}>{managedCompetitions[0].categorias.length} {managedCompetitions[0].categorias.length === 1 ? 'categoría' : 'categorías'} · desde {managedCompetitions[0].categorias[0]?.inicio}</Text></View>
              <View style={styles.dateRow}><Ionicons name="location-outline" color={colors.verde} size={18} /><Text style={styles.dateText}>{managedCompetitions[0].sede}</Text></View>
              <Button label="Ver programación" variant="outline" size="md" />
            </Card>

            <Card style={styles.healthCard}><View style={styles.healthTop}><Text style={styles.cardEyebrow}>SALUD DE LA LIGA</Text><Text style={styles.healthScore}>86%</Text></View><View style={styles.healthTrack}><View style={styles.healthFill} /></View><Text style={styles.healthText}>Buena ocupación y pagos mayormente al día.</Text></Card>
          </View>
        </View>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg }, header: { height: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, borderBottomWidth: 1, borderBottomColor: colors.linea, backgroundColor: colors.bg2 }, back: { width: 38, height: 38, borderRadius: 0, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }, headerCopy: { flex: 1 }, brand: { color: colors.verde, fontFamily: fonts.title, fontSize: 18, letterSpacing: 1 }, headerSubtitle: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11 }, notification: { width: 38, height: 38, borderRadius: 0, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }, notificationDot: { position: 'absolute', top: 8, right: 8, width: 7, height: 7, borderRadius: 0, backgroundColor: colors.rojo },
  content: { padding: spacing.md, paddingBottom: spacing.xxl }, desktopContent: { paddingHorizontal: 40, paddingVertical: 32, maxWidth: 1280, width: '100%', alignSelf: 'center' }, welcomeRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 18, marginBottom: spacing.lg }, welcomeCopy: { flexGrow: 1, flexShrink: 1, minWidth: 250 }, eyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1.2 }, title: { color: colors.txt, fontFamily: fonts.title, fontSize: 38 }, lead: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13 }, modelBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: colors.vdim, borderRadius: 0, paddingHorizontal: 10, paddingVertical: 6 }, modelBadgeText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: .6 }, leagueSelector: { minWidth: 260, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea, borderRadius: 0, padding: 10 }, leagueMark: { width: 40, height: 40, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, selectorCopy: { flex: 1 }, leagueInitials: { color: colors.verde, fontFamily: fonts.title, fontSize: 17 }, leagueName: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 }, leagueMeta: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg }, desktopMetrics: { flexDirection: 'row' }, metricCard: { flex: 1, minWidth: 150 }, metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, metricIcon: { width: 34, height: 34, borderRadius: 0, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, metricDetail: { fontFamily: fonts.bodySemiBold, fontSize: 11 }, metricValue: { color: colors.txt, fontFamily: fonts.title, fontSize: 28, marginTop: 12 }, metricLabel: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 },
  portfolio: { marginBottom: spacing.xl, gap: 12 }, portfolioHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }, portfolioTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 24 }, addCompetitionButton: { width: 150 }, emptyState: { alignItems: 'center', paddingVertical: 28 }, emptyIcon: { width: 52, height: 52, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, emptyTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 21, marginTop: 12 }, emptyText: { maxWidth: 390, color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 16, textAlign: 'center', marginTop: 5 }, emptyButton: { width: 180, marginTop: 16 }, competitionList: { gap: 10, paddingRight: spacing.md }, competitionCard: { width: 300 }, competitionTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, competitionIcon: { width: 36, height: 36, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, competitionName: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 19, marginTop: 12 }, competitionMeta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 15 }, categoryPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 }, categoryPill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 0, backgroundColor: colors.vdim, paddingHorizontal: 8, paddingVertical: 5 }, categoryPillText: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12 }, categoryPillTime: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 }, competitionDivider: { height: 1, backgroundColor: colors.linea, marginVertical: 11 }, competitionDetail: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 }, competitionDetailText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11 }, manageCompetition: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.linea }, manageCompetitionText: { color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 11 },
  creatorCard: { padding: spacing.lg }, creatorHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }, creatorTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 24, marginTop: 3 }, creatorLead: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 16 }, closeCreator: { width: 36, height: 36, borderRadius: 0, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, creatorFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 }, creatorField: { flexGrow: 1, flexBasis: 130 }, creatorFieldWide: { width: '100%' }, fieldLabel: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 11, marginBottom: 6 }, creatorInput: { height: 46, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg3, paddingHorizontal: 12, color: colors.txt, fontFamily: fonts.body, fontSize: 11 }, choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, smallChoice: { width: 42, height: 38, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, mediumChoice: { minWidth: 58, height: 38, paddingHorizontal: 10, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, categoryChoice: { minWidth: 82, height: 40, paddingHorizontal: 10, flexDirection: 'row', gap: 6, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, smallChoiceActive: { borderColor: colors.verde, backgroundColor: colors.vdim }, smallChoiceText: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 11 }, smallChoiceTextActive: { color: colors.verde }, admissionHint: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, marginBottom: 8 }, admissionChoices: { gap: 7 }, admissionChoice: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg3, padding: 10 }, admissionChoiceActive: { borderColor: colors.verde, backgroundColor: colors.vdim }, admissionChoiceIcon: { width: 38, height: 38, borderRadius: 0, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center' }, admissionChoiceIconActive: { backgroundColor: colors.verde }, admissionChoiceCopy: { flex: 1 }, admissionChoiceTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 11 }, admissionChoiceTitleActive: { color: colors.verde }, admissionChoiceText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 16, marginTop: 2 }, admissionPercent: { color: colors.txt3, fontFamily: fonts.titleSemiBold, fontSize: 15 }, admissionPercentActive: { color: colors.verde }, categorySetupList: { width: '100%', gap: 8 }, categorySetup: { borderWidth: 1, borderColor: colors.linea, borderRadius: 0, backgroundColor: colors.bg2, padding: 12 }, categorySetupHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 }, categoryMark: { width: 32, height: 32, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, categorySetupCopy: { flex: 1 }, categorySetupTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 11 }, categorySetupHint: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12, marginTop: 2 }, categorySetupFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }, categoryTimeField: { flex: 1, minWidth: 100 }, miniLabel: { color: colors.txt3, fontFamily: fonts.bodySemiBold, fontSize: 12, marginBottom: 5 }, noCategory: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 0, backgroundColor: '#FFF8E8', padding: 10 }, noCategoryText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11 }, creatorError: { color: colors.rojo, fontFamily: fonts.bodyMedium, fontSize: 11, marginTop: 10 }, creatorActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 18 }, creatorButton: { width: 190 }, cancelCreator: { padding: 10 }, cancelCreatorText: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 12 },
  workspaceCard: { padding: spacing.lg, marginTop: 4, borderColor: '#B9DBC7' }, workspaceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }, workspaceTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 25, marginTop: 3 }, workspaceLead: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, marginTop: 2 }, categoryTabs: { gap: 7, paddingVertical: 14 }, categoryTab: { minWidth: 142, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg3, paddingHorizontal: 12, paddingVertical: 10 }, categoryTabActive: { borderColor: colors.verde, backgroundColor: colors.vdim }, categoryTabText: { color: colors.txt2, fontFamily: fonts.bodyBold, fontSize: 12 }, categoryTabTextActive: { color: colors.verde }, categoryTabMeta: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12, marginTop: 3 }, categoryTabMetaActive: { color: colors.txt2 }, workspaceNotice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 0, backgroundColor: colors.vdim, padding: 10, marginBottom: 8 }, workspaceNoticeText: { flex: 1, color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 15 }, workspaceNoticeStrong: { color: colors.verde, fontFamily: fonts.bodyBold }, workspaceAdmission: { flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 10, marginBottom: 12 }, workspaceAdmissionIcon: { width: 34, height: 34, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, workspaceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, workspacePanel: { flex: 1, minWidth: 220, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 13 }, panelHead: { flexDirection: 'row', alignItems: 'center', gap: 9 }, panelIcon: { width: 34, height: 34, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, panelTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 11 }, panelSubtitle: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12, marginTop: 2 }, scheduleBlock: { borderRadius: 0, backgroundColor: colors.bg3, padding: 12, marginTop: 12 }, scheduleDay: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 11 }, scheduleTime: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 19, marginTop: 3 }, scheduleVenue: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, marginTop: 3 }, panelAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.linea, marginTop: 12, paddingTop: 10 }, panelActionText: { color: colors.verde, fontFamily: fonts.bodySemiBold, fontSize: 11 }, panelEmpty: { minHeight: 91, color: colors.txt3, fontFamily: fonts.body, fontSize: 11, lineHeight: 15, paddingTop: 16 }, teamList: { marginTop: 8 }, teamRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 7, borderBottomWidth: 1, borderBottomColor: colors.linea }, teamName: { flex: 1, color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 12 }, standings: { marginTop: 9 }, standingHeader: { flexDirection: 'row', alignItems: 'center', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.linea }, standingRow: { minHeight: 28, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.linea }, standingPos: { width: 24, color: colors.txt3, fontFamily: fonts.body, fontSize: 12 }, standingTeam: { flex: 1, color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 12 }, standingValue: { width: 30, color: colors.txt3, fontFamily: fonts.body, fontSize: 12, textAlign: 'center' }, standingPoints: { width: 30, color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12, textAlign: 'center' },
  nextSteps: { gap: 8, marginBottom: spacing.xl }, nextStepGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 }, nextStepCard: { flexGrow: 1, flexBasis: 250, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.card }, nextStepCopy: { flex: 1 }, nextStepTitle: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 11 }, nextStepText: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12, lineHeight: 16, marginTop: 2 },
  columns: { gap: spacing.lg }, desktopColumns: { flexDirection: 'row', alignItems: 'flex-start' }, mainColumn: { flex: 1.55, gap: 10 }, sideColumn: { flex: 1, gap: 12 }, sectionHint: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12 }, application: { flexDirection: 'row', alignItems: 'center', gap: 11 }, applicationInfo: { flex: 1 }, applicationName: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 18 }, applicationMeta: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11 }, applicationDate: { color: colors.txt3, fontFamily: fonts.body, fontSize: 12, marginTop: 4 }, applicationActions: { flexDirection: 'row', gap: 6 }, rejectButton: { width: 34, height: 34, borderRadius: 0, backgroundColor: '#422626', alignItems: 'center', justifyContent: 'center' }, acceptButton: { height: 34, borderRadius: 0, backgroundColor: colors.verde, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10 }, acceptText: { color: colors.black, fontFamily: fonts.bodyBold, fontSize: 11 },
  section: { marginTop: spacing.lg, gap: 10 }, paymentCard: { paddingVertical: 4 }, paymentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.linea }, paymentName: { flex: 1, color: colors.txt, fontFamily: fonts.bodyMedium, fontSize: 11 }, paymentAmount: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 12 }, actionGrid: { gap: 8 }, action: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.linea, borderRadius: 0, padding: 9 }, actionIcon: { width: 34, height: 34, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, actionLabel: { flex: 1, color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 11 },
  nextDate: { marginTop: 8 }, nextDateHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, cardEyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: .8 }, nextDateTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 22 }, divider: { height: 1, backgroundColor: colors.linea, marginVertical: 12 }, dateRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 10 }, dateText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 }, healthCard: { backgroundColor: colors.bg2 }, healthTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, healthScore: { color: colors.verde, fontFamily: fonts.title, fontSize: 22 }, healthTrack: { height: 7, backgroundColor: colors.bg3, borderRadius: 0, marginVertical: 10 }, healthFill: { width: '86%', height: '100%', backgroundColor: colors.verde, borderRadius: 0 }, healthText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11 },
});

export default function DirigenteScreen() {
  const { isAuthenticated, perfil } = useAuthStore();
  if (isAuthenticated && perfil?.respuestas.demo !== 'true') return <Redirect href="/dirigente/campeonatos" />;
  return <DemoDirigente />;
}
