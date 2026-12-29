import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '../ui/Card';
import { colors, fonts } from '../../constants/theme';
import { loadMyResults, type MatchResult } from '../../lib/campeonatos';


export function LeagueResults() {
  const focused = useIsFocused();
  const [matches, setMatches] = useState<MatchResult[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!focused) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const result = await loadMyResults();
        if (active) {
          setMatches(result);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) timer = setTimeout(refresh, 30000);
      }
    }
    void refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [focused]);

  const totals = matches?.reduce((summary, match) => {
    summary.goalsFor += match.goalsFor;
    summary.goalsAgainst += match.goalsAgainst;
    if (match.goalsFor > match.goalsAgainst) summary.wins++;
    else if (match.goalsFor === match.goalsAgainst) summary.draws++;
    else summary.losses++;
    return summary;
  }, { goalsFor: 0, goalsAgainst: 0, wins: 0, draws: 0, losses: 0 });

  return <Card style={styles.card}>
    <Text style={styles.title}>Resultados de liga</Text>
    {failed && <Text accessibilityRole="alert" style={styles.copy}>No se pudieron actualizar los resultados. Reintentando…</Text>}
    {!matches && !failed && <Text style={styles.copy}>Consultando resultados…</Text>}
    {matches?.length === 0 && <Text style={styles.copy}>Los marcadores aparecerán cuando tu liga vincule la cuenta de tu equipo y registre un resultado.</Text>}
    {!!matches?.length && totals && <>
      <Text style={styles.copy}>{matches.length} PJ · {totals.wins} PG · {totals.draws} PE · {totals.losses} PP</Text>
      <Text style={styles.copy}>{totals.goalsFor} goles a favor · {totals.goalsAgainst} goles en contra</Text>
      {matches.map((match) => <View key={match.id} style={styles.match}>
        <Text style={styles.result}>{match.goalsFor}–{match.goalsAgainst} frente a {match.opponent}</Text>
        <Text style={styles.copy}>{[match.competition, match.date].filter(Boolean).join(' · ')}</Text>
      </View>)}
    </>}
  </Card>;
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  title: { color: colors.txt, fontFamily: fonts.titleSemiBold, fontSize: 18 },
  copy: { color: colors.txt2, fontFamily: fonts.body, fontSize: 12 },
  match: { borderTopWidth: 1, borderTopColor: colors.linea, paddingTop: 8, gap: 3 },
  result: { color: colors.txt, fontFamily: fonts.bodyBold, fontSize: 14 },
});
