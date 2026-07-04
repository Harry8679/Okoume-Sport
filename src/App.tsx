import React, { useState, useMemo } from "react";
import { Trophy, Users, Calendar, Target, ArrowLeft, Shield, TrendingUp, MapPin, Zap, type LucideIcon } from "lucide-react";

/* ============================================================
   OKOUMÉ SPORT — maquette front-end (aucune vraie base de données)
   Toutes les données (clubs, joueurs, scores) sont générées
   de façon déterministe pour la démonstration.
   ============================================================ */

// ---------- Types ----------
type Position = "Gardien" | "Défenseur" | "Milieu" | "Attaquant";

interface Player {
  id: string;
  name: string;
  pos: Position;
  number: number;
  goals: number;
  assists: number;
}

interface Team {
  id: string;
  name: string;
  city: string;
  founded: number;
  stadium: string;
  capacity: number;
  styleJeu: string;
  players: Player[];
}

interface Match {
  id: string;
  journee: number;
  date: string;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
}

interface Standing {
  team: Team;
  mj: number;
  g: number;
  n: number;
  p: number;
  pts: number;
  bp: number;
  bc: number;
  diff: number;
}

interface Competition {
  id: string;
  label: string;
  short: string;
  color: string;
  seed: number;
  teamNames: string[];
}

interface PlayerWithTeam extends Player {
  teamName: string;
  teamId: string;
}

interface League {
  teams: Team[];
  matches: Match[];
  standings: Standing[];
  scorers: PlayerWithTeam[];
  assisters: PlayerWithTeam[];
  journees: number;
}

// ---------- RNG déterministe ----------
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}
function weightedPick<T>(rng: () => number, entries: { v: T; w: number }[]): T {
  const total = entries.reduce((s, e) => s + e.w, 0);
  let r = rng() * total;
  for (const e of entries) {
    if ((r -= e.w) <= 0) return e.v;
  }
  return entries[entries.length - 1].v;
}
function shuffle<T>(rng: () => number, arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const FIRST = ["Jean-Claude","Aristide","Ulrich","Denis","Franck","Guy-Bertrand","Yannick","Steevy","Bruno","Cédric","Aaron","Malick","Igor","Prince","Osée","Landry","Fabrice","Steve","Rodrigue","Junior","Emmanuel","Mathurin","Judicaël","Wilfried","Anicet","Merlin","Christ","Charly","Loïc","Kelly","Ghislain","Sedrick","Davy","Ronaldo","Prosper"];
const LAST = ["Mombo","Ndong","Obiang","Bekale","Moussavou","Nzue","Ognaligui","Mba","Ngoungou","Ivanga","Assoumou","Boulingui","Mabicka","Bignoumba","Nzeng","Okouyi","Mandji","Mengue","Andeme","Ella","Nguema","Meye","Owono","Sima","Ndoutoume","Mihindou","Otoung","Avome","Loubamono","Mouloungui"];
const CITIES = ["Libreville","Port-Gentil","Franceville","Oyem","Lambaréné","Mouila","Tchibanga","Koulamoutou","Makokou","Bitam","Ndjolé","Gamba"];
const STYLES = ["jeu offensif et rapide en transition","solidité défensive et contres tranchants","possession et constructions courtes","intensité physique et duels aériens","pressing haut et récupération rapide"];

const COMPETITIONS: Competition[] = [
  { id: "d1", label: "Ligue 1 Gabonaise", short: "D1", color: "#E8B84B", seed: 1001,
    teamNames: ["FC 105 Libreville","CF Mounana","US Bitam","AS Stade Mandji","Akwembe FC","Missile FC","AS Mangasport","Sogéa FC"] },
  { id: "d2", label: "Ligue 2 Gabonaise", short: "D2", color: "#5B9BD5", seed: 2002,
    teamNames: ["AS Manega","Cercle Mbéri Sportif","Delta Téléstar FC","Météor Sportive HO","AS Pélican","Ozoukou FC","Étoile de Ndjolé","FC Bakos"] },
  { id: "nat", label: "Championnat National", short: "NAT", color: "#6FA96A", seed: 3003,
    teamNames: ["JS Gamba","Renaissance FC Lambaréné","Wolé Étoile Oyem","Panthères Noires FC","Ouragan FC Tchibanga","Diamant Sportif Koulamoutou","US Makokou","Espoir FC Franceville"] },
];

function roundRobin(teams: string[]): [string, string][][] {
  const n = teams.length;
  const arr = [...teams];
  const rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const home = arr[i], away = arr[n - 1 - i];
      round.push(r % 2 === 0 ? [home, away] : [away, home]);
    }
    rounds.push(round);
    const fixed = arr[0];
    const rest = arr.slice(1);
    rest.unshift(rest.pop() as string);
    arr.splice(0, arr.length, fixed, ...rest);
  }
  return rounds;
}

function generateLeague(comp: Competition): League {
  const rng = mulberry32(comp.seed);
  const teams: Team[] = comp.teamNames.map((name, idx) => {
    const city = pick(rng, CITIES);
    const founded = 1958 + Math.floor(rng() * 55);
    const stadium = `Stade ${pick(rng, ["Municipal","Omnisports","de l'Amitié","Léon Mba","du 1er Août"])} de ${city}`;
    const capacity = 2000 + Math.floor(rng() * 18000);
    const styleJeu = pick(rng, STYLES);

    const positions: Position[] = [
      ...Array(2).fill("Gardien"),
      ...Array(7).fill("Défenseur"),
      ...Array(7).fill("Milieu"),
      ...Array(4).fill("Attaquant"),
    ];
    const numbers = shuffle(rng, Array.from({ length: 30 }, (_, i) => i + 1)).slice(0, 20);
    const players: Player[] = positions.map((pos, i) => ({
      id: `${comp.id}-${idx}-${i}`,
      name: `${pick(rng, FIRST)} ${pick(rng, LAST)}`,
      pos,
      number: numbers[i],
      goals: 0,
      assists: 0,
    }));
    return { id: `${comp.id}-team-${idx}`, name, city, founded, stadium, capacity, styleJeu, players };
  });

  const rounds = roundRobin(teams.map((t) => t.id));
  const teamById: Record<string, Team> = Object.fromEntries(teams.map((t) => [t.id, t]));
  const startDate = new Date(2026, 8, 6); // 6 sept 2026
  const matches: Match[] = [];
  let journee = 0;

  const allRounds: [string, string][][] = [...rounds, ...rounds.map((r) => r.map(([h, a]): [string, string] => [a, h]))];

  allRounds.forEach((round) => {
    journee += 1;
    const date = new Date(startDate);
    date.setDate(date.getDate() + (journee - 1) * 7);
    round.forEach(([homeId, awayId]) => {
      const home = teamById[homeId], away = teamById[awayId];
      const homeGoals = Math.floor(rng() * 4 + rng() * 0.6);
      const awayGoals = Math.floor(rng() * 3.4);

      function assignGoals(team: Team, count: number) {
        const pool = team.players
          .filter((p) => p.pos !== "Gardien")
          .map((p) => ({ v: p, w: p.pos === "Attaquant" ? 6 : p.pos === "Milieu" ? 3 : 1 }));
        for (let g = 0; g < count; g++) {
          const scorer = weightedPick(rng, pool);
          scorer.goals += 1;
          if (rng() > 0.28) {
            const assistPool = pool.filter((e) => e.v.id !== scorer.id);
            if (assistPool.length) weightedPick(rng, assistPool).assists += 1;
          }
        }
      }
      assignGoals(home, homeGoals);
      assignGoals(away, awayGoals);

      matches.push({
        id: `${comp.id}-m-${matches.length}`,
        journee,
        date: date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }),
        homeId, awayId, homeGoals, awayGoals,
      });
    });
  });

  const standings: Standing[] = teams.map((t) => {
    let mj = 0, g = 0, n = 0, bp = 0, bc = 0, pts = 0;
    matches.forEach((m) => {
      if (m.homeId === t.id) {
        mj++; bp += m.homeGoals; bc += m.awayGoals;
        if (m.homeGoals > m.awayGoals) { g++; pts += 3; } else if (m.homeGoals === m.awayGoals) { n++; pts += 1; }
      } else if (m.awayId === t.id) {
        mj++; bp += m.awayGoals; bc += m.homeGoals;
        if (m.awayGoals > m.homeGoals) { g++; pts += 3; } else if (m.homeGoals === m.awayGoals) { n++; pts += 1; }
      }
    });
    return { team: t, mj, g, n, p: mj - g - n, pts, bp, bc, diff: bp - bc };
  }).sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.bp - a.bp);

  const allPlayers: PlayerWithTeam[] = teams.flatMap((t) =>
    t.players.map((pl) => ({ ...pl, teamName: t.name, teamId: t.id }))
  );
  const scorers = [...allPlayers].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals).slice(0, 15);
  const assisters = [...allPlayers].filter((p) => p.assists > 0).sort((a, b) => b.assists - a.assists).slice(0, 15);

  return { teams, matches, standings, scorers, assisters, journees: journee };
}

// ---------- UI ----------
const BG = "#0B241A", CARD = "#123626", CARD2 = "#16412E", TEXT = "#F5F1E6", MUTED = "#9FB8AC", LINE = "#1E4F38";

function Crest({ name, color }: { name: string; color: string }) {
  const initials = name.split(" ").filter((w) => w.length > 1).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <div className="flex items-center justify-center rounded-full font-bold shrink-0"
      style={{ width: 40, height: 40, background: CARD2, color, border: `1px solid ${LINE}`, fontFamily: "Barlow Condensed, sans-serif" }}>
      {initials}
    </div>
  );
}

function Pill({ active, color, children, onClick }: { active: boolean; color: string; children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="px-4 py-1.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap"
      style={{
        background: active ? color : "transparent",
        color: active ? "#0B241A" : MUTED,
        border: `1px solid ${active ? color : LINE}`,
      }}>
      {children}
    </button>
  );
}

function StandingsTable({ standings, color }: { standings: Standing[]; color: string }) {
  return (
    <div className="overflow-x-auto rounded-xl" style={{ border: `1px solid ${LINE}` }}>
      <table className="w-full text-sm" style={{ minWidth: 560 }}>
        <thead>
          <tr style={{ color: MUTED }} className="text-left">
            <th className="px-3 py-2 font-medium">#</th>
            <th className="px-3 py-2 font-medium">Équipe</th>
            <th className="px-2 py-2 font-medium text-center">MJ</th>
            <th className="px-2 py-2 font-medium text-center">G</th>
            <th className="px-2 py-2 font-medium text-center">N</th>
            <th className="px-2 py-2 font-medium text-center">P</th>
            <th className="px-2 py-2 font-medium text-center">BP</th>
            <th className="px-2 py-2 font-medium text-center">BC</th>
            <th className="px-2 py-2 font-medium text-center">Diff</th>
            <th className="px-3 py-2 font-medium text-center">Pts</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s, i) => (
            <tr key={s.team.id} style={{ borderTop: `1px solid ${LINE}`, background: i === 0 ? "rgba(232,184,75,0.08)" : i >= standings.length - 2 ? "rgba(220,80,60,0.08)" : "transparent" }}>
              <td className="px-3 py-2" style={{ color: i === 0 ? color : MUTED }}>{i + 1}</td>
              <td className="px-3 py-2 font-semibold" style={{ color: TEXT }}>{s.team.name}</td>
              <td className="px-2 py-2 text-center" style={{ color: MUTED }}>{s.mj}</td>
              <td className="px-2 py-2 text-center" style={{ color: MUTED }}>{s.g}</td>
              <td className="px-2 py-2 text-center" style={{ color: MUTED }}>{s.n}</td>
              <td className="px-2 py-2 text-center" style={{ color: MUTED }}>{s.p}</td>
              <td className="px-2 py-2 text-center" style={{ color: MUTED }}>{s.bp}</td>
              <td className="px-2 py-2 text-center" style={{ color: MUTED }}>{s.bc}</td>
              <td className="px-2 py-2 text-center" style={{ color: MUTED }}>{s.diff > 0 ? `+${s.diff}` : s.diff}</td>
              <td className="px-3 py-2 text-center font-bold" style={{ color: TEXT }}>{s.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Fixtures({ matches, journees, teamsById, color }: { matches: Match[]; journees: number; teamsById: Record<string, Team>; color: string }) {
  const [j, setJ] = useState(1);
  const list = matches.filter((m) => m.journee === j);
  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-3 mb-3" style={{ scrollbarWidth: "thin" }}>
        {Array.from({ length: journees }, (_, i) => i + 1).map((n) => (
          <Pill key={n} active={n === j} color={color} onClick={() => setJ(n)}>J{n}</Pill>
        ))}
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px,1fr))" }}>
        {list.map((m) => {
          const home = teamsById[m.homeId], away = teamsById[m.awayId];
          return (
            <div key={m.id} className="rounded-lg p-3" style={{ background: CARD, border: `1px solid ${LINE}` }}>
              <div className="text-xs mb-2" style={{ color: MUTED }}>{m.date} · {home.stadium.split(" de ")[0]} de {home.city}</div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Crest name={home.name} color={color} />
                  <span className="text-sm font-medium truncate" style={{ color: TEXT }}>{home.name}</span>
                </div>
                <div className="px-3 font-bold text-lg" style={{ color, fontFamily: "Barlow Condensed, sans-serif" }}>
                  {m.homeGoals} – {m.awayGoals}
                </div>
                <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                  <span className="text-sm font-medium truncate text-right" style={{ color: TEXT }}>{away.name}</span>
                  <Crest name={away.name} color={color} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface RankItem extends Player {
  teamName: string;
  count: number;
}

function RankList({ items, label, icon: Icon, color }: { items: RankItem[]; label: string; icon: LucideIcon; color: string }) {
  const max = items[0]?.count || 1;
  return (
    <div className="rounded-xl p-4" style={{ background: CARD, border: `1px solid ${LINE}` }}>
      <div className="flex items-center gap-2 mb-3" style={{ color: MUTED }}>
        <Icon size={16} /> <span className="text-xs uppercase tracking-wide">{label}</span>
      </div>
      <div className="flex flex-col gap-2">
        {items.map((p, i) => (
          <div key={p.id} className="flex items-center gap-3">
            <span className="text-xs w-4" style={{ color: MUTED }}>{i + 1}</span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate" style={{ color: TEXT }}>{p.name}</div>
              <div className="text-xs truncate" style={{ color: MUTED }}>{p.teamName}</div>
            </div>
            <div className="flex items-center gap-2 w-24">
              <div className="h-1.5 rounded-full flex-1" style={{ background: LINE }}>
                <div className="h-1.5 rounded-full" style={{ width: `${(p.count / max) * 100}%`, background: color }} />
              </div>
              <span className="text-sm font-bold w-4 text-right" style={{ color: TEXT }}>{p.count}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamDetail({ team, color, onBack }: { team: Team; color: string; onBack: () => void }) {
  const groups: Position[] = ["Gardien", "Défenseur", "Milieu", "Attaquant"];
  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-2 mb-4 text-sm" style={{ color: MUTED }}>
        <ArrowLeft size={16} /> Retour aux équipes
      </button>
      <div className="rounded-xl p-5 mb-4" style={{ background: `linear-gradient(135deg, ${CARD2}, ${CARD})`, border: `1px solid ${LINE}` }}>
        <div className="flex items-center gap-3 mb-3">
          <Crest name={team.name} color={color} />
          <div>
            <h2 className="font-bold text-xl" style={{ color: TEXT, fontFamily: "Barlow Condensed, sans-serif" }}>{team.name}</h2>
            <div className="text-xs flex items-center gap-1" style={{ color: MUTED }}><MapPin size={12} />{team.city} · fondé en {team.founded}</div>
          </div>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: MUTED }}>
          Basé à {team.city}, {team.name} évolue au {team.stadium} (capacité {team.capacity.toLocaleString("fr-FR")} places).
          L'équipe est reconnue pour {team.styleJeu}.
        </p>
      </div>
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))" }}>
        {groups.map((g) => (
          <div key={g} className="rounded-xl p-4" style={{ background: CARD, border: `1px solid ${LINE}` }}>
            <div className="text-xs uppercase tracking-wide mb-2" style={{ color }}>{g}s</div>
            <div className="flex flex-col gap-1.5">
              {team.players.filter((p) => p.pos === g).map((p) => (
                <div key={p.id} className="flex items-center justify-between text-sm py-1" style={{ borderBottom: `1px solid ${LINE}` }}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 text-center rounded font-bold text-xs py-0.5" style={{ background: LINE, color: MUTED }}>{p.number}</span>
                    <span className="truncate" style={{ color: TEXT }}>{p.name}</span>
                  </div>
                  <span className="text-xs shrink-0" style={{ color: MUTED }}>{p.goals}B · {p.assists}P</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamsGrid({ teams, color, onSelect }: { teams: Team[]; color: string; onSelect: (t: Team) => void }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(230px,1fr))" }}>
      {teams.map((t) => (
        <button key={t.id} onClick={() => onSelect(t)} className="text-left rounded-xl p-4 transition-transform hover:-translate-y-0.5"
          style={{ background: CARD, border: `1px solid ${LINE}` }}>
          <div className="flex items-center gap-3 mb-2">
            <Crest name={t.name} color={color} />
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate" style={{ color: TEXT }}>{t.name}</div>
              <div className="text-xs" style={{ color: MUTED }}>{t.city}</div>
            </div>
          </div>
          <div className="text-xs" style={{ color: MUTED }}>Fondé en {t.founded} · {t.players.length} joueurs</div>
        </button>
      ))}
    </div>
  );
}

type TabId = "classement" | "calendrier" | "buteurs" | "passeurs" | "equipes";

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: "classement", label: "Classement", icon: Trophy },
  { id: "calendrier", label: "Calendrier", icon: Calendar },
  { id: "buteurs", label: "Buteurs", icon: Target },
  { id: "passeurs", label: "Passeurs", icon: TrendingUp },
  { id: "equipes", label: "Équipes", icon: Users },
];

export default function App() {
  const [compId, setCompId] = useState<string>("d1");
  const [tab, setTab] = useState<TabId>("classement");
  const [teamSel, setTeamSel] = useState<Team | null>(null);

  const comp = COMPETITIONS.find((c) => c.id === compId) as Competition;
  const league = useMemo(() => generateLeague(comp), [compId]);
  const teamsById = useMemo(() => Object.fromEntries(league.teams.map((t) => [t.id, t])), [league]);

  const ticker = useMemo(() => {
    const last = league.matches.filter((m) => m.journee === Math.max(1, league.journees - 6));
    return last.map((m) => `${teamsById[m.homeId].name} ${m.homeGoals}-${m.awayGoals} ${teamsById[m.awayId].name}`);
  }, [league, teamsById]);

  function changeComp(id: string) {
    setCompId(id);
    setTab("classement");
    setTeamSel(null);
  }

  return (
    <div className="min-h-screen w-full" style={{ background: BG, color: TEXT, fontFamily: "Inter, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap');
        @keyframes marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
        ::-webkit-scrollbar { height: 6px; width: 6px; }
        ::-webkit-scrollbar-thumb { background: ${LINE}; border-radius: 3px; }
      `}</style>

      <header style={{ borderBottom: `1px solid ${LINE}` }}>
        <div className="max-w-5xl mx-auto px-4 pt-6 pb-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="rounded-lg p-1.5" style={{ background: comp.color }}><Shield size={18} color={BG} /></div>
            <h1 className="font-extrabold text-2xl tracking-tight" style={{ fontFamily: "Barlow Condensed, sans-serif" }}>OKOUMÉ SPORT</h1>
          </div>
          <p className="text-sm" style={{ color: MUTED }}>Le football gabonais, toutes divisions — maquette de démonstration (données fictives)</p>
        </div>
        <div className="overflow-hidden" style={{ background: CARD, borderTop: `1px solid ${LINE}` }}>
          <div className="flex gap-8 py-2 whitespace-nowrap" style={{ animation: "marquee 40s linear infinite", width: "max-content" }}>
            {[...ticker, ...ticker].map((t, i) => (
              <span key={i} className="text-xs flex items-center gap-1.5" style={{ color: MUTED }}>
                <Zap size={11} color={comp.color} /> {t}
              </span>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5">
        <div className="flex gap-2 mb-5 flex-wrap">
          {COMPETITIONS.map((c) => (
            <Pill key={c.id} active={c.id === compId} color={c.color} onClick={() => changeComp(c.id)}>
              {c.label}
            </Pill>
          ))}
        </div>

        {teamSel ? (
          <TeamDetail team={teamSel} color={comp.color} onBack={() => setTeamSel(null)} />
        ) : (
          <>
            <div className="flex gap-2 mb-5 flex-wrap">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button key={t.id} onClick={() => setTab(t.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium"
                    style={{ background: active ? CARD2 : "transparent", color: active ? comp.color : MUTED, border: `1px solid ${active ? comp.color : LINE}` }}>
                    <Icon size={14} /> {t.label}
                  </button>
                );
              })}
            </div>

            {tab === "classement" && <StandingsTable standings={league.standings} color={comp.color} />}
            {tab === "calendrier" && <Fixtures matches={league.matches} journees={league.journees} teamsById={teamsById} color={comp.color} />}
            {tab === "buteurs" && (
              <RankList color={comp.color} icon={Target} label="Meilleurs buteurs"
                items={league.scorers.map((p) => ({ ...p, count: p.goals }))} />
            )}
            {tab === "passeurs" && (
              <RankList color={comp.color} icon={TrendingUp} label="Meilleurs passeurs"
                items={league.assisters.map((p) => ({ ...p, count: p.assists }))} />
            )}
            {tab === "equipes" && <TeamsGrid teams={league.teams} color={comp.color} onSelect={setTeamSel} />}
          </>
        )}

        <div className="text-center text-xs mt-10 pb-6" style={{ color: MUTED }}>
          Maquette conçue pour présentation institutionnelle — {comp.label} · saison 2026/2027 (données fictives)
        </div>
      </main>
    </div>
  );
}