// Verify: paste a tag (decimal), a quote nonce, or a transaction
// hash — the page re-reads the chain: financed(tag),
// usedQuote(nonce), balances, and the current delegate. Nothing is
// taken on trust; an unreadable value shows Unverified.
import { useState } from "react";
import { CHAINS, EVIDENCE, WALLETS } from "../../../shared/config.js";
import { ERC20_ABI, explorerTx, sepolia, sepoliaContracts, SETTLEMENT_ABI } from "../lib/chain";
import { formatUnits6, isAddress, isDecimalTag, isTxHash, shortAddress } from "../lib/format";
import { Pill } from "../components/Pill";
import { PageHead } from "../components/Shell";

interface VerifyResult {
  tag: string | null;
  financed: boolean | null;
  nonce: string | null;
  used: boolean | null;
  delegate: string | null;
  recipientTngn: bigint | null;
  settlementTngn: bigint | null;
  settlementUsdt: bigint | null;
  tx: { hash: string; status: string | null; block: bigint | null } | null;
  error: string | null;
}

export function Verify() {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  async function verify() {
    const v = input.trim();
    setBusy(true);
    setResult(null);
    try {
      const out: VerifyResult = {
        tag: null, financed: null, nonce: null, used: null,
        delegate: null, recipientTngn: null, settlementTngn: null, settlementUsdt: null,
        tx: null, error: null,
      };
      const jobs: Promise<unknown>[] = [];
      if (isTxHash(v)) {
        jobs.push(
          sepolia.getTransactionReceipt({ hash: v as `0x${string}` }).then((r) => {
            out.tx = { hash: v, status: r.status, block: r.blockNumber };
          }),
        );
      } else if (isDecimalTag(v)) {
        // A decimal is ambiguous: a tag and a nonce are both numbers,
        // and a nonce can be 256 bits. Read both and show both.
        out.tag = v;
        out.nonce = v;
        jobs.push(
          sepolia.readContract({ address: sepoliaContracts.settlement, abi: SETTLEMENT_ABI, functionName: "financed", args: [BigInt(v)] })
            .then((r) => { out.financed = r; }),
          sepolia.readContract({ address: sepoliaContracts.settlement, abi: SETTLEMENT_ABI, functionName: "usedQuote", args: [BigInt(v)] })
            .then((r) => { out.used = r; }),
        );
      } else if (isAddress(v)) {
        out.error = "That is an address, not a tag, nonce, or transaction hash. Paste a decimal tag, a nonce, or a 0x transaction hash.";
      } else {
        out.error = "Could not read that. Paste a decimal tag, a quote nonce, or a 0x transaction hash.";
      }
      // Always re-read the surrounding state, so a tag is shown in context.
      jobs.push(
        sepolia.readContract({ address: sepoliaContracts.settlement, abi: SETTLEMENT_ABI, functionName: "currentDelegate" })
          .then((r) => { out.delegate = r; }),
        sepolia.readContract({ address: sepoliaContracts.tngn, abi: ERC20_ABI, functionName: "balanceOf", args: [WALLETS.recipientDev as `0x${string}`] })
          .then((r) => { out.recipientTngn = r; }),
        sepolia.readContract({ address: sepoliaContracts.tngn, abi: ERC20_ABI, functionName: "balanceOf", args: [sepoliaContracts.settlement] })
          .then((r) => { out.settlementTngn = r; }),
        sepolia.readContract({ address: sepoliaContracts.usdt, abi: ERC20_ABI, functionName: "balanceOf", args: [sepoliaContracts.settlement] })
          .then((r) => { out.settlementUsdt = r; }),
      );
      await Promise.allSettled(jobs);
      setResult(out);
    } catch (e) {
      setResult({
        tag: null, financed: null, nonce: null, used: null, delegate: null,
        recipientTngn: null, settlementTngn: null, settlementUsdt: null, tx: null,
        error: e instanceof Error ? e.message.split("\n")[0] : "The read failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead
        section="Verify"
        title="Check a deal against the chain"
        lede="Paste a tag, a quote nonce, or a transaction hash. The page re-reads Celo Sepolia and shows what the chain says — financed, used, balances, current delegate. A value that cannot be read shows Unverified, never OK."
      />

      <section className="card" aria-label="Verify a tag, nonce, or transaction" style={{ marginBottom: 16 }}>
        <div className="field">
          <label htmlFor="v-input">Tag, nonce, or transaction hash</label>
          <input
            id="v-input"
            className="mono"
            placeholder="3653462144775029696539141870670799995472323142835448910185303990296268158485"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") verify(); }}
          />
          <span className="hint">A tag is the decimal number the proof outputs. A nonce is the quote's number. A transaction hash starts 0x and is 66 characters.</span>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn dark" onClick={verify} disabled={busy || !input.trim()}>
            {busy ? "Reading the chain…" : "Verify"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setInput("3653462144775029696539141870670799995472323142835448910185303990296268158485")}
          >
            Use the recorded run's tag
          </button>
          <button type="button" className="btn" onClick={() => setInput(EVIDENCE.recordedRun.closeTx)}>
            Use the recorded close tx
          </button>
        </div>

        {result && (
          <div style={{ marginTop: 18 }}>
            {result.error && <div className="callout bad" role="alert">{result.error}</div>}
            <dl className="kv">
              {result.tag !== null && (
                <>
                  <dt>Number (as tag)</dt><dd>{result.tag}</dd>
                  <dt>financed(tag)</dt>
                  <dd>{result.financed === null ? <Pill status="unknown">Unverified</Pill> : result.financed ? <Pill status="ok">Financed</Pill> : <Pill status="pending">Not financed</Pill>}</dd>
                  <dt>Number (as nonce)</dt><dd>{result.nonce}</dd>
                  <dt>usedQuote(nonce)</dt>
                  <dd>{result.used === null ? <Pill status="unknown">Unverified</Pill> : result.used ? <Pill status="ok">Used</Pill> : <Pill status="pending">Not used</Pill>}</dd>
                </>
              )}
              {result.tx && (
                <>
                  <dt>Transaction</dt>
                  <dd><a href={explorerTx(result.tx.hash)} target="_blank" rel="noreferrer">{shortAddress(result.tx.hash)}</a></dd>
                  <dt>Status</dt>
                  <dd>{result.tx.status === null ? <Pill status="unknown">Unverified</Pill> : result.tx.status === "success" ? <Pill status="ok">Success</Pill> : <Pill status="critical">Reverted</Pill>}</dd>
                  <dt>Block</dt><dd>{result.tx.block !== null ? result.tx.block.toString() : "—"}</dd>
                </>
              )}
              <dt>Current delegate</dt>
              <dd>{result.delegate ?? <Pill status="unknown">Unverified</Pill>}</dd>
              <dt>Recipient TNGN</dt>
              <dd>{result.recipientTngn !== null ? `${formatUnits6(result.recipientTngn)} TNGN (stand-in)` : "Unverified"}</dd>
              <dt>Settlement TNGN</dt>
              <dd>{result.settlementTngn !== null ? formatUnits6(result.settlementTngn) : "Unverified"}</dd>
              <dt>Settlement USDT</dt>
              <dd>{result.settlementUsdt !== null ? formatUnits6(result.settlementUsdt) : "Unverified"}</dd>
            </dl>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>
              Read from {CHAINS.sepolia.rpc}. The delegate above is the ERC-8004 agent wallet for the configured
              agent id — if it is not the agent ({shortAddress(WALLETS.agent)}), the delegate has rotated.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
