// TxRunner: the only way the app writes. A page prepares steps with
// plain-word sentences; the runner simulates each step as the account
// first, then asks the wallet one step at a time, and reads each
// receipt back. A failing simulation says so in plain words and the
// wallet is NEVER asked. A changed form invalidates the review.
// (Design system: components.md, "Transaction runner".)
import { useEffect, useState } from "react";
import { usePublicClient, useWalletClient } from "wagmi";
import type { Hex } from "viem";
import { Pill } from "./Pill";

export interface PreparedStep {
  /** Plain-word sentence for what this step does. */
  label: string;
  /** Developer detail: the call itself. */
  detail: string;
  /** Simulate the step. Throws (or returns a revert reason) on failure. */
  simulate: () => Promise<void>;
  /** Send the step. Returns the tx hash. */
  send: () => Promise<Hex>;
}

export type StepState = "todo" | "simulating" | "ready" | "waiting" | "sent" | "confirmed" | "failed";

export function TxRunner({
  steps,
  onConfirmed,
  disabledReason,
}: {
  steps: PreparedStep[];
  onConfirmed: (index: number, hash: Hex) => void;
  disabledReason?: string | null;
}) {
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const [reviewed, setReviewed] = useState(false);
  const [states, setStates] = useState<StepState[]>(() => steps.map(() => "todo"));
  const [error, setError] = useState<string | null>(null);
  const [hashes, setHashes] = useState<(Hex | null)[]>(() => steps.map(() => null));

  // The prepared steps arrive once the wallet is ready; keep the
  // per-step state aligned with them.
  useEffect(() => {
    setStates((prev) => (prev.length === steps.length ? prev : steps.map(() => "todo")));
    setHashes((prev) => (prev.length === steps.length ? prev : steps.map(() => null)));
  }, [steps]);

  const setState = (i: number, s: StepState) =>
    setStates((prev) => prev.map((v, j) => (j === i ? s : v)));

  async function simulateAll() {
    setError(null);
    setReviewed(false);
    const next = steps.map(() => "todo" as StepState);
    setStates(next);
    for (let i = 0; i < steps.length; i++) {
      setState(i, "simulating");
      try {
        await steps[i].simulate();
        setState(i, "ready");
      } catch (e) {
        setState(i, "failed");
        setError(
          `This would fail at step ${i + 1} (${steps[i].label}): ${plainRevert(e)}. Nothing was sent.`,
        );
        return;
      }
    }
    setReviewed(true);
  }

  async function sendAll() {
    if (!publicClient || !walletClient) {
      setError("No wallet connected. Connect a wallet first.");
      return;
    }
    setError(null);
    for (let i = 0; i < steps.length; i++) {
      if (states[i] === "confirmed") continue;
      setState(i, "waiting");
      let hash: Hex;
      try {
        hash = await steps[i].send();
      } catch (e) {
        setState(i, "failed");
        setError(`Step ${i + 1} was not signed or was rejected: ${plainRevert(e)}. Nothing after it was sent.`);
        return;
      }
      setState(i, "sent");
      setHashes((prev) => prev.map((v, j) => (j === i ? hash : v)));
      try {
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status === "reverted") {
          setState(i, "failed");
          setError(`Step ${i + 1} was mined but reverted (${hash}). Nothing after it was sent.`);
          return;
        }
        setState(i, "confirmed");
        onConfirmed(i, hash);
      } catch (e) {
        setState(i, "failed");
        setError(`No receipt came back for step ${i + 1} (${hash}): ${plainRevert(e)}. Check the explorer before retrying — a re-run cannot blind-resend.`);
        return;
      }
    }
  }

  const allConfirmed = states.length > 0 && states.every((s) => s === "confirmed");
  const anyFailed = states.some((s) => s === "failed");

  return (
    <div className="card" aria-label="Transaction runner">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <h3>Review</h3>
        {allConfirmed ? <Pill status="ok">Confirmed</Pill> : anyFailed ? <Pill status="critical">Failed</Pill> : reviewed ? <Pill status="info">Simulated</Pill> : <Pill status="unknown">Not reviewed</Pill>}
      </div>
      <ol style={{ margin: "14px 0", paddingLeft: 20, display: "grid", gap: 10 }}>
        {steps.map((s, i) => (
          <li key={i}>
            <div style={{ fontWeight: 500 }}>{s.label}</div>
            <div className="muted" style={{ fontSize: 13 }}>{s.detail}</div>
            <div style={{ marginTop: 4, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <Pill status={states[i] === "confirmed" ? "ok" : states[i] === "failed" ? "critical" : states[i] === "ready" ? "info" : states[i] === "simulating" || states[i] === "waiting" || states[i] === "sent" ? "pending" : "unknown"}>
                {states[i] === "todo" ? "Pending" : states[i] === "simulating" ? "Simulating" : states[i] === "ready" ? "Would succeed" : states[i] === "waiting" ? "Waiting for signature" : states[i] === "sent" ? "Sent — waiting for receipt" : states[i] === "confirmed" ? "Confirmed" : "Failed"}
              </Pill>
              {hashes[i] && <span className="mono muted">{hashes[i]}</span>}
            </div>
          </li>
        ))}
      </ol>
      {error && (
        <div className="callout bad" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}
      {disabledReason && (
        <div className="callout" style={{ marginBottom: 12 }}>
          {disabledReason}
        </div>
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn dark" onClick={simulateAll} disabled={Boolean(disabledReason) || allConfirmed}>
          Simulate {steps.length} step{steps.length === 1 ? "" : "s"}
        </button>
        <button type="button" className="btn" onClick={sendAll} disabled={!reviewed || allConfirmed || Boolean(disabledReason)}>
          Sign and send, one step at a time
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>
        Simulation runs against the live chain as your account. If it would revert, the wallet is never asked.
        Each signed step waits for its receipt before the next one is offered.
      </p>
    </div>
  );
}

/** Turn a viem/eth error into one plain sentence. */
export function plainRevert(e: unknown): string {
  if (e instanceof Error) {
    const msg = e.message;
    const match = msg.match(/(Denied|PayoutFailed|DelegateUnset|QuoteExpired|AcceptNotCurrentDelegate|WrongQuoteHash|NonceAlreadyUsed|TagAlreadyFinanced|WrongLenderSignature|InvalidProof|InvalidDelegateSource|DelegateSourceAlreadySet)\(\)/);
    if (match) return `the contract would revert with ${match[1]}`;
    const reason = msg.match(/reverted with the following reason:\n?([^\n]+)/);
    if (reason) return reason[1].trim();
    const short = msg.split("\n")[0];
    return short.length > 220 ? `${short.slice(0, 220)}…` : short;
  }
  return "an unknown error";
}
