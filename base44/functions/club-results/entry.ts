import { createClientFromRequest } from 'npm:@base44/sdk@0.8.57';

async function findAll(entity, query) {
  const records = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const page = await entity.filter(query, 'id', pageSize, offset);
    records.push(...page);
    if (page.length < pageSize) return records;
  }
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const client = createClientFromRequest(request);
  const user = await client.auth.me().catch(() => null);
  if (!user?.email) return Response.json({ error: 'Sesión requerida' }, { status: 401 });

  try {
    const entity = client.asServiceRole.entities.SummerTournamentEntry;
    const memberships = await findAll(entity, { kind: 'team', clubEmail: user.email.trim().toLowerCase() });
    const results = new Map();

    for (const team of memberships) {
      if (!team.tournament || !team.created_by) continue;
      const owner = { created_by: team.created_by };
      const [tournament] = await entity.filter({ id: team.tournament, kind: 'tournament', ...owner }, 'id', 1);
      if (!tournament) continue;

      const scope = { tournament: tournament.id, ...owner };
      const [homeMatches, awayMatches, teams] = await Promise.all([
        findAll(entity, { kind: 'match', home: team.id, ...scope }),
        findAll(entity, { kind: 'match', away: team.id, ...scope }),
        findAll(entity, { kind: 'team', ...scope }),
      ]);
      const names = new Map(teams.map((row) => [row.id, row.name]));
      for (const match of [...homeMatches, ...awayMatches]) {
        if (match.home === match.away || !names.has(match.home) || !names.has(match.away)) continue;
        if (![match.homeGoals, match.awayGoals].every((n) => Number.isInteger(n) && n >= 0 && n <= 99)) continue;
        const home = match.home === team.id;
        results.set(match.id, {
          id: match.id,
          competition: tournament.name,
          opponent: names.get(home ? match.away : match.home),
          date: match.date,
          goalsFor: home ? match.homeGoals : match.awayGoals,
          goalsAgainst: home ? match.awayGoals : match.homeGoals,
          updatedAt: match.updated_date,
        });
      }
    }

    return Response.json({ matches: [...results.values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))) });
  } catch {
    return Response.json({ error: 'No se pudieron consultar los resultados' }, { status: 500 });
  }
});

