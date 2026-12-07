// Status pill: a shaped dot + a word. Status is never colour alone.
// Unknown is never healthy: it is dashed, has no glow, and ranks
// below warning. (Design system: components.md, "Status pill".)
export type PillStatus = "ok" | "info" | "pending" | "warning" | "critical" | "unknown";

export function Pill({ status, children }: { status: PillStatus; children: React.ReactNode }) {
  return (
    <span className={`pill ${status}`}>
      <span className="shape" aria-hidden="true" />
      {children}
    </span>
  );
}

/** Overall status is the worst leg: ok < info < pending < warning < unknown < critical. */
export function worstStatus(statuses: PillStatus[]): PillStatus {
  const rank: Record<PillStatus, number> = {
    ok: 0,
    info: 1,
    pending: 2,
    warning: 3,
    unknown: 4,
    critical: 5,
  };
  let worst: PillStatus = "ok";
  for (const s of statuses) if (rank[s] > rank[worst]) worst = s;
  return worst;
}
