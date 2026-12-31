import { Ionicons } from '@expo/vector-icons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TEAM_TOOLS } from '../../constants/account';
import { colors, fonts, radius } from '../../constants/theme';
import { RolCuenta, useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import { accountError, saveAccount } from '../../lib/account';
import { mapsSearchUrl, normalizeLocation } from '../../lib/maps';
import { getPendingSocialRole } from '../../lib/socialAuth';
import { isUuid } from '../../lib/social';

const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const locations = ['Las Condes, Santiago, Región Metropolitana', 'Ñuñoa, Santiago, Región Metropolitana', 'Macul, Santiago, Región Metropolitana', 'La Florida, Santiago, Región Metropolitana', 'Peñalolén, Santiago, Región Metropolitana', 'Providencia, Santiago, Región Metropolitana'];

type Values = Record<string, string>;

export default function RegisterScreen() {
  const router = useRouter();
  // Llega desde el enlace de una liga: la cuenta es de equipo y al terminar va directo a postular.
  const { liga } = useLocalSearchParams<{ liga?: string }>();
  const ligaDestino = typeof liga === 'string' && isUuid(liga) ? liga : null;
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 900;
  const complete = useAuthStore((state) => state.completarRegistro);
  const logout = useAuthStore((state) => state.logout);
  const [role, setRole] = useState<RolCuenta | null>(ligaDestino ? 'club' : null);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>({});
  const [categoriesSelected, setCategoriesSelected] = useState<string[]>([]);
  const [daysSelected, setDaysSelected] = useState<string[]>([]);
  const [objectives, setObjectives] = useState<string[]>([]);
  const [identityAccepted, setIdentityAccepted] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [adultAccepted, setAdultAccepted] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [otp, setOtp] = useState('');
  const [accountReady, setAccountReady] = useState(false);
  const total = role === 'liga' ? 4 : 5;

  useEffect(() => {
    logout();
    let active = true;
    // Una cuenta creada con Google o Facebook ya existe: solo falta completar el perfil.
    // Facebook puede no entregar el correo; entonces la persona escribe uno de contacto.
    supabase.auth.getUser().then(async ({ data }) => {
      if (!active || !data.user) return;
      const email = data.user.email ?? '';
      setAccountReady(true);
      if (email) setValues((v) => ({ ...v, 'Correo electrónico': email }));
      if (data.user.app_metadata?.provider && data.user.app_metadata.provider !== 'email') {
        const pending = await getPendingSocialRole().catch(() => null);
        if (active && pending) setRole((current) => current ?? pending);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [logout]);

  const setValue = (key: string, value: string) => { setValues((current) => ({ ...current, [key]: value })); setError(''); };
  const isIdentity = step === 1;

  function validate() {
    if (step === 0 && !role) return 'Selecciona el tipo de cuenta que quieres crear.';
    if (step === 1) {
      const required = role === 'liga'
        ? ['Nombre de la liga u organización', 'Nombre del organizador', 'Correo electrónico', 'Teléfono de contacto', 'Contraseña', 'Confirmar contraseña', 'Ubicación']
        : ['Nombre del equipo', 'Nombre del responsable', 'Correo electrónico', 'Teléfono de contacto', 'Contraseña', 'Confirmar contraseña', 'Ubicación'];
      const missing = required.filter((key) => !accountReady || !key.toLowerCase().includes('contraseña')).find((key) => !values[key]?.trim());
      if (missing) return `Completa “${missing}”.`;
      if (!values['Correo electrónico'].includes('@')) return 'Ingresa un correo electrónico válido.';
      if (!accountReady && values.Contraseña.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
      if (!accountReady && values.Contraseña !== values['Confirmar contraseña']) return 'Las contraseñas no coinciden.';
    }
    if (role === 'club' && step === 2 && (!categoriesSelected.length || !values.modalidad)) return 'Selecciona al menos una categoría y una modalidad de fútbol.';
    if (role === 'club' && step === 3 && (!daysSelected.length || !objectives.length)) return 'Selecciona al menos un día y una razón para usar Ligum.';
    if (role === 'liga' && step === 2 && !values.modelo) return 'Selecciona cómo administrarás tus competencias.';
    if (((role === 'club' && step === 4) || (role === 'liga' && step === 3)) && !values.rol_responsable) return 'Selecciona tu relación con la cuenta.';
    if (((role === 'club' && step === 4) || (role === 'liga' && step === 3)) && (!identityAccepted || !rulesAccepted || !adultAccepted)) return 'Confirma que eres mayor de edad, tu representación y acepta las normas de seguridad.';
    return '';
  }

  async function next() {
    if (saving) return;
    const validation = validate();
    if (validation) { setError(validation); return; }
    if (step < total - 1) { setStep((current) => current + 1); setError(''); return; }
    if (!role) return;
    const { Contraseña: _password, ['Confirmar contraseña']: _confirm, ...publicValues } = values;
    const name = role === 'liga' ? values['Nombre de la liga u organización'] : values['Nombre del equipo'];
    setSaving(true); setError('');
    try {
      if (!accountReady) {
        const accountEmail = values['Correo electrónico'].trim();
        if (!awaitingOtp) {
          const { data, error: signUpError } = await supabase.auth.signUp({ email: accountEmail, password: values.Contraseña });
          if (signUpError) throw signUpError;
          if (!data.session) {
            // With email confirmation on, an already registered address comes back without identities.
            if (data.user && data.user.identities?.length === 0) throw new Error('Ese correo ya tiene una cuenta. Inicia sesión.');
            setAwaitingOtp(true);
            return;
          }
        } else {
          if (!/^\d{6,8}$/.test(otp)) { setError('Ingresa el código enviado a tu correo.'); return; }
          const { error: otpError } = await supabase.auth.verifyOtp({ email: accountEmail, token: otp, type: 'signup' });
          if (otpError) throw otpError;
        }
        setAccountReady(true);
      }
      const saved = await saveAccount({ nombre: name, email: values['Correo electrónico'], rol: role, respuestas: { ...publicValues, categoria: role === 'club' ? categoriesSelected : [], dias: daysSelected, objetivos: objectives, funciones: role === 'club' ? [...TEAM_TOOLS] : [], estado_verificacion: 'Pendiente', nivel_acreditacion: '0', identidad_declarada: 'true', normas_aceptadas: 'true', mayor_de_edad: 'true', aceptacion_fecha: new Date().toISOString(), cuestionario_version: '1' } });
      complete(saved);
      router.replace(ligaDestino && role === 'club' ? `/reserva/${ligaDestino}` : '/');
    } catch (error) { setError(accountError(error)); }
    finally { setSaving(false); }
  }

  function back() {
    if (saving || awaitingOtp) { setError('Completa la verificación del correo antes de cambiar los datos del alta.'); return; }
    if (step > 0) { setStep((current) => current - 1); setError(''); return; }
    router.replace('/auth/login');
  }

  const titles = role === 'liga'
    ? ['Tipo de cuenta', 'Identidad de la liga', 'Modelo de gestión', 'Seguridad']
    : ['Tipo de cuenta', 'Identidad del equipo', 'Perfil deportivo', 'Prioridades', 'Seguridad'];

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}><Pressable onPress={back} style={styles.back}><Ionicons name="chevron-back" color={colors.txt} size={20} /></Pressable><View style={styles.logo}><View style={styles.logoMark}><Ionicons name="football" color="#FFFFFF" size={16} /></View><Text style={styles.logoText}>Ligum</Text></View><Text style={styles.counter}>{step + 1} / {total}</Text></View>
    <View style={styles.progress}><View style={[styles.progressFill, { width: `${((step + 1) / total) * 100}%` }]} /></View>
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={[styles.layout, desktop && styles.desktopLayout]}>
        {desktop ? <View style={styles.aside}><Text style={styles.asideEyebrow}>CREAR CUENTA</Text><Text style={styles.asideTitle}>{role === 'liga' ? 'Tu organización, bien estructurada.' : role === 'club' ? 'Tu equipo, con identidad propia.' : 'Dos tipos de cuenta. Sin confusiones.'}</Text><Text style={styles.asideCopy}>Ligum no crea perfiles de jugadores. Los jugadores se administran dentro del plantel privado de cada equipo.</Text><View style={styles.steps}>{titles.map((title, index) => <View key={title} style={styles.stepRow}><View style={[styles.stepDot, index <= step && styles.stepDotActive]}>{index < step ? <Ionicons name="checkmark" color="#FFFFFF" size={12} /> : <Text style={[styles.stepNumber, index <= step && styles.stepNumberActive]}>{index + 1}</Text>}</View><Text style={[styles.stepText, index === step && styles.stepTextActive]}>{title}</Text></View>)}</View></View> : null}
        <View style={styles.form}>
{step === 0 ? <RoleStep role={role} onSelect={(nextRole) => { setRole(nextRole); setValues((v): Values => accountReady ? { 'Correo electrónico': v['Correo electrónico'] } : {}); setCategoriesSelected([]); setDaysSelected([]); setObjectives([]); setIdentityAccepted(false); setRulesAccepted(false); setError(''); }} /> : null}
          {isIdentity && role ? <IdentityStep role={role} values={values} setValue={setValue} accountReady={accountReady} /> : null}
          {step === 2 && role === 'club' ? <SportStep values={values} setValue={setValue} categories={categoriesSelected} setCategories={setCategoriesSelected} /> : null}
          {step === 3 && role === 'club' ? <AvailabilityStep selected={daysSelected} setSelected={setDaysSelected} objectives={objectives} setObjectives={setObjectives} /> : null}
          {step === 2 && role === 'liga' ? <LeagueModelStep value={values.modelo} onSelect={(value) => setValue('modelo', value)} /> : null}
          {((step === 4 && role === 'club') || (step === 3 && role === 'liga')) ? <SecurityStep role={role} values={values} setValue={setValue} identityAccepted={identityAccepted} setIdentityAccepted={setIdentityAccepted} rulesAccepted={rulesAccepted} setRulesAccepted={setRulesAccepted} adultAccepted={adultAccepted} setAdultAccepted={setAdultAccepted} /> : null}
          {error ? <View style={styles.error}><Ionicons name="alert-circle-outline" color={colors.rojo} size={17} /><Text style={styles.errorText}>{error}</Text></View> : null}
          {awaitingOtp && !accountReady ? <View style={styles.notice}><View style={{ flex: 1 }}><Text style={styles.label}>Verifica tu correo: {values['Correo electrónico']}</Text><TextInput accessibilityLabel="Código de verificación" value={otp} onChangeText={setOtp} keyboardType="number-pad" maxLength={8} style={styles.input} placeholder="Código de verificación" /></View></View> : null}
          <Pressable accessibilityRole="button" disabled={saving} onPress={next} style={styles.primary}><Text style={styles.primaryText}>{saving ? 'Guardando…' : awaitingOtp && !accountReady ? 'Verificar y guardar mi perfil' : step === total - 1 ? 'Crear cuenta y entrar' : 'Continuar'}</Text><Ionicons name="arrow-forward" color="#FFFFFF" size={18} /></Pressable>
          <Pressable onPress={() => router.replace('/auth/login')} style={styles.loginLink}><Text style={styles.loginText}>¿Ya tienes cuenta? Inicia sesión</Text></Pressable>
        </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

function Header({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) { return <View style={styles.formHeader}><Text style={styles.eyebrow}>{eyebrow}</Text><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{copy}</Text></View>; }

function RoleStep({ role, onSelect }: { role: RolCuenta | null; onSelect: (role: RolCuenta) => void }) {
  return <><Header eyebrow="PASO INICIAL" title="¿Qué cuenta quieres crear?" copy="Equipo y liga son experiencias independientes. Elige la que te representa." /><View style={styles.roleCards}><RoleCard active={role === 'club'} icon="shirt-outline" title="Cuenta de equipo" tag="EQUIPO" copy="Para capitanes, delegados y administradores de un equipo." onPress={() => onSelect('club')} /><RoleCard active={role === 'liga'} icon="trophy-outline" title="Cuenta de liga" tag="ORGANIZADOR" copy="Para dueños y personas que administran una o varias competencias." onPress={() => onSelect('liga')} /></View><View style={styles.notice}><Ionicons name="information-circle-outline" color={colors.verde} size={18} /><Text style={styles.noticeText}>Una sola cuenta por equipo: la del capitán o delegado. Tus jugadores no necesitan cuenta; los invitas con un enlace y se suman al plantel.</Text></View></>;
}

function RoleCard({ active, icon, title, tag, copy, onPress }: { active: boolean; icon: keyof typeof Ionicons.glyphMap; title: string; tag: string; copy: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.roleCard, active && styles.roleCardActive]}><View style={[styles.roleIcon, active && styles.roleIconActive]}><Ionicons name={icon} color={active ? '#FFFFFF' : colors.verde} size={24} /></View><View style={styles.roleCopy}><Text style={styles.roleTag}>{tag}</Text><Text style={styles.roleTitle}>{title}</Text><Text style={styles.roleDescription}>{copy}</Text></View>{active ? <Ionicons name="checkmark-circle" color={colors.verde} size={22} /> : null}</Pressable>; }

function IdentityStep({ role, values, setValue, accountReady }: { role: RolCuenta; values: Values; setValue: (key: string, value: string) => void; accountReady: boolean }) {
  const fields = role === 'liga'
    ? ['Nombre de la liga u organización', 'Nombre del organizador', 'Correo electrónico', 'Teléfono de contacto', 'Contraseña', 'Confirmar contraseña']
    : ['Nombre del equipo', 'Nombre del responsable', 'Correo electrónico', 'Teléfono de contacto', 'Contraseña', 'Confirmar contraseña'];
  return <><Header eyebrow={role === 'liga' ? 'CUENTA DE LIGA' : 'CUENTA DE EQUIPO'} title={role === 'liga' ? 'Identifica tu organización' : 'Identifica tu equipo'} copy={role === 'liga' ? 'El nombre de la liga será el nombre visible del perfil. El organizador queda como responsable.' : 'El equipo será la identidad pública. El responsable administra la cuenta.'} />
    <View style={styles.fieldGrid}>{fields.filter((field) => !accountReady || !field.toLowerCase().includes('contraseña')).map((field) => <View key={field} style={[styles.field, field.includes('Nombre de la') || field.includes('Nombre del equipo') ? styles.fullField : null]}><Text style={styles.label}>{field}</Text><TextInput editable={!(accountReady && field === 'Correo electrónico')} value={values[field] || ''} onChangeText={(value) => setValue(field, value)} placeholder={field.includes('Contraseña') || field.includes('contraseña') ? 'Mínimo 6 caracteres' : `Escribe ${field.toLowerCase()}`} placeholderTextColor={colors.txt3} secureTextEntry={field.toLowerCase().includes('contraseña')} keyboardType={field.includes('Correo') ? 'email-address' : field.includes('Teléfono') ? 'phone-pad' : 'default'} autoCapitalize={field.includes('Correo') ? 'none' : 'sentences'} style={styles.input} /></View>)}</View>
    <LocationPicker value={values.Ubicación || ''} onSelect={(value) => setValue('Ubicación', value)} />
  </>;
}

function Choice({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceActive]}><Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} color={active ? colors.verde : colors.txt3} size={19} /><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>; }

function CheckChoice({ active, label, onPress, full = false }: { active: boolean; label: string; onPress: () => void; full?: boolean }) { return <Pressable onPress={onPress} style={[styles.choice, full && styles.fullChoice, active && styles.choiceActive]}><Ionicons name={active ? 'checkbox' : 'square-outline'} color={active ? colors.verde : colors.txt3} size={19} /><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>; }

function SportStep({ values, setValue, categories, setCategories }: { values: Values; setValue: (key: string, value: string) => void; categories: string[]; setCategories: (items: string[]) => void }) {
  const toggleCategory = (item: string) => setCategories(categories.includes(item) ? categories.filter((value) => value !== item) : [...categories, item]);
  return <><Header eyebrow="PERFIL DEPORTIVO" title="¿Cómo compite el equipo?" copy="Un equipo puede tener varias categorías, pero mantiene una modalidad principal." /><Text style={styles.groupLabel}>Categorías del equipo</Text><Text style={styles.groupHint}>Selecciona una o varias.</Text><View style={styles.choices}>{['Junior', 'Senior', 'Supersenior', 'Dorado'].map((item) => <CheckChoice key={item} label={item} active={categories.includes(item)} onPress={() => toggleCategory(item)} />)}</View><Text style={styles.groupLabel}>Modalidad de fútbol principal</Text><View style={styles.choices}>{['Fútbol 7', 'Fútbol 11', 'Futsal'].map((item) => <Choice key={item} label={item} active={values.modalidad === item} onPress={() => setValue('modalidad', item)} />)}</View></>;
}

function AvailabilityStep({ selected, setSelected, objectives, setObjectives }: { selected: string[]; setSelected: (days: string[]) => void; objectives: string[]; setObjectives: (items: string[]) => void }) {
  const objectiveOptions = ['Encontrar una liga', 'Administrar el plantel', 'Controlar pagos', 'Organizar amistosos', 'Coordinar convocatorias', 'Llevar estadísticas'];
  const toggle = (items: string[], item: string, update: (next: string[]) => void) => update(items.includes(item) ? items.filter((value) => value !== item) : [...items, item]);
  return <><Header eyebrow="PERSONALIZACIÓN" title="¿Cómo usarás Ligum?" copy="Tus respuestas nos ayudan a ordenar tu experiencia. No desactivan ninguna función." /><View style={styles.allToolsNotice}><Ionicons name="apps-outline" color={colors.verde} size={20} /><View style={styles.allToolsCopy}><Text style={styles.allToolsTitle}>Todas las herramientas están incluidas</Text><Text style={styles.allToolsText}>Calendario, asistencia, pagos, documentos, chat y estadísticas estarán disponibles desde el primer ingreso.</Text></View></View><Text style={styles.groupLabel}>Días disponibles</Text><View style={styles.days}>{days.map((day) => { const active = selected.includes(day); return <Pressable key={day} onPress={() => setSelected(active ? selected.filter((item) => item !== day) : [...selected, day])} style={[styles.day, active && styles.dayActive]}><Text style={[styles.dayText, active && styles.dayTextActive]}>{day}</Text></Pressable>; })}</View><Text style={styles.groupLabel}>¿Para qué usarás Ligum principalmente?</Text><Text style={styles.groupHint}>Selecciona una o varias prioridades. Podrás cambiarlas después.</Text><View style={styles.choices}>{objectiveOptions.map((item) => <CheckChoice key={item} label={item} active={objectives.includes(item)} onPress={() => toggle(objectives, item, setObjectives)} />)}</View></>;
}

function SecurityStep({ role, values, setValue, identityAccepted, setIdentityAccepted, rulesAccepted, setRulesAccepted, adultAccepted, setAdultAccepted }: { adultAccepted: boolean; setAdultAccepted: (value: boolean) => void; role: RolCuenta; values: Values; setValue: (key: string, value: string) => void; identityAccepted: boolean; setIdentityAccepted: (value: boolean) => void; rulesAccepted: boolean; setRulesAccepted: (value: boolean) => void }) {
  const roles = role === 'liga' ? ['Organizador principal', 'Administrador de la liga', 'Representante autorizado'] : ['Capitán del equipo', 'Delegado', 'Dueño o administrador'];
  return <><Header eyebrow="SEGURIDAD" title="Protejamos la comunidad" copy="La cuenta la administra un adulto responsable. Después podrás pedir la verificación manual en el Centro de Seguridad." /><View style={styles.securityCard}><View style={styles.securityIcon}><Ionicons name="shield-checkmark-outline" color={colors.verde} size={24} /></View><View style={styles.securityCopy}><Text style={styles.securityTitle}>Verificación manual</Text><Text style={styles.securityText}>Revisamos antecedentes públicos de la cuenta (redes, sitio web, referencias). No pedimos fotos de cédula ni documentos. Solo se publica la insignia.</Text></View></View><Text style={styles.groupLabel}>Tu relación con la cuenta</Text><View style={styles.choices}>{roles.map((item) => <Choice key={item} label={item} active={values.rol_responsable === item} onPress={() => setValue('rol_responsable', item)} />)}</View><View style={styles.confirmations}><CheckChoice full active={adultAccepted} label="Soy mayor de 18 años y responsable de esta cuenta. No publicaré datos ni fotos de menores sin autorización de sus padres o tutores." onPress={() => setAdultAccepted(!adultAccepted)} /><CheckChoice full active={identityAccepted} label={role === 'liga' ? 'Declaro que estoy autorizado para representar a esta liga u organización.' : 'Declaro que estoy autorizado para representar y administrar este equipo.'} onPress={() => setIdentityAccepted(!identityAccepted)} /><CheckChoice full active={rulesAccepted} label="Acepto las normas de convivencia, información verdadera y prevención de estafas de Ligum." onPress={() => setRulesAccepted(!rulesAccepted)} /></View><View style={styles.securityNote}><Ionicons name="lock-closed-outline" color={colors.azul} size={17} /><Text style={styles.securityNoteText}>Nunca envíes tu carné por chat, correo ni formularios: Ligum no lo pide.</Text></View></>;
}

function LeagueModelStep({ value, onSelect }: { value?: string; onSelect: (value: string) => void }) { return <><Header eyebrow="MODELO DE GESTIÓN" title="¿Qué vas a administrar?" copy="No te pediremos configurar torneos ahora. Primero creamos tu cuenta y después agregas competencias manualmente." /><View style={styles.roleCards}><RoleCard active={value === 'Una competencia'} icon="medal-outline" tag="SIMPLE" title="Una competencia" copy="Ideal para un campeonato o torneo puntual." onPress={() => onSelect('Una competencia')} /><RoleCard active={value === 'Varias competencias'} icon="layers-outline" tag="ORGANIZACIÓN" title="Varias competencias" copy="Para ligas con torneos por día, sede o categoría." onPress={() => onSelect('Varias competencias')} /></View></>;
}

function LocationPicker({ value, onSelect }: { value: string; onSelect: (value: string) => void }) {
  const normalized = normalizeLocation(value);
  const results = normalized.length > 1
    ? locations.filter((item) => item !== value && normalizeLocation(item).includes(normalized)).slice(0, 4)
    : [];
  return <View style={styles.location}>
    <Text style={styles.label}>Ubicación principal</Text>
    <View style={styles.locationInput}>
      <Ionicons name="search-outline" color={colors.txt3} size={18} />
      <TextInput accessibilityLabel="Ubicación principal" value={value} onChangeText={onSelect}
        placeholder="Escribe una comuna o dirección" placeholderTextColor={colors.txt3}
        maxLength={200} style={styles.locationText} />
    </View>
    {results.length > 0 && <View style={styles.results}>
      {results.map((item) => <Pressable accessibilityRole="button" key={item} onPress={() => onSelect(item)} style={styles.result}>
        <Ionicons name="location-outline" color={colors.verde} size={17} />
        <Text style={styles.resultTitle}>{item}</Text>
      </Pressable>)}
    </View>}
    {normalized.length > 1 && <Link href={mapsSearchUrl(value)} target="_blank" style={styles.loginText}>
      Buscar esta ubicación en Google Maps
    </Link>}
  </View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg }, header: { height: 76, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, borderBottomWidth: 1, borderBottomColor: colors.linea, backgroundColor: colors.bg2 },
  back: { width: 38, height: 38, borderRadius: 0, backgroundColor: colors.bg3, alignItems: 'center', justifyContent: 'center' }, logo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 11 }, logoMark: { width: 31, height: 31, borderRadius: 0, backgroundColor: colors.verde, alignItems: 'center', justifyContent: 'center' }, logoText: { color: colors.txt, fontFamily: fonts.title, fontSize: 19 }, counter: { color: colors.txt3, fontFamily: fonts.bodyBold, fontSize: 11 },
  progress: { height: 3, backgroundColor: colors.bg3 }, progressFill: { height: '100%', backgroundColor: colors.verde }, scroll: { flexGrow: 1 }, layout: { flex: 1, padding: 20 }, desktopLayout: { width: '100%', maxWidth: 1080, alignSelf: 'center', flexDirection: 'row', gap: 48, paddingHorizontal: 28, paddingVertical: 48 },
  aside: { width: 288 }, asideEyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1 }, asideTitle: { color: colors.txt, fontFamily: fonts.title, fontSize: 38, lineHeight: 51, letterSpacing: -1.1, marginTop: 16 }, asideCopy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 22, marginTop: 18 },
  steps: { marginTop: 32, gap: 16 }, stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, stepDot: { width: 30, height: 30, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, alignItems: 'center', justifyContent: 'center' }, stepDotActive: { backgroundColor: colors.verde, borderColor: colors.verde }, stepNumber: { color: colors.txt3, fontFamily: fonts.bodyBold, fontSize: 10 }, stepNumberActive: { color: '#FFFFFF' }, stepText: { color: colors.txt3, fontFamily: fonts.bodyMedium, fontSize: 12 }, stepTextActive: { color: colors.txt, fontFamily: fonts.bodyBold },
  form: { flex: 1, width: '100%', maxWidth: 590, alignSelf: 'center' }, formHeader: { marginBottom: 28 }, eyebrow: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1 }, title: { color: colors.txt, fontFamily: fonts.title, fontSize: 32, lineHeight: 43, letterSpacing: -.9, marginTop: 8 }, subtitle: { color: colors.txt2, fontFamily: fonts.body, fontSize: 13, lineHeight: 22, marginTop: 10 },
  roleCards: { gap: 16 }, roleCard: { minHeight: 120, flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, padding: 18 }, roleCardActive: { borderColor: '#83BCA0', backgroundColor: '#F1FAF5' }, roleIcon: { width: 48, height: 48, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, roleIconActive: { backgroundColor: colors.verde }, roleCopy: { flex: 1 }, roleTag: { color: colors.verde, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: .8 }, roleTitle: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 17, marginTop: 4 }, roleDescription: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12, lineHeight: 19, marginTop: 5 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, backgroundColor: colors.vdim, padding: 16, marginTop: 18 }, noticeText: { flex: 1, color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 18 },
  fieldGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }, field: { width: '48.5%', marginBottom: 18 }, fullField: { width: '100%' }, label: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 11, marginBottom: 8 }, input: { height: 54, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, paddingHorizontal: 15, color: colors.txt, fontFamily: fonts.body, fontSize: 13, outlineStyle: 'none' } as never,
  groupLabel: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 13, marginTop: 8, marginBottom: 6 }, groupHint: { color: colors.txt3, fontFamily: fonts.body, fontSize: 11, lineHeight: 18, marginBottom: 12 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 }, choice: { width: '48%', minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, paddingHorizontal: 12, paddingVertical: 10 }, choiceActive: { borderColor: '#83BCA0', backgroundColor: '#F1FAF5' }, choiceText: { flex: 1, color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 18 }, choiceTextActive: { color: colors.txt, fontFamily: fonts.bodySemiBold },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 }, day: { width: 50, height: 46, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center' }, dayActive: { backgroundColor: colors.verde, borderColor: colors.verde }, dayText: { color: colors.txt2, fontFamily: fonts.bodySemiBold, fontSize: 11 }, dayTextActive: { color: '#FFFFFF' },
  location: { marginTop: 8 }, locationInput: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, paddingHorizontal: 15 }, locationText: { flex: 1, height: '100%', color: colors.txt, fontFamily: fonts.body, fontSize: 13, outlineStyle: 'none' } as never, results: { borderRadius: 0, borderWidth: 1, borderColor: colors.linea, backgroundColor: colors.bg2, overflow: 'hidden', marginTop: 8 }, result: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.linea }, resultTitle: { color: colors.txt, fontFamily: fonts.bodySemiBold, fontSize: 12 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 0, backgroundColor: '#FCECEF', padding: 12, marginTop: 18 }, errorText: { flex: 1, color: colors.rojo, fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 18 }, primary: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 0, backgroundColor: colors.verde, shadowColor: colors.black, shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5, marginTop: 24 }, primaryText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.2 }, loginLink: { paddingVertical: 18 }, loginText: { color: colors.txt2, fontFamily: fonts.bodyMedium, fontSize: 11, textAlign: 'center' },
  allToolsNotice: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 0, backgroundColor: colors.vdim, padding: 16, marginBottom: 24 }, allToolsCopy: { flex: 1 }, allToolsTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12 }, allToolsText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 18, marginTop: 5 }, confirmations: { gap: 12 }, fullChoice: { width: '100%', minHeight: 64 }, securityCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 0, borderWidth: 1, borderColor: '#B9DBC7', backgroundColor: '#F3FAF6', padding: 18, marginBottom: 22 }, securityIcon: { width: 43, height: 43, borderRadius: 0, backgroundColor: colors.vdim, alignItems: 'center', justifyContent: 'center' }, securityCopy: { flex: 1 }, securityTitle: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 12 }, securityText: { color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 18, marginTop: 5 }, securityNote: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 0, backgroundColor: '#EEF3FF', padding: 16, marginTop: 18 }, securityNoteText: { flex: 1, color: colors.txt2, fontFamily: fonts.body, fontSize: 11, lineHeight: 18 },
});
