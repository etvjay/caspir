// Deals: my deals (localStorage only) + the recorded runs, with
// Celoscan links. Nothing here is a claim about a live deal unless
// the chain read says so. The recorded mainnet run is the live
// evidence; the Sepolia rows are the rehearsal, labelled as such.
import { useEffect, useState } from "react";
import { CHAINS, EVIDENCE, SEPOLIA_AGENT_ID } from "../../../shared/config.js";
import { explorerTx, mainnet, mainnetContracts, SETTLEMENT_ABI } from "../lib/chain";
import { MAINNET_AGENT_ID, MAINNET_RECORDED_RUN, MAINNET_RECIPIENT_NAME } from "../lib/mainnet";
import { formatUnits6, shortAddress } from "../lib/format";
import { loadDeals, type StoredDeal } from "../lib/deals";
import { Pill } from "../components/Pill";
import { PageHead } from "../components/Shell";

function statusPill(status: StoredDeal["status"]) {
  switch (status) {
    case "settled": return <Pill status="ok">Settled</Pill>;
    case "funded": return <Pill status="info">Funded</Pill>;
    case "proved": case "quoted": case "accepted": return <Pill status="pending">In progress</Pill>;
    case "failed": return <Pill status="critical">Failed</Pill>;
    default: return <Pill status="unknown">Draft</Pill>;
  }
}

function LiveFinanced({ tag }: { tag: string | null }) {
  const [value, setValue] = useState<boolean | null>(null);
  useEffect(() => {
    if (!tag) return;
    let live = true;
    mainnet
      .readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "financed", args: [BigInt(tag)] })
      .then((v) => { if (live) setValue(v); })
      .catch(() => { if (live) setValue(null); });
    return () => { live = false; };
  }, [tag]);
  if (!tag) return <span className="muted">—</span>;
  if (value === null) return <Pill status="unknown">Unverified</Pill>;
  return <Pill status={value ? "ok" : "pending"}>{value ? "Financed" : "Not financed"}</Pill>;
}

const sepoliaTx = (hash: string) => `${CHAINS.sepolia.explorer}/tx/${hash}`;

export function Deals() {
  const [deals, setDeals] = useState<StoredDeal[]>(() => loadDeals());

  useEffect(() => {
    const onStorage = () => setDeals(loadDeals());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <>
      <PageHead
        section="Deals"
        title="My deals"
        lede="Deals started in this browser, recorded in this browser only (localStorage). The recorded runs below are the evidence — labelled, with hashes."
      />

      <section className="card" aria-label="My deals" style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 6 }}>Started in this browser</h2>
        {deals.length === 0 ? (
          <p className="muted" style={{ fontSize: 14 }}>
            No deals yet. <a href="#/deals/new">Start a new deal</a> — the proof is generated here, the document
            never leaves the device, and the deal is recorded here only.
          </p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="tbl">
              <thead>
                <tr><th>Created</th><th>Advance</th><th>Tag</th><th>Chain says</th><th>Status</th><th>Transactions</th></tr>
              </thead>
              <tbody>
                {deals.map((d) => (
                  <tr key={d.id}>
                    <td>{new Date(d.createdAt).toLocaleString()}</td>
                    <td>{formatUnits6(BigInt(d.advanceRaw || "0"))} cNGN</td>
                    <td className="mono">{d.tag ? shortAddress(d.tag) : "—"}</td>
                    <td><LiveFinanced tag={d.tag} /></td>
                    <td>{statusPill(d.status)}</td>
                    <td className="mono">
                      {d.fundingTx && (<div>fund <a href={explorerTx(d.fundingTx)} target="_blank" rel="noreferrer">{shortAddress(d.fundingTx)}</a></div>)}
                      {d.closeTx && (<div>close <a href={explorerTx(d.closeTx)} target="_blank" rel="noreferrer">{shortAddress(d.closeTx)}</a></div>)}
                      {!d.fundingTx && !d.closeTx && "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" aria-label="Recorded runs" style={{ marginBottom: 16 }}>
        <div className="micro">Recorded — Celo mainnet</div>
        <h2 style={{ marginTop: 6, marginBottom: 6 }}>Recorded runs</h2>
        <p className="muted" style={{ fontSize: 13.5, marginBottom: 12 }}>
          Every figure here is a recorded mainnet fact with its transaction hash.
        </p>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr><th>Run</th><th>Close</th><th>Block</th><th>What it proves</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>{MAINNET_RECORDED_RUN.label}</td>
                <td className="mono"><a href={explorerTx(MAINNET_RECORDED_RUN.closeTx)} target="_blank" rel="noreferrer">{shortAddress(MAINNET_RECORDED_RUN.closeTx)}</a></td>
                <td>{MAINNET_RECORDED_RUN.closeBlock}</td>
                <td>1 USDT in, exactly {MAINNET_RECORDED_RUN.advanceDisplay} to {MAINNET_RECIPIENT_NAME}; settlement left 0 cNGN / 0 USDT. Closed by {MAINNET_RECORDED_RUN.closeBy}. Swap <a href={explorerTx(MAINNET_RECORDED_RUN.swapTx)} target="_blank" rel="noreferrer">{shortAddress(MAINNET_RECORDED_RUN.swapTx)}</a> (block {MAINNET_RECORDED_RUN.swapBlock}).</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" aria-label="Rehearsal runs — Celo Sepolia">
        <div className="micro">Rehearsal — Celo Sepolia, not live</div>
        <h2 style={{ marginTop: 6, marginBottom: 6 }}>Rehearsal runs</h2>
        <p className="muted" style={{ fontSize: 13.5, marginBottom: 12 }}>
          The Sepolia rehearsal that proved the loop before mainnet. Nothing here is a mainnet claim.
        </p>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr><th>Run</th><th>Close</th><th>Block</th><th>What it proves</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>{EVIDENCE.recordedRun.label}</td>
                <td className="mono"><a href={sepoliaTx(EVIDENCE.recordedRun.closeTx)} target="_blank" rel="noreferrer">{shortAddress(EVIDENCE.recordedRun.closeTx)}</a></td>
                <td>{EVIDENCE.recordedRun.closeBlock}</td>
                <td>1 USDT in, exactly {EVIDENCE.recordedRun.advanceDisplay} to the test recipient; settlement left 0 TNGN / 0 USDT. Closed by {EVIDENCE.recordedRun.closeBy}.</td>
              </tr>
              <tr>
                <td>{EVIDENCE.replacementClose.label}</td>
                <td className="mono"><a href={sepoliaTx(EVIDENCE.replacementClose.closeTx)} target="_blank" rel="noreferrer">{shortAddress(EVIDENCE.replacementClose.closeTx)}</a></td>
                <td>{EVIDENCE.replacementClose.closeBlock}</td>
                <td>A replacement agent closed after rotation. The old agent's accept reverted {EVIDENCE.replacementClose.oldAgentDenial} (<a href={sepoliaTx(EVIDENCE.replacementClose.oldAgentDenialTx)} target="_blank" rel="noreferrer">denial tx</a>).</td>
              </tr>
              <tr>
                <td>Registration · agent {SEPOLIA_AGENT_ID}</td>
                <td className="mono"><a href={sepoliaTx(EVIDENCE.registration.registerTx)} target="_blank" rel="noreferrer">{shortAddress(EVIDENCE.registration.registerTx)}</a></td>
                <td>{EVIDENCE.registration.registerBlock}</td>
                <td>ERC-8004 registration of the agent wallet on Sepolia; tokenURI matches the agent document on disk. The mainnet agent is {MAINNET_AGENT_ID}.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
