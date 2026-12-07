// Home: the setup checklist, which ticks itself from live mainnet
// reads — wallet connected, on Celo mainnet, CELO for gas, contracts
// reachable, current delegate is the agent wallet, and the recorded
// run's tag reads financed. Plus the honest state of the pieces this
// build does NOT do (Textile swap not wired, Altana grant failed on
// mainnet, fixture-only verifier), and the Sepolia rehearsal run,
// labelled as rehearsal only.
import { useAccount } from "wagmi";
import {
  CHAINS,
  CONTRACTS,
  EVIDENCE,
  PRODUCT_LEDE,
  PRODUCT_NAME,
  PRODUCT_TAGLINE,
  WALLETS,
} from "../../../shared/config.js";
import { ERC20_ABI, explorerAddress, explorerTx, mainnet, mainnetContracts, SETTLEMENT_ABI } from "../lib/chain";
import {
  MAINNET_AGENT_ID,
  MAINNET_RECORDED_RUN,
  MAINNET_RECIPIENT,
  MAINNET_RECIPIENT_NAME,
} from "../lib/mainnet";
import { formatCelo, formatUnits6, shortAddress } from "../lib/format";
import { useLive } from "../lib/useLive";
import { Pill } from "../components/Pill";
import { PageHead } from "../components/Shell";

function Check({ done, failed, title, sub }: { done: boolean; failed?: boolean; title: string; sub: string }) {
  return (
    <div className={`check ${done ? "done" : ""} ${failed ? "failed" : ""}`}>
      <span className="disc" aria-hidden="true">{done ? "✓" : failed ? "!" : "·"}</span>
      <div className="body">
        <div style={{ fontWeight: 500 }}>{title}</div>
        <div className="sub">{sub}</div>
      </div>
      <span style={{ marginLeft: "auto" }}>
        <Pill status={done ? "ok" : failed ? "critical" : "unknown"}>{done ? "Done" : failed ? "Unverified" : "Waiting"}</Pill>
      </span>
    </div>
  );
}

export function Home() {
  const { address, isConnected, chainId } = useAccount();

  const celo = useLive(async () => {
    if (!address) return null;
    return mainnet.getBalance({ address });
  }, [address]);
  const verifierCode = useLive(() => mainnet.getBytecode({ address: mainnetContracts.verifier }), []);
  const settlementCode = useLive(() => mainnet.getBytecode({ address: mainnetContracts.settlement }), []);
  const delegate = useLive(
    () =>
      mainnet.readContract({
        address: mainnetContracts.settlement,
        abi: SETTLEMENT_ABI,
        functionName: "currentDelegate",
      }),
    [],
  );
  const delegateAgentId = useLive(
    () =>
      mainnet.readContract({
        address: mainnetContracts.settlement,
        abi: SETTLEMENT_ABI,
        functionName: "delegateAgentId",
      }),
    [],
  );
  // The recorded tag is a decimal string; read financed(tag) for real.
  const recordedTag = useLive(
    () =>
      mainnet.readContract({
        address: mainnetContracts.settlement,
        abi: SETTLEMENT_ABI,
        functionName: "financed",
        args: [BigInt(MAINNET_RECORDED_RUN.tag)],
      }),
    [],
  );

  const recipientCngn = useLive(
    () =>
      mainnet.readContract({
        address: mainnetContracts.cngn,
        abi: ERC20_ABI,
        functionName: "balanceOf",
        args: [MAINNET_RECIPIENT as `0x${string}`],
      }),
    [],
  );

  const checks = [
    {
      done: isConnected,
      title: "Wallet connected",
      sub: isConnected && address ? `Connected as ${shortAddress(address)}.` : "Connect a wallet from the top bar. The site never holds a key.",
    },
    {
      done: chainId === CHAINS.mainnet.id,
      failed: isConnected && chainId !== CHAINS.mainnet.id,
      title: "On Celo mainnet",
      sub: isConnected
        ? chainId === CHAINS.mainnet.id
          ? "Chain 42220 — the live network in this build."
          : `On chain ${chainId}. Switch to Celo mainnet to use the app.`
        : "The app works on Celo mainnet (chain 42220).",
    },
    {
      done: celo.value !== null && celo.value > 0n,
      failed: celo.error !== null,
      title: "CELO for gas",
      sub: celo.value !== null ? `${formatCelo(celo.value)} CELO in the connected wallet.` : celo.error ? `Could not read the balance: ${celo.error}` : "Waiting for the balance read.",
    },
    {
      done: Boolean(verifierCode.value) && Boolean(settlementCode.value),
      failed: verifierCode.error !== null || settlementCode.error !== null,
      title: "Contracts reachable",
      sub: `Verifier ${shortAddress(mainnetContracts.verifier)} (fixture-only zkey) and settlement ${shortAddress(mainnetContracts.settlement)} both return code.`,
    },
    {
      done: delegate.value !== undefined && delegate.value?.toLowerCase() === WALLETS.agent.toLowerCase(),
      failed: delegate.error !== null,
      title: `Current delegate is the agent (agent ${MAINNET_AGENT_ID})`,
      sub: delegate.value
        ? `currentDelegate() reads ${shortAddress(delegate.value)}. A rotated-out agent is refused at close.`
        : delegate.error
          ? `Could not read the delegate: ${delegate.error}`
          : "Waiting for the delegate read.",
    },
    {
      done: recordedTag.value === true,
      failed: recordedTag.error !== null,
      title: "Recorded run reads financed",
      sub: recordedTag.value === true
        ? `Tag ${MAINNET_RECORDED_RUN.tag} reads financed on chain — the evidence matches.`
        : recordedTag.error
          ? `Could not read the tag: ${recordedTag.error}`
          : "Waiting for the tag read.",
    },
  ];
  const doneCount = checks.filter((c) => c.done).length;

  return (
    <>
      <PageHead
        section="Home"
        title={`${PRODUCT_NAME}: ${PRODUCT_TAGLINE}`}
        lede={PRODUCT_LEDE}
        tools={<Pill status="ok">Celo mainnet · Live</Pill>}
      />

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card" aria-label="Get set up">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <h2>Get set up</h2>
            <Pill status={doneCount === checks.length ? "ok" : "pending"}>
              {doneCount} of {checks.length} done
            </Pill>
          </div>
          <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
            Each step ticks itself when the chain shows it. Nothing here is a claim — it is a read.
          </p>
          <div style={{ marginTop: 8 }}>
            {checks.map((c) => (
              <Check key={c.title} done={c.done} failed={c.failed} title={c.title} sub={c.sub} />
            ))}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
            <a className="btn dark" href="#/deals/new">Start a new deal</a>
            <a className="btn" href="#/verify">Verify a tag</a>
          </div>
        </section>
      </div>

      <div className="grid two" style={{ marginBottom: 16 }}>
        <section className="card" aria-label="Recorded mainnet run">
          <div className="micro">Recorded — Celo mainnet</div>
          <h3 style={{ marginTop: 6 }}>The recorded run settled</h3>
          <p className="muted" style={{ fontSize: 13.5 }}>
            1 USDT in, exactly {MAINNET_RECORDED_RUN.advanceDisplay} to {MAINNET_RECIPIENT_NAME}, settlement left
            empty. Close executed by the lender EOA (the Altana fallback), not a session key.
          </p>
          <dl className="kv" style={{ marginTop: 14 }}>
            <dt>Swap</dt>
            <dd><a href={explorerTx(MAINNET_RECORDED_RUN.swapTx)} target="_blank" rel="noreferrer">{shortAddress(MAINNET_RECORDED_RUN.swapTx)}</a> · block {MAINNET_RECORDED_RUN.swapBlock} · 1 USDT → {MAINNET_RECORDED_RUN.swapRateCngnPerUsdt} cNGN</dd>
            <dt>Close</dt>
            <dd><a href={explorerTx(MAINNET_RECORDED_RUN.closeTx)} target="_blank" rel="noreferrer">{shortAddress(MAINNET_RECORDED_RUN.closeTx)}</a> · block {MAINNET_RECORDED_RUN.closeBlock}</dd>
            <dt>Funding</dt>
            <dd><a href={explorerTx(MAINNET_RECORDED_RUN.fundTx)} target="_blank" rel="noreferrer">{shortAddress(MAINNET_RECORDED_RUN.fundTx)}</a> · block {MAINNET_RECORDED_RUN.fundBlock}</dd>
            <dt>Recipient now</dt>
            <dd>{recipientCngn.value !== null ? `${formatUnits6(recipientCngn.value)} cNGN` : recipientCngn.error ? "Unverified" : "Reading…"}</dd>
            <dt>Quote digest</dt>
            <dd>{shortAddress(MAINNET_RECORDED_RUN.quoteDigest)}</dd>
          </dl>
        </section>

        <section className="card" aria-label="What this build does not do">
          <div className="micro">Honest limits</div>
          <h3 style={{ marginTop: 6 }}>What is not wired here</h3>
          <ul style={{ margin: "10px 0 0", paddingLeft: 18, display: "grid", gap: 8, fontSize: 13.5, color: "var(--ink2)" }}>
            <li>
              <strong style={{ color: "var(--ink)" }}>Textile conversion — not wired in this app.</strong> The
              recorded swap (1 USDT → {MAINNET_RECORDED_RUN.swapRateCngnPerUsdt} cNGN, fee{" "}
              {MAINNET_RECORDED_RUN.swapFeeUsdt} USDT) was run by script, not from this app. A deal here funds
              from cNGN the lender already holds.
            </li>
            <li>
              <strong style={{ color: "var(--ink)" }}>Altana session — not live.</strong> The mainnet grant
              failed before any transaction (relay nonce bug, 0 spent). No session key exists; recorded closes
              ran from the lender EOA, and this app's close does the same.
            </li>
            <li>
              <strong style={{ color: "var(--ink)" }}>Fixture-only verifier.</strong> The Groth16 verifier is
              built from a single-operator fixture zkey, not a trusted setup. Never use it for real financing.
            </li>
            <li>
              <strong style={{ color: "var(--ink)" }}>No live end-to-end deal has run from this app.</strong> The
              recorded run above was executed by script. This app's deal loop targets the same settled mainnet
              contracts, but no deal has been run from the app itself.
            </li>
          </ul>
        </section>
      </div>

      <section className="card" aria-label="Celo mainnet, live" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <h3>Celo mainnet — live</h3>
          <Pill status="ok">Celo mainnet · Live</Pill>
        </div>
        <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
          Writes go through the visitor's wallet, simulated first — every step in a new deal is simulated against
          the live chain before the wallet is ever asked.
        </p>
        <dl className="kv" style={{ marginTop: 12 }}>
          <dt>Chain id</dt>
          <dd>42220</dd>
          <dt>Verifier</dt>
          <dd><a href={explorerAddress(mainnetContracts.verifier)} target="_blank" rel="noreferrer">{mainnetContracts.verifier}</a> · fixture-only zkey</dd>
          <dt>Settlement</dt>
          <dd><a href={explorerAddress(mainnetContracts.settlement)} target="_blank" rel="noreferrer">{mainnetContracts.settlement}</a> · delegate agent {delegateAgentId.value !== null && delegateAgentId.value !== undefined ? String(delegateAgentId.value) : "reading…"}</dd>
          <dt>USDT</dt>
          <dd><a href={explorerAddress(CONTRACTS.mainnet.usdt)} target="_blank" rel="noreferrer">{CONTRACTS.mainnet.usdt}</a></dd>
          <dt>cNGN</dt>
          <dd><a href={explorerAddress(CONTRACTS.mainnet.cngn)} target="_blank" rel="noreferrer">{CONTRACTS.mainnet.cngn}</a></dd>
        </dl>
      </section>

      <section className="card" aria-label="Rehearsal — Celo Sepolia" style={{ marginBottom: 16 }}>
        <div className="micro">Rehearsal — Celo Sepolia, not live</div>
        <h3 style={{ marginTop: 6 }}>The Sepolia rehearsal run</h3>
        <p className="muted" style={{ fontSize: 13.5 }}>
          The rehearsal that proved the loop before mainnet: 1 USDT in, exactly {EVIDENCE.recordedRun.advanceDisplay}{" "}
          to the test recipient, settlement left empty. Close executed by {EVIDENCE.recordedRun.closeBy}.
        </p>
        <dl className="kv" style={{ marginTop: 12 }}>
          <dt>Close</dt>
          <dd><a href={`${CHAINS.sepolia.explorer}/tx/${EVIDENCE.recordedRun.closeTx}`} target="_blank" rel="noreferrer">{shortAddress(EVIDENCE.recordedRun.closeTx)}</a> · block {EVIDENCE.recordedRun.closeBlock}</dd>
          <dt>Funding</dt>
          <dd><a href={`${CHAINS.sepolia.explorer}/tx/${EVIDENCE.recordedRun.fundingTx}`} target="_blank" rel="noreferrer">{shortAddress(EVIDENCE.recordedRun.fundingTx)}</a> · block {EVIDENCE.recordedRun.fundingBlock}</dd>
        </dl>
      </section>
    </>
  );
}
