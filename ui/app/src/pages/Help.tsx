// Help: plain-words glossary + the honest limits, from config.js.
// Same words the app uses everywhere.
import { LIMITS, NAME_CANDIDATES, PRODUCT_NAME, ZK_FRAMING } from "../../../shared/config.js";
import { Pill } from "../components/Pill";
import { PageHead } from "../components/Shell";

const GLOSSARY: [string, string][] = [
  ["Proof", "A Groth16 zero-knowledge proof, made in your browser. It shows one fact — the advance is at most 80% of the invoice's face — and nothing else about the document. The proof is public; the document is never revealed."],
  ["Tag", "The deal's fingerprint: a number the circuit computes from the issuer and the invoice id. Once a tag reads financed, that invoice cannot be financed again."],
  ["Quote", "The lender's offer, signed with EIP-712: how much goes in, how much the recipient is paid, who is paid, when it expires, and a fresh nonce. The circuit binds the proof to this exact quote."],
  ["Accept", "The agent's agreement, signed with EIP-712. It only counts if it recovers to the current delegate — the agent wallet the ERC-8004 registry names right now. A rotated-out agent is refused."],
  ["Scoped key", "The agent's key is scoped: it can only accept one quote for one deal. It cannot move funds, change the recipient, or sign for another deal. Scope the key, not the wallet."],
  ["Scoped close", "The settlement call that pays the recipient. It checks the lender's signature, the agent's accept, the proof, and the funding — and pays exactly the advance, returning any unspent USDT to the lender."],
  ["Delegate", "The agent wallet the ERC-8004 registry names for agent 10324 on Celo mainnet. The settlement reads it live at every close, so replacing the agent rotates the delegate with no contract change."],
  ["cNGN", "Celo Naira: the payout token on Celo mainnet. The advance is paid in cNGN; the settlement returns any unspent USDT to the lender."],
  ["TNGN (stand-in, rehearsal only)", "“Sepolia Test Naira”: a test token that stood in for cNGN on Celo Sepolia during the rehearsal, because Textile has no Celo Sepolia corridor. It is not real cNGN and never leaves Sepolia. No live path in this build uses it."],
  ["Advance", "What the recipient is paid — at most 80% of the invoice's face. The circuit enforces the cap inside the proof."],
  ["Face", "The invoice's full value. The proof shows the advance is at most 80% of it, without revealing the invoice."],
  ["Nonce", "A fresh number in each quote. Once used, it can never be used again — that is what stops a quote from being replayed."],
  ["Excess", "USDT the lender put in but the deal did not spend. The close returns the settlement's whole USDT balance to the lender in the same call."],
  ["Fixture-only", "The proving setup used here: one operator generated the proving key, not a trusted ceremony. Fine for a demo of the pattern; never for real financing."],
];

export function Help() {
  return (
    <>
      <PageHead
        section="Help"
        title="Plain words"
        lede={`${PRODUCT_NAME} in one line: ${ZK_FRAMING.headline} ${ZK_FRAMING.proofLine}`}
        tools={<Pill status="ok">Celo mainnet · Live</Pill>}
      />

      <section className="card" aria-label="How a deal works" style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 8 }}>How a deal works</h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8, fontSize: 14.5 }}>
          <li><strong>Prove it without showing it.</strong> You type the invoice's numbers — never the document. Your browser builds the proof and checks it here. Only the proof leaves the device.</li>
          <li><strong>The lender signs a quote.</strong> How much goes in, how much is paid, who is paid, when it expires. The proof is bound to that exact quote.</li>
          <li><strong>The agent accepts.</strong> The current delegate — and only the current delegate — signs the accept.</li>
          <li><strong>The lender funds the settlement</strong> with exactly the advance, in cNGN.</li>
          <li><strong>The close pays the recipient</strong> exactly the advance and returns any unspent USDT to the lender. Every step is simulated first; a step that would fail is never sent.</li>
        </ol>
        <p className="muted" style={{ fontSize: 13.5, marginTop: 12 }}>
          {ZK_FRAMING.documentLine} Like a ghost, the document is never seen. Only the proof appears.
        </p>
      </section>

      <section className="card" aria-label="Glossary" style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 8 }}>Glossary</h2>
        <dl className="glossary">
          {GLOSSARY.map(([term, def]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{def}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card" aria-label="Limits" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <h2>Limits — read these before trusting anything</h2>
          <Pill status="warning">Honest limits</Pill>
        </div>
        <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
          {LIMITS.map((l) => (
            <div key={l.title}>
              <strong>{l.title}.</strong> <span className="muted">{l.body}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card" aria-label="About the name">
        <h2 style={{ marginBottom: 8 }}>About the name</h2>
        <p style={{ fontSize: 14.5 }}>
          {PRODUCT_NAME} — decided by Jason, 2026-12-07. Casper-the-ghost: the document is invisible like a ghost;
          only the proof appears. The name was picked from a shortlist of nine:{" "}
          {NAME_CANDIDATES.map((c) => c.name).join(", ")}. “Scoped” stays as product vocabulary — a scoped key, a
          scoped close — never as the product name.
        </p>
      </section>
    </>
  );
}
