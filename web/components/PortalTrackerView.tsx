"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PortalTrackerFile, TeamRef, TrackerPlayer } from "@/lib/types";
import { fmt, fmtInt } from "@/lib/format";
import TeamBadge from "./TeamBadge";
import { Chips, Segmented } from "./Tabs";
import { Callout, Empty, StatCard } from "./ui";

type Refs = Record<string, TeamRef & { level?: string | null; conference?: string | null }>;
type Status = "all" | "available" | "committed";
type SortKey = "rating" | "epa" | "date" | "name";
const GROUPS = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "DB", "ST"];
/** Filter group: interior linemen count as OL, kickers/punters/snappers as special teams. */
const groupOf = (g: string) => (g === "IOL" ? "OL" : ["K", "P", "LS", "KR", "PR"].includes(g) ? "ST" : g);
const n = (v: number | undefined) => v ?? 0;
const TZ = "America/New_York";
const etDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD

/** "Mon, Jan 4" from a YYYY-MM-DD date (read as a calendar date, not shifted by time zone). */
function day(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
function shortDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ }) : "—";
}

/** One line summing up a player's production this season, led by what he does most. */
export function production(p: TrackerPlayer): string {
  const parts: string[] = [];
  if (n(p.att) >= 20) parts.push(`${fmtInt(n(p.passYds))} pass yds, ${n(p.passTd)} TD, ${n(p.passInt)} INT`);
  if (n(p.rushYds) >= 50 || (p.grp === "RB" && n(p.car) > 0)) parts.push(`${fmtInt(n(p.rushYds))} rush yds, ${n(p.rushTd)} TD`);
  if (n(p.rec) > 0) parts.push(`${n(p.rec)} rec, ${fmtInt(n(p.recYds))} yds, ${n(p.recTd)} TD`);
  if (n(p.tkl) >= 5 || (["DL", "LB", "DB"].includes(p.grp) && n(p.tkl) > 0)) {
    const extra = [n(p.tfl) ? `${fmt(n(p.tfl), 1)} TFL` : "", n(p.sacks) ? `${fmt(n(p.sacks), 1)} sk` : "", n(p.int) ? `${n(p.int)} INT` : ""].filter(Boolean);
    parts.push([`${n(p.tkl)} tkl`, ...extra].join(", "));
  }
  return parts.slice(0, 2).join(" · ") || "—";
}

export default function PortalTrackerView({ data, refs }: { data: PortalTrackerFile; refs: Refs }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [grp, setGrp] = useState("all");
  const [conf, setConf] = useState("");
  const [sort, setSort] = useState<SortKey>("rating");
  const [asc, setAsc] = useState(false);

  const players = data.players;
  const committed = players.filter((p) => p.to).length;
  const confs = useMemo(() => [...new Set(players.map((p) => refs[p.from]?.conference).filter(Boolean) as string[])].sort(), [players, refs]);
  // window status as of the build, refreshed to the viewer's today once the page loads
  const [today, setToday] = useState(() => etDay(new Date(data.updated)));
  useEffect(() => setToday(etDay(new Date())), []);
  const before = today < data.opens, open = !before && today <= data.closes;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const val = (p: TrackerPlayer): number | string | null =>
      sort === "name" ? p.name : sort === "date" ? p.date : sort === "epa" ? p.epa : p.rating;
    return players
      .filter((p) => status === "all" || (status === "committed" ? !!p.to : !p.to))
      .filter((p) => grp === "all" || groupOf(p.grp) === grp)
      .filter((p) => !conf || refs[p.from]?.conference === conf)
      .filter((p) => !s || p.name.toLowerCase().includes(s) || p.from.toLowerCase().includes(s) || (p.to ?? "").toLowerCase().includes(s))
      .sort((a, b) => {
        const x = val(a), y = val(b);
        if (x == null && y == null) return 0;
        if (x == null) return 1;           // blanks always last
        if (y == null) return -1;
        const c = typeof x === "string" ? x.localeCompare(String(y)) : x - (y as number);
        return asc ? c : -c;
      });
  }, [players, q, status, grp, conf, sort, asc, refs]);

  const School = ({ t }: { t: string }) => {
    const r = refs[t];
    const inner = <span className="flex items-center gap-2">{r && <TeamBadge team={r} size={22} ring={false} />}<span>{t}</span></span>;
    return r?.slug ? <Link href={`/teams/${r.slug}/#transfers`} className="text-ink hover:text-accent">{inner}</Link> : inner;
  };
  const th = (k: SortKey, label: string, right = true) => (
    <th className={right ? "text-right" : undefined}>
      <button type="button" onClick={() => (sort === k ? setAsc(!asc) : (setSort(k), setAsc(k === "name")))} aria-sort={sort === k ? (asc ? "ascending" : "descending") : undefined}>
        {label}{sort === k ? (asc ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );

  const windowText = `The ${data.cycle} window runs ${day(data.opens)} through ${day(data.closes)}.`;
  if (!players.length) {
    return (
      <div className="flex flex-col gap-6">
        <Callout tone="amber" title={before ? `The portal opens ${day(data.opens)}` : "No entries yet"}>
          {windowText} Players can announce that they plan to transfer before then, but nobody is officially in the portal until it opens.
          This list fills in automatically from CollegeFootballData each time the site updates, with each player&apos;s {data.statsSeason} production.
        </Callout>
        <Empty title={`No FBS players in the ${data.cycle} portal yet`}>Check back once the window opens.</Empty>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <Callout tone={open ? "green" : "plain"} title={open ? "The portal is open" : before ? `The portal opens ${day(data.opens)}` : "The window has closed"}>
        {windowText} {before ? "Until it opens, this lists players reported as planning to enter. " : ""}Updated {new Date(data.updated).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: TZ, timeZoneName: "short" })}.
        Stats are each player&apos;s {data.statsSeason} season at the school he&apos;s leaving.
      </Callout>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label={before ? "FBS players reported in" : "FBS players in the portal"} value={fmtInt(players.length)} />
        <StatCard label="Committed to a new school" value={fmtInt(committed)} tone="good" />
        <StatCard label="Still available" value={fmtInt(players.length - committed)} tone="amber" />
      </div>
      <div className="flex flex-col gap-3">
        <Segmented label="Status" value={status} onChange={setStatus}
          options={[{ value: "all", label: "All" }, { value: "available", label: "Available" }, { value: "committed", label: "Committed" }]} />
        <Chips label="Position" value={grp} onChange={setGrp}
          options={[{ value: "all", label: "All positions" }, ...GROUPS.map((g) => ({ value: g, label: g, count: players.filter((p) => groupOf(p.grp) === g).length }))]} />
        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="ptq">Search players or schools</label>
          <input id="ptq" type="search" className="field w-64" placeholder="Search players or schools" value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="flex items-center gap-2 text-[14px] text-soft">Leaving
            <select className="field" value={conf} onChange={(e) => setConf(e.target.value)}>
              <option value="">Any conference</option>
              {confs.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <span className="text-[13px] text-muted">{list.length} of {players.length} players</span>
        </div>
      </div>
      <div className="card max-h-[720px] overflow-auto">
        <table className="tbl min-w-[980px]">
          <thead className="sticky top-0 bg-surface">
            <tr>{th("name", "Player", false)}<th>Pos</th><th>From</th><th>Status</th>{th("rating", "Rating")}<th>{data.statsSeason} production</th>{th("epa", "EPA")}{th("date", before ? "Reported" : "Entered")}</tr>
          </thead>
          <tbody>{list.map((p, i) => (
            <tr key={`${p.name}-${p.from}-${i}`}>
              <td className="font-semibold">{p.name}</td>
              <td className="mono">{p.pos ?? "—"}</td>
              <td><School t={p.from} /></td>
              <td>{p.to ? <span className="flex items-center gap-1.5 text-accent"><span aria-hidden="true">→</span><School t={p.to} /></span> : <span className="text-amber">Available</span>}</td>
              <td className="mono text-right">{p.rating != null ? fmt(p.rating, 2) : "—"}{p.stars ? <span className="ml-1 text-muted">{"★".repeat(Math.round(p.stars))}</span> : null}</td>
              <td className="text-[13px] text-soft">{production(p)}</td>
              <td className="mono text-right">{p.epa != null ? fmt(p.epa, 1) : "—"}</td>
              <td className="mono text-right text-muted">{shortDate(p.date)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="m-0 text-[12px] text-muted">FBS players only. Rating = 247 transfer rating (0–1). EPA = expected points added this season. Data: CollegeFootballData.</p>
    </div>
  );
}
