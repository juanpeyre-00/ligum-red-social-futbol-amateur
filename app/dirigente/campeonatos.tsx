import { Link, Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { colors, fonts } from '../../constants/theme';
import { createEntry, type Entry, linkClubAccount, loadEntries, saveScore as saveMatchScore } from '../../lib/campeonatos';
import { mapsSearchUrl } from '../../lib/maps';
import { useAuthStore } from '../../store/useAuthStore';


const modalities = ['Futbolito / Fútbol 7', 'Fútbol 5', 'Fútbol 8', 'Fútbol 11', 'Futsal', 'Otra'];
const formats = ['Todos contra todos', 'Fase de grupos', 'Eliminación directa', 'Grupos y eliminación'];
const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export default function TournamentScreen() {
  const profile = useAuthStore((state) => state.perfil);
  if (!profile) return <Redirect href="/auth/login" />;
  if (profile.rol !== 'liga') return <Redirect href="/" />;
  return <TournamentWorkspace key={profile.email} demo={profile.respuestas.demo === 'true'} />;
}

function TournamentWorkspace({ demo }: { demo: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState<Entry[] | null>(demo ? [] : null);
  const [selected, select] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [modality, setModality] = useState('');
  const [format, setFormat] = useState('');
  const [days, setDays] = useState<string[]>([]);
  const [team, setTeam] = useState('');
  const [home, setHome] = useState('');
  const [away, setAway] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      const code = (failure as { code?: string } | null)?.code;
      setError(code === '23505' ? 'Ya existe un equipo con ese nombre o correo en este campeonato.'
        : code === '42501' ? 'Tu cuenta no tiene permiso para esta acción. Solo las cuentas de liga activas pueden crear campeonatos.'
        : 'No se pudo completar la operación. Revisa tu conexión y vuelve a intentarlo.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function reload() {
    return run(async () => {
      setRows(await loadEntries());
    });
  }

  useEffect(() => {
    if (!demo) void reload();
  }, [demo]);

  const tournaments = rows?.filter((row) => row.kind === 'tournament') ?? [];
  const tournament = tournaments.find((row) => row.id === selected) ?? tournaments[0];
  const teams = rows?.filter((row) => row.kind === 'team' && row.tournament === tournament?.id) ?? [];
  const matches = rows?.filter((row) => row.kind === 'match' && row.tournament === tournament?.id) ?? [];

  function add(data: Omit<Entry, 'id'>, onSaved: (row: Entry) => void) {
    return run(async () => {
      const row = demo
        ? { ...data, id: String(Date.now()) }
        : await createEntry(data);
      setRows((current) => [...(current ?? []), row]);
      onSaved(row);
    });
  }

  function selectTournament(id: string) {
    select(id);
    setHome('');
    setAway('');
    setTeam('');
    setDate('');
  }

  async function saveScore(match: Entry, homeGoals: number, awayGoals: number) {
    await run(async () => {
      const score = { homeGoals, awayGoals };
      const updated = demo ? { ...match, ...score } : await saveMatchScore(match.id, homeGoals, awayGoals);
      setRows((current) => current?.map((row) => row.id === match.id ? updated : row) ?? []);
    });
  }

  const standings = teams.map((row) => {
    let points = 0;
    let played = 0;
    let difference = 0;
    for (const match of matches) {
      if (match.homeGoals == null || match.awayGoals == null) continue;
      if (row.id !== match.home && row.id !== match.away) continue;
      const delta = (match.homeGoals - match.awayGoals) * (row.id === match.home ? 1 : -1);
      difference += delta;
      played++;
      points += delta > 0 ? 3 : delta === 0 ? 1 : 0;
    }
    return { row, points, played, difference };
  }).sort((a, b) => b.points - a.points || b.difference - a.difference || (a.row.name ?? '').localeCompare(b.row.name ?? ''));

  return <Screen>
    <ScrollView contentContainerStyle={styles.page}>
      <Button label="Volver al panel" variant="ghost" onPress={() => router.replace('/liga-panel')} />
      <Text style={styles.title}>Campeonatos</Text>
      <Text style={styles.copy}>{demo ? 'Demo. Los datos se borran al salir.' : 'Área privada del organizador.'}</Text>
      {error ? <Text accessibilityRole="alert" style={styles.copy}>{error}</Text> : null}
      {rows === null ? <Button label={busy ? 'Cargando…' : 'Reintentar carga'} disabled={busy} onPress={reload} /> : <>
        <Card style={styles.card}>
          <Text style={styles.heading}>Crear campeonato</Text>
          <Field label="Nombre del campeonato" value={name} onChangeText={setName} />
          <Field label="Sede o dirección" value={venue} onChangeText={setVenue} />
          {venue.trim() ? <Link href={mapsSearchUrl(venue)} target="_blank" style={styles.mapLink}>Buscar sede en Google Maps</Link> : null}
          <Choices label="Modalidad" options={modalities} selected={[modality]} onSelect={setModality} />
          <Choices label="Formato" options={formats} selected={[format]} onSelect={setFormat} />
          {format && format !== formats[0] ? <Text style={styles.copy}>Programa los cruces manualmente. La tabla automática está disponible para todos contra todos.</Text> : null}
          <Choices label="Días de juego" options={weekdays} selected={days} onSelect={(day) =>
            setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])
          } />
          <Button label="Crear campeonato" disabled={busy || !name.trim() || !venue.trim() || !modality || !format || !days.length} onPress={() => add(
            { kind: 'tournament', name: name.trim(), venue: venue.trim(), modality, format, days: weekdays.filter((day) => days.includes(day)) },
            (row) => { selectTournament(row.id); setName(''); setVenue(''); },
          )} />
        </Card>
        {tournaments.length > 1 && <Card style={styles.card}>
          <Text style={styles.heading}>Seleccionar campeonato</Text>
          {tournaments.map((row) => <Button key={row.id} label={row.name ?? ''} disabled={busy} variant={row.id === tournament?.id ? 'primary' : 'outline'} onPress={() => selectTournament(row.id)} />)}
        </Card>}
        {tournament && <>
          <Text style={styles.heading}>{tournament.name} · {tournament.venue}</Text>
          {tournament.modality && <Text style={styles.copy}>{tournament.modality} · {tournament.format} · {tournament.days?.join(', ')}</Text>}
          {tournament.venue && <Link href={mapsSearchUrl(tournament.venue)} target="_blank" style={styles.mapLink}>Ver sede en Google Maps</Link>}
          <Card style={styles.card}>
            <Text style={styles.heading}>Equipos</Text>
            {teams.map((row) => demo ? <Text key={row.id} style={styles.copy}>{row.name}</Text> :
              <ClubLink key={row.id} team={row} busy={busy}
                usedEmails={teams.filter((item) => item.id !== row.id).map((item) => item.clubEmail)}
                onSave={(clubEmail) => run(async () => {
                  const updated = await linkClubAccount(row.id, clubEmail);
                  setRows((current) => current?.map((item) => item.id === row.id ? updated : item) ?? []);
                })} />
            )}
            <Field label="Nombre del equipo" value={team} onChangeText={setTeam} />
            <Button label="Agregar equipo" disabled={busy || !team.trim() || teams.some((row) => row.name?.toLowerCase() === team.trim().toLowerCase())} onPress={() => add(
              { kind: 'team', tournament: tournament.id, name: team.trim() }, () => setTeam(''),
            )} />
          </Card>
          <Card style={styles.card}>
            <Text style={styles.heading}>Programar partido</Text>
            {teams.length < 2 ? <Text style={styles.copy}>Agrega al menos dos equipos.</Text> : <>
              <Text style={styles.copy}>Local</Text>
              {teams.map((row) => <Button key={row.id} label={row.name ?? ''} variant={home === row.id ? 'primary' : 'outline'} disabled={busy || away === row.id} onPress={() => setHome(row.id)} />)}
              <Text style={styles.copy}>Visita</Text>
              {teams.map((row) => <Button key={row.id} label={row.name ?? ''} variant={away === row.id ? 'primary' : 'outline'} disabled={busy || home === row.id} onPress={() => setAway(row.id)} />)}
              <Field label="Fecha y hora local (ej. 15/01/2027 19:30)" value={date} onChangeText={setDate} maxLength={40} />
              <Button label="Guardar partido" disabled={busy || !home || !away || !date.trim()} onPress={() => add(
                { kind: 'match', tournament: tournament.id, home, away, date: date.trim() }, () => setDate(''),
              )} />
            </>}
          </Card>
          {matches.map((match) => <Score key={match.id} match={match} busy={busy}
            title={`${teams.find((row) => row.id === match.home)?.name} vs. ${teams.find((row) => row.id === match.away)?.name}`}
            onSave={(a, b) => saveScore(match, a, b)} />)}
          {(!tournament.format || tournament.format === formats[0]) && <Card style={styles.card}>
            <Text style={styles.heading}>Tabla de posiciones</Text>
            <Text style={styles.copy}>3 puntos por triunfo, 1 por empate. Desempate por diferencia de gol.</Text>
            {standings.map(({ row, played, points, difference }, index) => <Text key={row.id} style={styles.copy}>
              {index + 1}. {row.name} · {points} pts · {played} PJ · {difference} DG
            </Text>)}
          </Card>}
        </>}
      </>}
    </ScrollView>
  </Screen>;
}

function Choices({ label, options, selected, onSelect }: {
  label: string;
  options: string[];
  selected: string[];
  onSelect: (option: string) => void;
}) {
  return <View style={styles.card}>
    <Text style={styles.copy}>{label}</Text>
    <View style={styles.choices}>
      {options.map((option) => <Button key={option} style={styles.choice} size="md" label={option}
        variant={selected.includes(option) ? 'primary' : 'outline'} onPress={() => onSelect(option)} />)}
    </View>
  </View>;
}

function Field({ label, value, onChangeText, maxLength = 100 }: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  maxLength?: number;
}) {
  return <View>
    <Text style={styles.copy}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} maxLength={maxLength} style={styles.input} />
  </View>;
}

function ClubLink({ team, busy, usedEmails, onSave }: {
  team: Entry;
  busy: boolean;
  usedEmails: (string | undefined)[];
  onSave: (email: string) => void;
}) {
  const [email, setEmail] = useState(team.clubEmail ?? '');
  const normalized = email.trim().toLowerCase();
  const valid = !normalized || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  return <View style={styles.card}>
    <Text style={styles.copy}>{team.name} · {team.clubEmail ? 'Cuenta vinculada' : 'Sin cuenta vinculada'}</Text>
    <Field label={'Correo de la cuenta Ligum de ' + team.name} value={email} onChangeText={setEmail} maxLength={254} />
    <Button label={normalized ? 'Vincular cuenta' : 'Quitar vínculo'} variant="outline" size="md"
      disabled={busy || !valid || normalized === (team.clubEmail ?? '') || usedEmails.includes(normalized)}
      onPress={() => onSave(normalized)} />
  </View>;
}

function Score({ match, title, busy, onSave }: {
  match: Entry;
  title: string;
  busy: boolean;
  onSave: (home: number, away: number) => void;
}) {
  const [home, setHome] = useState(match.homeGoals?.toString() ?? '');
  const [away, setAway] = useState(match.awayGoals?.toString() ?? '');
  const valid = /^\d{1,2}$/.test(home) && /^\d{1,2}$/.test(away);
  const unchanged = Number(home) === match.homeGoals && Number(away) === match.awayGoals;
  return <Card style={styles.card}>
    <Text style={styles.heading}>{title}</Text>
    <Text style={styles.copy}>{match.date}</Text>
    <Field label="Goles del local" value={home} onChangeText={setHome} maxLength={2} />
    <Field label="Goles de la visita" value={away} onChangeText={setAway} maxLength={2} />
    <Button label="Guardar resultado" disabled={busy || !valid || unchanged} onPress={() => onSave(Number(home), Number(away))} />
  </Card>;
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 60, width: '100%', maxWidth: 760, alignSelf: 'center', gap: 14 },
  card: { gap: 10 },
  title: { fontFamily: fonts.title, fontSize: 32, color: colors.txt },
  heading: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.txt },
  copy: { fontFamily: fonts.body, fontSize: 14, color: colors.txt2 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { width: 'auto', paddingHorizontal: 12 },
  mapLink: { color: colors.verde, fontFamily: fonts.bodySemiBold, paddingVertical: 8 },
  input: { borderWidth: 1, borderColor: colors.linea, padding: 10, marginTop: 4, fontFamily: fonts.body, color: colors.txt },
});
