// Backdrop: the shared ledger-motif scene (ui/shared/scene.js),
// adapted for the app shell — it sits behind the main panel, not in
// a hero card. The scene is decoration only: its beads light on a
// slow ambient shimmer until a leg is confirmed by a real read, at
// which point setAppLegs() turns that bead green (settled) or amber
// (warning). With no live data it shows only the waiting shimmer.
//
// The shared scene owns its load gate (page load, visible, idle),
// Calm water / reduced motion (static fallback), and pausing off
// screen — this component only mounts it.
import { useEffect, useRef } from "react";
import { initScene, setLegStates } from "../../../shared/scene.js";

export type LegState = "settled" | "pending" | "warning" | "unknown";

export function setAppLegs(legs: Partial<Record<"proof" | "quote" | "close" | "payout", LegState>>) {
  try {
    setLegStates(legs);
  } catch {
    // Scene not mounted (e.g. ?scene=0): the legs live in the page.
  }
}

export function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    initScene(ref.current);
  }, []);
  return <div ref={ref} className="app-backdrop" aria-hidden="true" />;
}
