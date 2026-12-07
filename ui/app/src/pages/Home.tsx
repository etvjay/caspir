// Home: the setup checklist, which ticks itself from live Sepolia
// reads — wallet connected, on Sepolia, Sepolia CELO, contracts
// reachable, current delegate is the agent wallet, and the recorded
// run's tag reads financed. Plus the honest state of the pieces this
// build does NOT do (Textile preview-only, Altana designed-only,
// mainnet read-only pre-flight).
import { useAccount } from "wagmi";
import {
  CHAINS,
  CONTRACTS,
  EVIDENCE,
  PRODUCT_LEDE,
  PRODUCT_NAME,
  PRODUCT_TAGLINE,
  SEPOLIA_AGENT_ID,
  WALLETS,
} from "../../../shared/config.js";
import { ERC20_ABI, explorerAddress, explorerTx, mainnet, sepolia, sepoliaContracts, SETTLEMENT_ABI } from "../lib/chain";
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
    return sepolia.getBalance({ address });
  }, [address]);
  const verifierCode = useLive(() => sepolia.getBytecode({ address: sepoliaContracts.verifier }), []);
  const settlementCode = useLive(() => sepolia.getBytecode({ address: sepoliaContracts.settlement }), []);
  const delegate = useLive(
    () =>
      sepolia.readContract({
        address: sepoliaContracts.settlement,
        abi: SETTLEMENT_ABI,
        functionName: "currentDelegate",
      }),
    [],
  );
  // The recorded tag is a decimal string; read financed(tag) for real.
  const recordedTag = useLive(
    () =>
      sepolia.readContract({
        address: sepoliaContracts.settlement,
        abi: SETTLEMENT_ABI,
        functionName: "financed",
        args: [3653462144775029696539141870670799995472323142835448910185303990296268158485n],
      }),
    [],
  );
  const mainnetPreflight = useLive(async () => {
    const [id, usdtCode, cngnCode] = await Promise.all([
      mainnet.getChainId(),
      mainnet.getBytecode({ address: CONTRACTS.mainnet.usdt as `0x${string}` }),
      mainnet.getBytecode({ address: CONTRACTS.mainnet.cngn as `0x${string}` }),
    ]);
    return { id, usdtCode: Boolean(usdtCode), cngnCode: Boolean(cngnCode) };
  }, []);

  const recipientTngn = useLive(
    () =>
      sepolia.readContract({
        address: sepoliaContracts.tngn,
        abi: ERC20_ABI,
        functionName: "balanceOf",
        args: [WALLETS.recipientDev as `0x${string}`],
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
      done: chainId === CHAINS.sepolia.id,
      failed: isConnected && chainId !== CHAINS.sepolia.id,
      title: "On Celo Sepolia",
      sub: isConnected
        ? chainId === CHAINS.sepolia.id
          ? "Chain 11142220 — the live network in this build."
          : `On chain ${chainId}. Switch to Celo Sepolia to use the app.`
        : "The app works on Celo Sepolia (chain 11142220).",
    },
    {
      done: celo.value !== null && celo.value > 0n,
      failed: celo.error !== null,
      title: "Sepolia CELO for gas",
      sub: celo.value !== null ? `${formatCelo(celo.value)} CELO in the connected wallet.` : celo.error ? `Could not read the balance: ${celo.error}` : "Waiting for the balance read.",
    },
    {
      done: Boolean(verifierCode.value) && Boolean(settlementCode.value),
      failed: verifierCode.error !== null || settlementCode.error !== null,
      title: "Contracts reachable",
      sub: `Verifier ${shortAddress(sepoliaContracts.verifier)} and settlement ${shortAddress(sepoliaContracts.settlement)} both return code.`,
    },
    {
      done: delegate.value !== undefined && delegate.value?.toLowerCase() === WALLETS.agent.toLowerCase(),
      failed: delegate.error !== null,
      title: `Current delegate is the agent (agent ${SEPOLIA_AGENT_ID})`,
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
        ? `Tag 3653462144775029696539141870670799995472323142835448910185303990296268158485 reads financed on chain — the evidence matches.`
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
        tools={<Pill status="info">Sepolia live</Pill>}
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
        <section className="card" aria-label="Recorded Sepolia run">
          <div className="micro">Recorded — Celo Sepolia</div>
          <h3 style={{ marginTop: 6 }}>The recorded run settled</h3>
          <p className="muted" style={{ fontSize: 13.5 }}>
            1 USDT in, exactly {EVIDENCE.recordedRun.advanceDisplay} to the test recipient, settlement left empty.
            Close executed by the lender EOA (the Altana fallback), not a session key.
          </p>
          <dl className="kv" style={{ marginTop: 14 }}>
            <dt>Close</dt>
            <dd><a href={explorerTx(EVIDENCE.recordedRun.closeTx)} target="_blank" rel="noreferrer">{shortAddress(EVIDENCE.recordedRun.closeTx)}</a> · block {EVIDENCE.recordedRun.closeBlock}</dd>
            <dt>Funding</dt>
            <dd><a href={explorerTx(EVIDENCE.recordedRun.fundingTx)} target="_blank" rel="noreferrer">{shortAddress(EVIDENCE.recordedRun.fundingTx)}</a> · block {EVIDENCE.recordedRun.fundingBlock}</dd>
            <dt>Recipient now</dt>
            <dd>{recipientTngn.value !== null ? `${formatUnits6(recipientTngn.value)} TNGN (stand-in)` : recipientTngn.error ? "Unverified" : "Reading…"}</dd>
            <dt>Quote digest</dt>
            <dd>{shortAddress(EVIDENCE.recordedRun.quoteDigest)}</dd>
          </dl>
        </section>

        <section className="card" aria-label="What this build does not do">
          <div className="micro">Honest limits</div>
          <h3 style={{ marginTop: 6 }}>What is not wired here</h3>
          <ul style={{ margin: "10px 0 0", paddingLeft: 18, display: "grid", gap: 8, fontSize: 13.5, color: "var(--ink2)" }}>
            <li>
              <strong style={{ color: "var(--ink)" }}>Textile conversion — preview only.</strong> 1 USDT →{" "}
              {EVIDENCE.textilePreview.oneUsdtToCngn} cNGN (fee {EVIDENCE.textilePreview.feeUsdt} USDT) is an
              indicative preview, not a firm quote and not a swap. Textile has no Celo Sepolia corridor; firm
              quote + swap are mainnet-only and are not wired in this build.
            </li>
            <li>
              <strong style={{ color: "var(--ink)" }}>Altana session — designed only.</strong> The Sepolia relay
              refuses the grant before any transaction: “Invalid auth item nonce”. No session key exists; recorded
              closes ran from the lender EOA.
            </li>
            <li>
              <strong style={{ color: "var(--ink)" }}>Mainnet — read-only pre-flight.</strong> Writes are disabled
              in this build. The pre-flight below only reads.
            </li>
            <li>
              <strong style={{ color: "var(--ink)" }}>Fixture-only verifier.</strong> The Groth16 verifier is
              built from a single-operator fixture zkey, not a trusted setup. Never use it for real financing.
            </li>
          </ul>
        </section>
      </div>

      <section className="card" aria-label="Mainnet pre-flight, read-only">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <h3>Mainnet pre-flight — read-only</h3>
          <Pill status="warning">Mainnet writes disabled</Pill>
        </div>
        <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
          These are reads against Forno only. No mainnet transaction is possible from this build — the write
          buttons are disabled, never silently inert.
        </p>
        <dl className="kv" style={{ marginTop: 12 }}>
          <dt>Chain id</dt>
          <dd>{mainnetPreflight.value ? String(mainnetPreflight.value.id) : mainnetPreflight.error ? "Unverified" : "Reading…"}</dd>
          <dt>USDT code</dt>
          <dd>{mainnetPreflight.value ? (mainnetPreflight.value.usdtCode ? "present" : "absent") : "…"}</dd>
          <dt>cNGN code</dt>
          <dd>{mainnetPreflight.value ? (mainnetPreflight.value.cngnCode ? "present" : "absent") : "…"}</dd>
          <dt>Settlement</dt>
          <dd>not deployed on mainnet — there is nothing to write to</dd>
        </dl>
        <p style={{ fontSize: 13, marginTop: 12 }}>
          <a href={explorerAddress(CONTRACTS.mainnet.usdt)} target="_blank" rel="noreferrer">Mainnet USDT</a>
          {" · "}
          <a href={explorerAddress(CONTRACTS.mainnet.cngn)} target="_blank" rel="noreferrer">Mainnet cNGN</a>
        </p>
      </section>
    </>
  );
}
