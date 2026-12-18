import PortalTrackerView from "@/components/PortalTrackerView";
import PortalView from "@/components/PortalView";
import Tabs from "@/components/Tabs";
import TransferProdView from "@/components/TransferProdView";
import { PageHeader } from "@/components/ui";
import { getMeta, getPortal, getPortalTracker, getTeams, getTransferProd } from "@/lib/data";
import type { TeamRef } from "@/lib/types";

export const metadata = { title: "Transfer Portal" };
export default function Page() {
  const rows = getPortal();
  const prod = getTransferProd();
  const all = getTeams();
  const tracker = getPortalTracker();
  const refs: Record<string, TeamRef & { level?: string | null; conference?: string | null }> = {};
  const names = new Set<string>([...rows.map((r) => r.team), ...(prod?.teams.map((t) => t.team) ?? []),
    ...(prod?.players.flatMap((p) => [p.from, p.to]) ?? []),
    ...(tracker?.players.flatMap((p) => (p.to ? [p.from, p.to] : [p.from])) ?? [])]);
  for (const n of names) {
    const t = all[n];
    if (t) refs[n] = { school: n, ...t, slug: ["fbs", "fcs"].includes(t.level ?? "") ? t.slug : null, level: t.level, conference: t.conference };
  }
  const season = getMeta().season;
  const ratings = <PortalView rows={rows} refs={refs} />;
  return (
    <>
      <PageHeader eyebrow="Transfers" title="Transfer Portal">
        Who&apos;s in the portal right now, how last cycle&apos;s transfers produced at their new schools, and who won that cycle on paper.
      </PageHeader>
      <Tabs label="Transfer portal views" tabs={[
        ...(tracker ? [{ id: "tracker", label: `${tracker.cycle} tracker`, content: <PortalTrackerView data={tracker} refs={refs} /> }] : []),
        ...(prod && prod.players.length ? [{ id: "production", label: `${prod.season} production`, content: <TransferProdView data={prod} refs={refs} /> }] : []),
        { id: "ratings", label: `${season} portal ratings`, content: ratings },
      ]} />
    </>
  );
}
