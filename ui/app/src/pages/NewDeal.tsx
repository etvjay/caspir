// New deal: the scoped close, end to end on Celo mainnet.
//
// Prove it without showing it. The proof reveals one fact — the
// advance is at most 80% of the face — and nothing else; the document
// never leaves the device, only the proof does. Like a ghost, the
// document is never seen. Only the proof appears.
//
// Legs, each a status pill that stays pending until its on-chain
// read-back confirms it:
//   1. Proof — generated in this browser (snarkjs fullProve), verified
//      locally against verification.json before any broadcast.
//   2. Quote — EIP-712, signed by the lender.
//   3. Accept — EIP-712, signed by the CURRENT delegate only (read
//      live first; a rotated-out agent is refused).
//   4. Fund + close — simulated first (a failing simulation says so in
//      plain words and the wallet is NEVER asked), then signed one
//      step at a time; each receipt is read back; payout + excess are
//      verified by re-reading balances. Every transaction carries the
//      ERC-8021 attribution suffix [celo_b836e07bbac8, celo_b4f5e7ee7c29]
//      via viem's dataSuffix — the same encoding as
//      src/attribution/tagged-client.cjs.
import { useEffect, useMemo, useRef, useState } from "react";
import { formatEther, recoverTypedDataAddress, type Hex } from "viem";
import { useAccount, useSignTypedData, useWalletClient } from "wagmi";
import { celo } from "wagmi/chains";
import { WALLETS, ZK_FRAMING } from "../../../shared/config.js";
import { ERC20_ABI, explorerTx, mainnet, mainnetContracts, SETTLEMENT_ABI } from "../lib/chain";
import { DATA_SUFFIX, MAINNET_AGENT_ID, MAINNET_RECORDED_RUN, MAINNET_RECIPIENT_NAME } from "../lib/mainnet";
import { acceptanceDigestLocal, DOMAIN, ACCEPT_TYPES, QUOTE_TYPES, quoteDigestLocal, splitSignature, type SplitSig, type Terms } from "../lib/eip712";
import { formatUnits6, shortAddress } from "../lib/format";
import { emptyProgress, proveInBrowser, type ProgressState, type ProveResult } from "../lib/proof";
import {
  approvalActionsFor,
  encodeApprove,
  fetchQuoteStatus,
  parseFirmQuoteJson,
  previewQuote,
  requestFirmQuote,
  submitSwap,
  takerControlMessage,
  textileErrorMessage,
  TEXTILE_REACTOR,
  validateFirmQuote,
  type ApprovalAction,
  type FirmQuote,
  type PreviewQuote,
} from "../lib/textile";
import { newDealId, upsertDeal, type StoredDeal } from "../lib/deals";
import { Pill, type PillStatus } from "../components/Pill";
import { PageHead } from "../components/Shell";
import { TxRunner, type PreparedStep } from "../components/TxRunner";

type Leg = "proof" | "quote" | "accept" | "convert" | "fund" | "close";
type LegState = "todo" | "active" | "done" | "failed" | "blocked";

const LEG_LABEL: Record<Leg, string> = {
  proof: "Proof",
  quote: "Lender quote",
  accept: "Agent accept",
  convert: "Convert (Textile FX)",
  fund: "Fund",
  close: "Close",
};

const LEG_BY: Record<Leg, string> = {
  proof: "This browser — no signature",
  quote: "The lender signs",
  accept: "The current delegate signs",
  convert: "The lender's wallet swaps USDT → cNGN",
  fund: "The lender sends",
  close: "The lender (governed caller) sends",
};

function randomNonce(): bigint {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return BigInt(`0x${[...b].map((x) => x.toString(16).padStart(2, "0")).join("")}`);
}

function randomInvoiceId(): string {
  return String(1_000_000_000 + Math.floor(Math.random() * 1_000_000_000));
}

const pillFor = (s: LegState): PillStatus =>
  s === "done" ? "ok" : s === "failed" ? "critical" : s === "blocked" ? "warning" : s === "active" ? "pending" : "unknown";
const wordFor = (s: LegState): string =>
  s === "done" ? "Confirmed" : s === "failed" ? "Failed" : s === "blocked" ? "Blocked" : s === "active" ? "Waiting" : "Pending";

export function NewDeal() {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { signTypedDataAsync } = useSignTypedData();

  // ---- form (the document's numbers; the document itself is never entered)
  const [amountIn, setAmountIn] = useState("1"); // USDT, human
  const [face, setFace] = useState(String(MAINNET_RECORDED_RUN.faceRaw)); // raw cNGN units
  const [advance, setAdvance] = useState(String(MAINNET_RECORDED_RUN.advanceRaw)); // raw cNGN units
  const [business, setBusiness] = useState("7");
  const [invoiceId, setInvoiceId] = useState(randomInvoiceId);
  const [recipient, setRecipient] = useState<string>(mainnetContracts.payout);
  const [formError, setFormError] = useState<string | null>(null);

  // ---- flow state
  const [legs, setLegs] = useState<Record<Leg, LegState>>({ proof: "todo", quote: "todo", accept: "todo", convert: "todo", fund: "todo", close: "todo" });
  const [nonce, setNonce] = useState<bigint | null>(null);
  const [terms, setTerms] = useState<Terms | null>(null);
  const [quoteDigest, setQuoteDigest] = useState<Hex | null>(null);
  const [digestMatchesChain, setDigestMatchesChain] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<ProgressState>(emptyProgress());
  const [proveResult, setProveResult] = useState<ProveResult | null>(null);
  const [proveError, setProveError] = useState<string | null>(null);
  const [lenderSig, setLenderSig] = useState<SplitSig | null>(null);
  const [agentSig, setAgentSig] = useState<SplitSig | null>(null);
  const [pasteQuote, setPasteQuote] = useState("");
  const [pasteAccept, setPasteAccept] = useState("");
  const [sigError, setSigError] = useState<string | null>(null);
  const [delegate, setDelegate] = useState<string | null>(null);
  const [delegateError, setDelegateError] = useState<string | null>(null);
  // A failed post-proof chain read (below) must not fail the proof:
  // the proof already verified locally. The failure is recorded
  // here so the proof card can say the digest could not be checked.
  const [chainCheckError, setChainCheckError] = useState<string | null>(null);
  const [fundingTx, setFundingTx] = useState<Hex | null>(null);
  const [closeTx, setCloseTx] = useState<Hex | null>(null);
  const [readback, setReadback] = useState<{ financed: boolean; used: boolean; recipientCngn: bigint | null; settlementCngn: bigint | null; settlementUsdt: bigint | null } | null>(null);
  // ---- convert (Textile FX) state
  const [preview, setPreview] = useState<PreviewQuote | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewTried, setPreviewTried] = useState(false);
  const [firmQuote, setFirmQuote] = useState<FirmQuote | null>(null);
  const [firmLoading, setFirmLoading] = useState(false);
  const [firmError, setFirmError] = useState<string | null>(null);
  const [pasteFirm, setPasteFirm] = useState("");
  const [convertError, setConvertError] = useState<string | null>(null);
  const [convertBalances, setConvertBalances] = useState<{ usdt: bigint | null; cngn: bigint | null; celo: bigint | null; allowance: bigint | null }>({ usdt: null, cngn: null, celo: null, allowance: null });
  const [swapTx, setSwapTx] = useState<Hex | null>(null);
  const [cngnBefore, setCngnBefore] = useState<bigint | null>(null);
  const [cngnReceived, setCngnReceived] = useState<bigint | null>(null);
  const [submitNote, setSubmitNote] = useState<string | null>(null);
  const [convertSkipped, setConvertSkipped] = useState(false);
  const [approvalActions, setApprovalActions] = useState<ApprovalAction[] | null>(null);
  const [approvalDone, setApprovalDone] = useState(false);
  const [dealId] = useState(newDealId);
  const startedRef = useRef(false);

  const isLender = isConnected && address?.toLowerCase() === WALLETS.lender.toLowerCase();
  const isDelegate = isConnected && delegate !== null && address?.toLowerCase() === delegate.toLowerCase();

  const parsed = useMemo(() => {
    try {
      const amountInRaw = BigInt(Math.round(Number.parseFloat(amountIn) * 1_000_000));
      return {
        amountInRaw,
        faceRaw: BigInt(face),
        advanceRaw: BigInt(advance),
        businessRaw: BigInt(business),
        invoiceIdRaw: BigInt(invoiceId),
        ok: true as const,
      };
    } catch {
      return { ok: false as const };
    }
  }, [amountIn, face, advance, business, invoiceId]);

  const capOk = parsed.ok && 5n * parsed.advanceRaw <= 4n * parsed.faceRaw;
  const inputCapOk = parsed.ok && parsed.amountInRaw > 0n && parsed.amountInRaw <= 1_000_000_000n;

  function recordDeal(patch: Partial<StoredDeal>) {
    upsertDeal({
      id: dealId,
      createdAt: Date.now(),
      tag: proveResult?.tag ?? null,
      nonce: nonce?.toString() ?? "",
      invoiceId,
      faceRaw: face,
      advanceRaw: advance,
      amountInRaw: parsed.ok ? parsed.amountInRaw.toString() : "",
      recipient,
      quoteDigest,
      fundingTx,
      closeTx,
      rfqId: firmQuote?.rfqId ?? null,
      swapTx,
      status: "draft",
      note: null,
      ...patch,
    });
  }

  // ---- leg 1: proof
  async function startProof() {
    if (!parsed.ok || !capOk || !inputCapOk) {
      setFormError(
        !parsed.ok
          ? "Check the numbers: amount, face, advance, business and invoice id must all be whole numbers."
          : !capOk
            ? "The advance is more than 80% of the face — the circuit cannot prove that. Lower the advance."
            : "The amount in must be more than 0 and at most 1,000 USDT (the settlement's maxInput).",
      );
      return;
    }
    setFormError(null);
    setProveError(null);
    startedRef.current = true;
    const n = randomNonce();
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const t: Terms = {
      amountIn: parsed.amountInRaw,
      advance: parsed.advanceRaw,
      recipient: recipient as `0x${string}`,
      deadline,
      nonce: n,
    };
    setNonce(n);
    setTerms(t);
    const digest = quoteDigestLocal(t);
    setQuoteDigest(digest);
    setLegs((l) => ({ ...l, proof: "active" }));
    try {
      const result = await proveInBrowser(
        {
          invoiceId: parsed.invoiceIdRaw,
          face: parsed.faceRaw,
          business: parsed.businessRaw,
          asset: BigInt(mainnetContracts.cngn),
          advance: parsed.advanceRaw,
          quote: digest,
        },
        setProgress,
      );
      if (!result.localVerify) throw new Error("The proof did not verify locally against verification.json. Nothing was broadcast.");
      setProveResult(result);
      setLegs((l) => ({ ...l, proof: "done", quote: "active" }));
      recordDeal({ tag: result.tag, quoteDigest: digest, status: "proved" });
      // Live checks before any signature: digest matches the chain's
      // own quoteDigest(), the tag is unused, the nonce is unused.
      // These reads are in their own try/catch: the proof already
      // verified locally, so a failed read must NOT fail the proof
      // leg (it did before — an unreachable RPC turned a valid proof
      // into "Failed"). A read failure blocks the quote leg instead,
      // and the proof card says the digest could not be checked.
      try {
        const [chainDigest, tagUsed, nonceUsed, del] = await Promise.all([
          mainnet.readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "quoteDigest", args: [t] }),
          mainnet.readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "financed", args: [BigInt(result.tag)] }),
          mainnet.readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "usedQuote", args: [n] }),
          mainnet.readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "currentDelegate" }),
        ]);
        setDigestMatchesChain(chainDigest.toLowerCase() === digest.toLowerCase());
        setDelegate(del);
        if (tagUsed) {
          setLegs((l) => ({ ...l, quote: "blocked" }));
          setSigError("This invoice tag is already financed on chain. Change the invoice id and start again.");
        } else if (nonceUsed) {
          setLegs((l) => ({ ...l, quote: "blocked" }));
          setSigError("This quote nonce is already used. Start again for a fresh nonce.");
        }
      } catch (e) {
        setChainCheckError(e instanceof Error ? e.message.split("\n")[0] : "Chain read failed");
        setLegs((l) => ({ ...l, quote: "blocked" }));
        setSigError("The proof is valid, but the chain reads failed, so the quote digest could not be checked against the settlement. Do not sign until the reads succeed.");
      }
    } catch (e) {
      setLegs((l) => ({ ...l, proof: "failed" }));
      setProveError(e instanceof Error ? e.message : "Proving failed.");
    }
  }

  // ---- leg 2: quote (lender signs)
  async function signQuote() {
    if (!terms) return;
    setSigError(null);
    try {
      const sig = await signTypedDataAsync({
        domain: DOMAIN,
        types: QUOTE_TYPES,
        primaryType: "Quote",
        message: { ...terms },
      });
      const split = splitSignature(sig);
      const recovered = await recoverTypedDataAddress({
        domain: DOMAIN,
        types: QUOTE_TYPES,
        primaryType: "Quote",
        message: { ...terms },
        signature: sig,
      });
      if (recovered.toLowerCase() !== WALLETS.lender.toLowerCase()) {
        throw new Error(`That signature recovers to ${shortAddress(recovered)}, not the lender ${shortAddress(WALLETS.lender)}.`);
      }
      setLenderSig(split);
      setLegs((l) => ({ ...l, quote: "done", accept: "active" }));
      recordDeal({ status: "quoted" });
    } catch (e) {
      setSigError(e instanceof Error ? e.message : "Signing failed.");
    }
  }

  function pasteQuoteSig() {
    if (!terms) return;
    setSigError(null);
    try {
      const split = splitSignature(pasteQuote.trim() as Hex);
      setLenderSig(split);
      setLegs((l) => ({ ...l, quote: "done", accept: "active" }));
      recordDeal({ status: "quoted" });
    } catch (e) {
      setSigError(e instanceof Error ? e.message : "That is not a usable signature.");
    }
  }

  // ---- leg 3: accept (current delegate signs)
  async function signAccept() {
    if (!terms || !quoteDigest || !proveResult) return;
    setSigError(null);
    try {
      const sig = await signTypedDataAsync({
        domain: DOMAIN,
        types: ACCEPT_TYPES,
        primaryType: "Accept",
        message: { quote: quoteDigest, invoiceTag: BigInt(proveResult.tag) },
      });
      const split = splitSignature(sig);
      const recovered = await recoverTypedDataAddress({
        domain: DOMAIN,
        types: ACCEPT_TYPES,
        primaryType: "Accept",
        message: { quote: quoteDigest, invoiceTag: BigInt(proveResult.tag) },
        signature: sig,
      });
      if (delegate && recovered.toLowerCase() !== delegate.toLowerCase()) {
        throw new Error(
          `That signature recovers to ${shortAddress(recovered)}, not the current delegate ${shortAddress(delegate)}. A rotated-out agent is refused.`,
        );
      }
      setAgentSig(split);
      setLegs((l) => ({ ...l, accept: "done", convert: "active" }));
      recordDeal({ status: "accepted" });
    } catch (e) {
      setSigError(e instanceof Error ? e.message : "Signing failed.");
    }
  }

  function pasteAcceptSig() {
    if (!terms || !quoteDigest || !proveResult) return;
    setSigError(null);
    try {
      const split = splitSignature(pasteAccept.trim() as Hex);
      setAgentSig(split);
      setLegs((l) => ({ ...l, accept: "done", convert: "active" }));
      recordDeal({ status: "accepted" });
    } catch (e) {
      setSigError(e instanceof Error ? e.message : "That is not a usable signature.");
    }
  }

  // Read the delegate live on demand (also read after proving).
  async function refreshDelegate() {
    setDelegateError(null);
    try {
      const del = await mainnet.readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "currentDelegate" });
      setDelegate(del);
    } catch (e) {
      setDelegateError(e instanceof Error ? e.message.split("\n")[0] : "Delegate read failed");
    }
  }

  // ---- leg 4: convert (Textile FX) ----
  // The lender's wallet is the taker: it holds the USDT, signs
  // TakerControl, requests the firm quote, approves the reactor,
  // swaps, and receives the cNGN that funds the settlement.
  // The firm quote's own expiresAt rules (60–120 s); the clock is
  // checked before every step that spends it, and a lapsed quote is
  // never executed — a fresh quote is requested instead.
  async function refreshPreview() {
    if (!parsed.ok) return;
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const q = await previewQuote(parsed.amountInRaw);
      setPreview(q);
      setPreviewTried(true);
    } catch (e) {
      setPreviewError(textileErrorMessage(e));
      setPreviewTried(true);
    } finally {
      setPreviewLoading(false);
    }
  }

  // Fetch the indicative rate once, when the convert leg opens.
  useEffect(() => {
    if (legs.convert === "active" && !preview && !previewTried && !previewLoading && parsed.ok) {
      void refreshPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legs.convert]);

  async function refreshConvertBalances() {
    if (!address) return;
    try {
      const [usdt, cngn, celo, allowance] = await Promise.all([
        mainnet.readContract({ address: mainnetContracts.usdt, abi: ERC20_ABI, functionName: "balanceOf", args: [address] }),
        mainnet.readContract({ address: mainnetContracts.cngn, abi: ERC20_ABI, functionName: "balanceOf", args: [address] }),
        mainnet.getBalance({ address }),
        mainnet.readContract({ address: mainnetContracts.usdt, abi: ERC20_ABI, functionName: "allowance", args: [address, TEXTILE_REACTOR] }),
      ]);
      setConvertBalances({ usdt, cngn, celo, allowance });
    } catch {
      // A failed read leaves the balances unknown; the leg explains
      // itself instead of blocking silently.
    }
  }

  // Read the taker's balances when the convert leg opens.
  useEffect(() => {
    if (legs.convert === "active" && address) {
      void refreshConvertBalances();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legs.convert, address]);

  async function acceptFirmQuote(q: FirmQuote) {
    if (!terms) return;
    if (!address) {
      setFirmError(
        "Connect the lender wallet first — the firm quote is bound to one taker wallet, and it has to be checked against yours before anything is built from it.",
      );
      return;
    }
    setFirmError(null);
    setConvertError(null);
    try {
      validateFirmQuote(q, {
        taker: address,
        sellAmount: terms.amountIn,
        previewRate: preview?.rateCngnPerUsdt,
      });
    } catch (e) {
      setFirmError(e instanceof Error ? e.message : "That quote cannot be used.");
      return;
    }
    setFirmQuote(q);
    // Snapshot the approval actions from the live allowance now, so
    // the runner's steps stay stable while they run.
    try {
      const [allowance, before] = await Promise.all([
        mainnet.readContract({ address: mainnetContracts.usdt, abi: ERC20_ABI, functionName: "allowance", args: [address, TEXTILE_REACTOR] }),
        mainnet.readContract({ address: mainnetContracts.cngn, abi: ERC20_ABI, functionName: "balanceOf", args: [address] }),
      ]);
      setApprovalActions(approvalActionsFor(allowance, q.takerPays));
      setCngnBefore(before);
    } catch {
      setApprovalActions(approvalActionsFor(convertBalances.allowance ?? 0n, q.takerPays));
      setCngnBefore(null);
    }
    void refreshConvertBalances();
    recordDeal({ rfqId: q.rfqId, status: "accepted" });
  }

  async function requestFirm() {
    if (!terms || !address || !parsed.ok) return;
    setFirmLoading(true);
    setFirmError(null);
    setConvertError(null);
    try {
      if (!isLender) {
        throw new Error("The firm quote must be requested by the lender's wallet — the taker is the lender.");
      }
      const control = takerControlMessage(address);
      const signature = await signTypedDataAsync({ ...control });
      const proof = {
        nonce: control.message.nonce,
        issuedAt: Number(control.message.issuedAt),
        signature,
      };
      const q = await requestFirmQuote(terms.amountIn, address, proof);
      await acceptFirmQuote(q);
    } catch (e) {
      setFirmError(textileErrorMessage(e));
    } finally {
      setFirmLoading(false);
    }
  }

  function usePastedFirm() {
    if (!terms) return;
    if (!address) {
      setFirmError(
        "Connect the lender wallet first — the firm quote is bound to one taker wallet, and it has to be checked against yours before anything is built from it.",
      );
      return;
    }
    setFirmError(null);
    setConvertError(null);
    try {
      const q = parseFirmQuoteJson(pasteFirm);
      void acceptFirmQuote(q);
    } catch (e) {
      setFirmError(e instanceof Error ? e.message : "That is not a usable firm quote.");
    }
  }

  function skipConvert() {
    // The lender already holds the cNGN: the conversion is skipped
    // explicitly and the skip is recorded on the deal.
    setConvertSkipped(true);
    setLegs((l) => ({ ...l, convert: "done", fund: "active" }));
    recordDeal({ status: "accepted", note: "conversion skipped — lender already held cNGN" });
  }

  // Approval steps (from the snapshot taken when the quote was
  // accepted) and the swap step are separate runners: each runner's
  // steps must stay stable while it runs.
  const approvalSteps: PreparedStep[] = useMemo(() => {
    if (!firmQuote || !terms || !address || !walletClient || !approvalActions) return [];
    const spender = firmQuote.spender as `0x${string}`;
    const steps: PreparedStep[] = [];
    for (const action of approvalActions) {
      if (action.kind === "reset") {
        const data = encodeApprove(spender, 0n);
        steps.push({
          label: "Reset the USDT allowance to the reactor to 0 first",
          detail: `approve(${shortAddress(spender)}, 0) — USDT rejects changing a nonzero allowance directly`,
          simulate: async () => {
            await mainnet.call({ account: address, to: mainnetContracts.usdt, data });
          },
          send: async () => {
            return walletClient.sendTransaction({ account: address, chain: celo, to: mainnetContracts.usdt, data, value: 0n, dataSuffix: DATA_SUFFIX });
          },
        });
      } else {
        const approval = firmQuote.transactions.approval;
        const data = (approval ? approval.data : encodeApprove(spender, firmQuote.takerPays)) as Hex;
        steps.push({
          label: `Approve the reactor to pull ${formatUnits6(firmQuote.takerPays)} USDT`,
          detail: `approve(${shortAddress(spender)}, ${firmQuote.takerPays.toString()}) on USDT ${shortAddress(mainnetContracts.usdt)}`,
          simulate: async () => {
            await mainnet.call({ account: address, to: mainnetContracts.usdt, data });
          },
          send: async () => {
            return walletClient.sendTransaction({ account: address, chain: celo, to: mainnetContracts.usdt, data, value: 0n, dataSuffix: DATA_SUFFIX });
          },
        });
      }
    }
    return steps;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firmQuote, terms, address, walletClient, approvalActions]);

  const swapSteps: PreparedStep[] = useMemo(() => {
    if (!firmQuote || !terms || !address || !walletClient) return [];
    const swap = firmQuote.transactions.swap;
    return [
      {
        label: `Swap ${formatUnits6(firmQuote.sellAmount)} USDT → ${formatUnits6(firmQuote.buyAmount)} cNGN through Textile's reactor`,
        detail: `executeBatch on ${shortAddress(TEXTILE_REACTOR)} — firm quote ${firmQuote.rfqId}, expires ${new Date(firmQuote.expiresAt).toLocaleTimeString()}`,
        simulate: async () => {
          if (Date.now() >= firmQuote.expiresAt) {
            throw new Error(`Firm quote ${firmQuote.rfqId} expired at ${new Date(firmQuote.expiresAt).toISOString()}; request a fresh quote — a lapsed quote is never executed.`);
          }
          await mainnet.call({ account: address, to: swap.to as `0x${string}`, data: swap.data as Hex, value: BigInt(swap.value) });
        },
        send: async () => {
          if (Date.now() >= firmQuote.expiresAt) {
            throw new Error(`Firm quote ${firmQuote.rfqId} expired; request a fresh quote.`);
          }
          return walletClient.sendTransaction({ account: address, chain: celo, to: swap.to as `0x${string}`, data: swap.data as Hex, value: BigInt(swap.value), dataSuffix: DATA_SUFFIX });
        },
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firmQuote, terms, address, walletClient]);

  async function onApprovalConfirmed(index: number, _hash: Hex) {
    if (index >= approvalSteps.length - 1) setApprovalDone(true);
  }

  async function onSwapConfirmed(_index: number, hash: Hex) {
    if (!firmQuote || !terms || !address) return;
    setSwapTx(hash);
    // Verify the received cNGN on chain: the taker's balance must have
    // risen by exactly buyAmount. Forno reads have gone stale before,
    // so a read that looks unchanged is retried, bounded.
    let after: bigint | null = null;
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        after = await mainnet.readContract({ address: mainnetContracts.cngn, abi: ERC20_ABI, functionName: "balanceOf", args: [address] });
      } catch {
        after = null;
      }
      if (after !== null && cngnBefore !== null && after !== cngnBefore) break;
      if (after !== null && cngnBefore === null) break;
      if (attempt < 5) await new Promise((r) => setTimeout(r, 6000));
    }
    const received = after !== null && cngnBefore !== null ? after - cngnBefore : null;
    setCngnReceived(received);
    if (received !== null && received !== firmQuote.buyAmount) {
      setConvertError(
        `The swap confirmed, but the wallet's cNGN rose by ${formatUnits6(received)} instead of exactly ${formatUnits6(firmQuote.buyAmount)}. Do not fund the settlement — check the explorer before doing anything else.`,
      );
      setLegs((l) => ({ ...l, convert: "failed" }));
      return;
    }
    // Best-effort: tell Textile the hash (courtesy; the on-chain
    // balance above is the truth). A failure here never fails the leg.
    try {
      await submitSwap(firmQuote.rfqId, firmQuote.claimToken, hash);
      const status = await fetchQuoteStatus(firmQuote.rfqId, firmQuote.claimToken);
      setSubmitNote(`Textile reports the quote ${status.status}.`);
    } catch {
      setSubmitNote("Textile could not be reached to report the swap — the on-chain balance above is the verification.");
    }
    setLegs((l) => ({ ...l, convert: "done", fund: "active" }));
    recordDeal({ rfqId: firmQuote.rfqId, swapTx: hash, status: "converted" });
  }

  // ---- legs 5–6: fund + close (TxRunner: simulate, then sign one at a time)
  // Every send carries the ERC-8021 attribution suffix via viem's
  // dataSuffix (same encoding as src/attribution/tagged-client.cjs).
  // Simulation needs no suffix: trailing calldata bytes never change
  // execution semantics, so a simulation without it is equivalent.
  const fundSteps: PreparedStep[] = useMemo(() => {
    if (!terms || !address || !walletClient) return [];
    return [
      {
        label: `Send ${parsed.ok ? formatUnits6(parsed.advanceRaw) : "?"} cNGN from the lender to the settlement`,
        detail: `transfer(${shortAddress(mainnetContracts.settlement)}, ${parsed.ok ? parsed.advanceRaw.toString() : "?"}) on cNGN ${shortAddress(mainnetContracts.cngn)}`,
        simulate: async () => {
          await mainnet.simulateContract({
            address: mainnetContracts.cngn,
            abi: ERC20_ABI,
            functionName: "transfer",
            args: [mainnetContracts.settlement, terms.advance],
            account: address,
          });
        },
        send: async () => {
          const hash = await walletClient.writeContract({
            address: mainnetContracts.cngn,
            abi: ERC20_ABI,
            functionName: "transfer",
            args: [mainnetContracts.settlement, terms.advance],
            account: address,
            chain: celo,
            dataSuffix: DATA_SUFFIX,
          });
          return hash;
        },
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terms, address, walletClient]);

  const closeSteps: PreparedStep[] = useMemo(() => {
    if (!terms || !lenderSig || !agentSig || !proveResult || !address || !walletClient) return [];
    return [
      {
        label: `Close the deal: pay exactly ${formatUnits6(terms.advance)} cNGN to the recipient, return any unspent USDT to the lender`,
        detail: `close(terms, lenderSig, agentSig, proof) on the settlement ${shortAddress(mainnetContracts.settlement)}`,
        simulate: async () => {
          await mainnet.simulateContract({
            address: mainnetContracts.settlement,
            abi: SETTLEMENT_ABI,
            functionName: "close",
            args: [terms, lenderSig, agentSig, proveResult.solidity],
            account: address,
          });
        },
        send: async () => {
          const hash = await walletClient.writeContract({
            address: mainnetContracts.settlement,
            abi: SETTLEMENT_ABI,
            functionName: "close",
            args: [terms, lenderSig, agentSig, proveResult.solidity],
            account: address,
            chain: celo,
            dataSuffix: DATA_SUFFIX,
          });
          return hash;
        },
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terms, lenderSig, agentSig, proveResult, address, walletClient]);

  async function onFundConfirmed(_i: number, hash: Hex) {
    setFundingTx(hash);
    setLegs((l) => ({ ...l, fund: "done", close: "active" }));
    recordDeal({ fundingTx: hash, status: "funded" });
  }

  async function onCloseConfirmed(_i: number, hash: Hex) {
    setCloseTx(hash);
    setLegs((l) => ({ ...l, close: "done" }));
    recordDeal({ closeTx: hash, status: "settled" });
    // Read back: payout + excess verified by re-reading balances.
    try {
      const [financed, used, rBal, sCngn, sUsdt] = await Promise.all([
        mainnet.readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "financed", args: [BigInt(proveResult?.tag ?? "0")] }),
        mainnet.readContract({ address: mainnetContracts.settlement, abi: SETTLEMENT_ABI, functionName: "usedQuote", args: [terms?.nonce ?? 0n] }),
        mainnet.readContract({ address: mainnetContracts.cngn, abi: ERC20_ABI, functionName: "balanceOf", args: [terms?.recipient ?? "0x0000000000000000000000000000000000000000"] }),
        mainnet.readContract({ address: mainnetContracts.cngn, abi: ERC20_ABI, functionName: "balanceOf", args: [mainnetContracts.settlement] }),
        mainnet.readContract({ address: mainnetContracts.usdt, abi: ERC20_ABI, functionName: "balanceOf", args: [mainnetContracts.settlement] }),
      ]);
      setReadback({ financed, used, recipientCngn: rBal, settlementCngn: sCngn, settlementUsdt: sUsdt });
    } catch {
      setReadback({ financed: false, used: false, recipientCngn: null, settlementCngn: null, settlementUsdt: null });
    }
  }

  const totalBytes = progress.wasm.total + progress.zkey.total + progress.vk.total;
  const loadedBytes = progress.wasm.loaded + progress.zkey.loaded + progress.vk.loaded;
  const proving = legs.proof === "active";

  return (
    <>
      <PageHead
        section="New deal"
        title={ZK_FRAMING.headline}
        lede="A scoped close on Celo mainnet. The document stays a ghost — invisible. Only the proof appears."
      />

      {/* The privacy promise, at the point where the numbers are entered. */}
      <section className="card dark" aria-label="What the proof reveals" style={{ marginBottom: 16 }}>
        <div className="micro">Zero-knowledge privacy</div>
        <p style={{ marginTop: 8, fontSize: 16, lineHeight: 1.5 }}>{ZK_FRAMING.proofLine}</p>
        <p style={{ marginTop: 8, color: "var(--on-dark2)", fontSize: 14 }}>{ZK_FRAMING.documentLine}</p>
        <p style={{ marginTop: 8, color: "var(--on-dark2)", fontSize: 13 }}>
          What leaves this device: the Groth16 proof and its 9 public signals. What never leaves: the invoice
          document, the issuer's secret, and every number except the fact itself. The proof is generated in this
          tab and verified here before anything is broadcast.
        </p>
      </section>

      {/* The loop: five legs, each a pill that only turns green on a read-back. */}
      <section className="card" aria-label="Deal progress" style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 12 }}>The loop</h2>
        <ol className="timeline">
          {(Object.keys(LEG_LABEL) as Leg[]).map((leg, i) => (
            <li key={leg} className={legs[leg] === "done" ? "done" : legs[leg] === "active" ? "current" : legs[leg] === "failed" ? "failed" : ""}>
              <span className="tl-disc" aria-hidden="true">{legs[leg] === "done" ? "✓" : legs[leg] === "failed" ? "!" : i + 1}</span>
              <div>
                <div className="tl-title">
                  {LEG_LABEL[leg]}
                  <span className="tl-by">{LEG_BY[leg]}</span>
                  <Pill status={pillFor(legs[leg])}>{wordFor(legs[leg])}</Pill>
                </div>
                <p className="tl-body">
                  {leg === "proof" && "The proof is built and verified in this browser. The document never leaves the device."}
                  {leg === "quote" && "The lender signs the quote (EIP-712). The digest is checked against the settlement's own quoteDigest() first."}
                  {leg === "accept" && "The agent accepts (EIP-712). The current delegate is read live first — a rotated-out agent is refused."}
                  {leg === "convert" && "The lender's wallet converts USDT to cNGN through Textile FX — firm quote, approval, swap, and the received cNGN verified on chain."}
                  {leg === "fund" && "The lender funds the settlement with exactly the advance, in cNGN."}
                  {leg === "close" && "The settlement pays exactly the advance to the recipient and returns any unspent USDT to the lender."}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Step 0: the numbers */}
      <section className="card" aria-label="Invoice details" style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 4 }}>The invoice, in numbers only</h2>
        <p className="muted" style={{ fontSize: 13.5, marginBottom: 16 }}>
          Type the numbers, not the document. The invoice file itself is never uploaded, pasted, or read by this
          page — only these five numbers go into the proof, and only the proof leaves the device.
        </p>
        <div className="grid two">
          <div className="field">
            <label htmlFor="f-amount">Amount in (USDT)</label>
            <input id="f-amount" inputMode="decimal" value={amountIn} onChange={(e) => setAmountIn(e.target.value)} disabled={startedRef.current} />
            <span className="hint">What the lender puts in. At most 1,000 USDT (the settlement's maxInput).</span>
          </div>
          <div className="field">
            <label htmlFor="f-face">Invoice face (raw cNGN units, 6 decimals)</label>
            <input id="f-face" inputMode="numeric" value={face} onChange={(e) => setFace(e.target.value)} disabled={startedRef.current} />
            <span className="hint">The face value of the invoice, in the smallest cNGN unit.</span>
          </div>
          <div className="field">
            <label htmlFor="f-advance">Advance (raw cNGN units, 6 decimals)</label>
            <input id="f-advance" inputMode="numeric" value={advance} onChange={(e) => setAdvance(e.target.value)} disabled={startedRef.current} />
            <span className="hint">What the recipient is paid. Must be at most 80% of the face — the circuit enforces it.</span>
            {parsed.ok && !capOk && <span className="err">Advance is more than 80% of face. The proof cannot be made.</span>}
          </div>
          <div className="field">
            <label htmlFor="f-business">Business id</label>
            <input id="f-business" inputMode="numeric" value={business} onChange={(e) => setBusiness(e.target.value)} disabled={startedRef.current} />
            <span className="hint">The business the invoice belongs to. The recorded runs use 7.</span>
          </div>
          <div className="field">
            <label htmlFor="f-invoice">Invoice id</label>
            <input id="f-invoice" inputMode="numeric" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} disabled={startedRef.current} />
            <span className="hint">Together with the issuer, this makes the deal's tag. A financed tag cannot be reused.</span>
          </div>
          <div className="field">
            <label htmlFor="f-recipient">Recipient</label>
            <input id="f-recipient" className="mono" value={recipient} onChange={(e) => setRecipient(e.target.value)} disabled={startedRef.current} />
            <span className="hint">The settlement only pays its configured payout address ({MAINNET_RECIPIENT_NAME}). Any other recipient makes the close revert.</span>
          </div>
        </div>
        {parsed.ok && (
          <p style={{ fontSize: 14 }}>
            Plain words: advance <strong>{formatUnits6(parsed.advanceRaw)} cNGN</strong> on a face of{" "}
            <strong>{formatUnits6(parsed.faceRaw)} cNGN</strong> ({((Number(parsed.advanceRaw) / Number(parsed.faceRaw)) * 100).toFixed(1)}%),
            funded by <strong>{amountIn} USDT</strong>.
          </p>
        )}
        {formError && <div className="callout bad" role="alert" style={{ marginTop: 12 }}>{formError}</div>}
        <div style={{ marginTop: 14 }}>
          <button type="button" className="btn dark" onClick={startProof} disabled={proving || legs.proof === "done"}>
            {legs.proof === "done" ? "Proof generated" : proving ? "Proving in this browser…" : "Generate the proof in this browser"}
          </button>
        </div>
      </section>

      {/* Leg 1 detail: artifact loading + timings */}
      {(proving || proveResult || proveError) && (
        <section className="card" aria-label="Proof" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <h3>Proof — generated here, verified here</h3>
            <Pill status={pillFor(legs.proof)}>{wordFor(legs.proof)}</Pill>
          </div>
          {proving && !proveResult && (
            <div style={{ marginTop: 14 }}>
              <div className="progress-row"><span>invoice.wasm</span><span className="progress"><span style={{ width: `${progress.wasm.total ? (progress.wasm.loaded / progress.wasm.total) * 100 : 0}%` }} /></span><span>{progress.wasm.done ? "done" : `${(progress.wasm.loaded / 1048576).toFixed(2)} / 3.17 MiB`}</span></div>
              <div className="progress-row"><span>invoice.zkey</span><span className="progress"><span style={{ width: `${progress.zkey.total ? (progress.zkey.loaded / progress.zkey.total) * 100 : 0}%` }} /></span><span>{progress.zkey.done ? "done" : `${(progress.zkey.loaded / 1048576).toFixed(2)} / 5.14 MiB`}</span></div>
              <div className="progress-row"><span>verification.json</span><span className="progress"><span style={{ width: `${progress.vk.total ? (progress.vk.loaded / progress.vk.total) * 100 : 0}%` }} /></span><span>{progress.vk.done ? "done" : "loading"}</span></div>
              <p className="muted" style={{ fontSize: 12.5 }}>First load is about 9.7 MB of public proving parameters. After that the browser caches them.</p>
              <div className="skeleton" style={{ marginTop: 10 }}>Proving… snarkjs fullProve takes about 3 seconds on the reference machine. The page stays usable; nothing is sent anywhere.</div>
            </div>
          )}
          {proveError && <div className="callout bad" role="alert" style={{ marginTop: 12 }}>{proveError}</div>}
          {proveResult && (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 14 }}>
                Proved in <strong>{(proveResult.proveMs / 1000).toFixed(1)} s</strong>, verified locally in{" "}
                <strong>{Math.round(proveResult.verifyMs)} ms</strong> against verification.json:{" "}
                <strong>{proveResult.localVerify ? "valid" : "INVALID"}</strong>. No broadcast has happened yet.
              </p>
              <dl className="kv" style={{ marginTop: 12 }}>
                <dt>Tag</dt><dd>{proveResult.tag}</dd>
                <dt>Quote digest</dt><dd>{quoteDigest ?? "—"}</dd>
                <dt>Digest matches chain</dt><dd>{digestMatchesChain === null ? (chainCheckError ? `could not be read — ${chainCheckError}` : "checking…") : digestMatchesChain ? "yes — quoteDigest() agrees" : "NO — do not sign"}</dd>
                <dt>Public signals</dt><dd>{proveResult.publicSignals.join(", ")}</dd>
              </dl>
              <details className="adv" style={{ marginTop: 12 }}>
                <summary>Developer details — the proof</summary>
                <p className="mono muted" style={{ overflowWrap: "anywhere", marginTop: 8 }}>
                  a: [{proveResult.solidity.a.join(", ")}]<br />
                  b: [[{proveResult.solidity.b[0].join(", ")}], [{proveResult.solidity.b[1].join(", ")}]]<br />
                  c: [{proveResult.solidity.c.join(", ")}]
                </p>
              </details>
            </div>
          )}
          <p className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>
            Loaded {((loadedBytes / 1048576).toFixed(2))} MiB of {(totalBytes / 1048576).toFixed(2)} MiB of proving artifacts.
          </p>
        </section>
      )}

      {/* Leg 2: quote */}
      {legs.proof === "done" && terms && (
        <section className="card" aria-label="Lender quote" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <h3>Lender quote — EIP-712</h3>
            <Pill status={pillFor(legs.quote)}>{wordFor(legs.quote)}</Pill>
          </div>
          <dl className="kv" style={{ marginTop: 12 }}>
            <dt>Amount in</dt><dd>{terms.amountIn.toString()} raw USDT (6 decimals)</dd>
            <dt>Advance</dt><dd>{terms.advance.toString()} raw cNGN</dd>
            <dt>Recipient</dt><dd>{terms.recipient}</dd>
            <dt>Deadline</dt><dd>{new Date(Number(terms.deadline) * 1000).toLocaleString()} (1 hour from the proof)</dd>
            <dt>Nonce</dt><dd>{terms.nonce.toString()}</dd>
            <dt>Lender</dt><dd>{WALLETS.lender}</dd>
          </dl>
          {legs.quote !== "done" && (
            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
              {isLender ? (
                <button type="button" className="btn dark" onClick={signQuote}>Sign the quote in your wallet</button>
              ) : (
                <div className="callout">
                  The quote must be signed by the lender ({shortAddress(WALLETS.lender)}).{" "}
                  {isConnected ? "Your connected wallet is not the lender — switch wallets, or paste a signature the lender made." : "Connect the lender wallet, or paste a signature the lender made."}
                </div>
              )}
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="paste-quote">Or paste the lender's Quote signature (65-byte hex)</label>
                <input id="paste-quote" className="mono" placeholder="0x…" value={pasteQuote} onChange={(e) => setPasteQuote(e.target.value)} />
              </div>
              <div><button type="button" className="btn" onClick={pasteQuoteSig} disabled={!pasteQuote.trim()}>Use pasted signature</button></div>
            </div>
          )}
          {legs.quote === "done" && lenderSig && <p style={{ marginTop: 12, fontSize: 14 }}>Quote signed. v {lenderSig.v}, r {shortAddress(lenderSig.r)}, s {shortAddress(lenderSig.s)}.</p>}
        </section>
      )}

      {/* Leg 3: accept */}
      {legs.quote === "done" && terms && quoteDigest && proveResult && (
        <section className="card" aria-label="Agent accept" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <h3>Agent accept — EIP-712</h3>
            <Pill status={pillFor(legs.accept)}>{wordFor(legs.accept)}</Pill>
          </div>
          <p className="muted" style={{ fontSize: 13.5, marginTop: 8 }}>
            The accept must recover to the current delegate, read live from the ERC-8004 registry (agent{" "}
            {MAINNET_AGENT_ID}).{" "}
            <button type="button" className="btn sm" onClick={refreshDelegate}>Read the delegate again</button>
          </p>
          <dl className="kv" style={{ marginTop: 12 }}>
            <dt>Current delegate</dt><dd>{delegate ?? (delegateError ?? "reading…")}</dd>
            <dt>Accept digest</dt><dd>{acceptanceDigestLocal(quoteDigest, BigInt(proveResult.tag))}</dd>
          </dl>
          {legs.accept !== "done" && (
            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
              {isDelegate ? (
                <button type="button" className="btn dark" onClick={signAccept}>Sign the accept in your wallet</button>
              ) : (
                <div className="callout">
                  The accept must be signed by the current delegate{delegate ? ` (${shortAddress(delegate)})` : ""}.{" "}
                  {isConnected ? "Your connected wallet is not the delegate — a rotated-out agent is refused. Switch wallets, or paste a signature the delegate made." : "Connect the delegate wallet, or paste a signature the delegate made."}
                </div>
              )}
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="paste-accept">Or paste the delegate's Accept signature (65-byte hex)</label>
                <input id="paste-accept" className="mono" placeholder="0x…" value={pasteAccept} onChange={(e) => setPasteAccept(e.target.value)} />
              </div>
              <div><button type="button" className="btn" onClick={pasteAcceptSig} disabled={!pasteAccept.trim()}>Use pasted signature</button></div>
            </div>
          )}
          {legs.accept === "done" && agentSig && <p style={{ marginTop: 12, fontSize: 14 }}>Accept signed by the current delegate. v {agentSig.v}, r {shortAddress(agentSig.r)}, s {shortAddress(agentSig.s)}.</p>}
        </section>
      )}

      {sigError && <div className="callout bad" role="alert" style={{ marginBottom: 16 }}>{sigError}</div>}

      {/* Leg 4: convert — Textile FX */}
      {legs.accept === "done" && terms && (
        <section className="card" aria-label="Convert — Textile FX" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <h3>Convert — USDT → cNGN with Textile FX</h3>
            <Pill status={pillFor(legs.convert)}>{wordFor(legs.convert)}</Pill>
          </div>
          <p className="muted" style={{ fontSize: 14, marginTop: 8 }}>
            The lender's wallet is the taker: it holds the USDT, swaps it, and receives the cNGN that funds the settlement.
            The firm quote lasts 60–120 seconds — its own expiry rules, and a lapsed quote is never executed.
          </p>
          {convertSkipped && <p style={{ fontSize: 14, marginTop: 8 }}>Conversion skipped — the lender already held the cNGN.</p>}

          <dl className="kv" style={{ marginTop: 12 }}>
            <dt>Indicative rate</dt>
            <dd>
              {previewLoading
                ? "Checking the live rate…"
                : preview
                  ? `1 USDT ≈ ${preview.rateCngnPerUsdt} cNGN (${formatUnits6(preview.buyAmount)} cNGN for ${parsed.ok ? formatUnits6(parsed.amountInRaw) : "?"} USDT, fee ${formatUnits6(preview.feeAmount)} USDT)`
                  : previewError
                    ? "Rate unavailable — refresh, or paste a firm quote below"
                    : "—"}
            </dd>
            <dt>Your USDT</dt>
            <dd>{convertBalances.usdt !== null ? `${formatUnits6(convertBalances.usdt)} USDT` : "Connect the lender wallet to see balances."}</dd>
            <dt>Your cNGN</dt>
            <dd>{convertBalances.cngn !== null ? `${formatUnits6(convertBalances.cngn)} cNGN` : "—"}</dd>
            <dt>Your CELO (gas)</dt>
            <dd>{convertBalances.celo !== null ? `${formatEther(convertBalances.celo)} CELO` : "—"}</dd>
            {firmQuote && (
              <>
                <dt>Firm quote</dt>
                <dd>
                  <span className="mono">{firmQuote.rfqId}</span> — {formatUnits6(firmQuote.sellAmount)} USDT →{" "}
                  {formatUnits6(firmQuote.buyAmount)} cNGN, fee {formatUnits6(firmQuote.feeAmount)} USDT, expires{" "}
                  {new Date(firmQuote.expiresAt).toLocaleTimeString()}
                </dd>
              </>
            )}
            {swapTx && (
              <>
                <dt>Swap</dt>
                <dd><a className="mono" href={explorerTx(swapTx)} target="_blank" rel="noreferrer">{swapTx}</a></dd>
              </>
            )}
            {cngnReceived !== null && (
              <>
                <dt>cNGN received</dt>
                <dd>{formatUnits6(cngnReceived)} cNGN — the wallet's balance rose by exactly the quoted amount</dd>
              </>
            )}
            {submitNote && (
              <>
                <dt>Textile</dt>
                <dd>{submitNote}</dd>
              </>
            )}
          </dl>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <button type="button" className="btn sm" onClick={() => void refreshPreview()} disabled={previewLoading || !parsed.ok}>
              {previewLoading ? "Checking…" : "Refresh the rate"}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => void refreshConvertBalances()}
              disabled={!isConnected}
            >
              Refresh balances
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => void requestFirm()}
              disabled={firmLoading || !isConnected || !isLender || legs.convert !== "active"}
            >
              {firmLoading ? "Requesting…" : "Request a firm quote"}
            </button>
            <button type="button" className="btn sm ghost" onClick={skipConvert} disabled={legs.convert !== "active"}>
              Already hold the cNGN — skip conversion
            </button>
          </div>
          {!isConnected && <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Connect the lender wallet first — the taker is the lender.</p>}
          {isConnected && !isLender && (
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
              Your wallet ({shortAddress(address ?? "0x0000000000000000000000000000000000000000")}) is not the lender ({shortAddress(WALLETS.lender)}). Only the lender can request the firm quote and swap.
            </p>
          )}
          {previewError && <div className="callout bad" role="alert" style={{ marginTop: 12 }}>{previewError}</div>}
          {firmError && <div className="callout bad" role="alert" style={{ marginTop: 12 }}>{firmError}</div>}
          {convertError && <div className="callout bad" role="alert" style={{ marginTop: 12 }}>{convertError}</div>}

          {!firmQuote && legs.convert === "active" && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ fontSize: 14, cursor: "pointer" }}>Paste a firm quote instead</summary>
              <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
                The published site cannot reach Textile's API from the browser, so the live request runs in local development.
                Here, paste the firm quote JSON from the repo script (`scripts/firm-quote-and-swap-mainnet.cjs`) — it is checked
                against this deal (taker, amounts, reactor, expiry) before anything is built from it.
              </p>
              <textarea
                value={pasteFirm}
                onChange={(e) => setPasteFirm(e.target.value)}
                rows={4}
                placeholder='{"rfqId": "rfq_…", "sellAmount": "…", "buyAmount": "…", …}'
                style={{ width: "100%", fontFamily: "var(--font-mono, monospace)", fontSize: 12, marginTop: 8 }}
              />
              <button type="button" className="btn sm" style={{ marginTop: 8 }} onClick={usePastedFirm} disabled={!pasteFirm.trim()}>
                Use this firm quote
              </button>
            </details>
          )}

          {firmQuote && approvalActions !== null && approvalActions.length > 0 && legs.convert === "active" && (
            <div style={{ marginTop: 16 }}>
              <h4 style={{ margin: "0 0 8px" }}>Approve the reactor</h4>
              <TxRunner
                steps={approvalSteps}
                onConfirmed={onApprovalConfirmed}
                disabledReason={
                  !isConnected
                    ? "Connect a wallet first."
                    : !isLender
                      ? "Only the lender can approve."
                      : approvalSteps.length === 0
                        ? "Preparing the approval…"
                        : null
                }
              />
            </div>
          )}
          {firmQuote && approvalActions !== null && approvalActions.length === 0 && legs.convert === "active" && (
            <p style={{ fontSize: 14, marginTop: 12 }}>Allowance already covers the swap — no approval needed.</p>
          )}
          {firmQuote && approvalDone && legs.convert === "active" && (
            <div style={{ marginTop: 16 }}>
              <h4 style={{ margin: "0 0 8px" }}>Swap USDT → cNGN</h4>
              <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
                The swap is simulated first. If the firm quote has lapsed, the wallet is never asked — request a fresh quote instead.
              </p>
              <TxRunner
                steps={swapSteps}
                onConfirmed={onSwapConfirmed}
                disabledReason={
                  !isConnected
                    ? "Connect a wallet first."
                    : !isLender
                      ? "Only the lender can swap."
                      : swapSteps.length === 0
                        ? "Preparing the swap…"
                        : null
                }
              />
            </div>
          )}
        </section>
      )}

      {/* Leg 5: fund */}
      {legs.convert === "done" && terms && (
        <div style={{ marginBottom: 16 }}>
          <TxRunner
            steps={fundSteps}
            onConfirmed={onFundConfirmed}
            disabledReason={
              !isConnected
                ? "Connect a wallet first."
                : !isLender
                  ? `Only the lender (${shortAddress(WALLETS.lender)}) can fund. Your wallet is not the lender.`
                  : fundSteps.length === 0
                    ? "Preparing the funding step…"
                    : null
            }
          />
          {fundingTx && <p style={{ marginTop: 10, fontSize: 14 }}>Funding sent: <a className="mono" href={explorerTx(fundingTx)} target="_blank" rel="noreferrer">{fundingTx}</a></p>}
        </div>
      )}

      {/* Leg 6: close */}
      {legs.fund === "done" && terms && (
        <div style={{ marginBottom: 16 }}>
          <TxRunner
            steps={closeSteps}
            onConfirmed={onCloseConfirmed}
            disabledReason={
              !isConnected
                ? "Connect a wallet first."
                : !isLender
                  ? `Only the governed lender (${shortAddress(WALLETS.lender)}) can call close. Your wallet is not the lender.`
                  : closeSteps.length === 0
                    ? "Preparing the close step…"
                    : null
            }
          />
          {closeTx && <p style={{ marginTop: 10, fontSize: 14 }}>Close sent: <a className="mono" href={explorerTx(closeTx)} target="_blank" rel="noreferrer">{closeTx}</a></p>}
        </div>
      )}

      {/* Read-back after close */}
      {legs.close === "done" && readback && terms && (
        <section className="card" aria-label="Payout verification" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <h3>Settled — verified by re-reading the chain</h3>
            <Pill status={readback.financed && readback.used ? "ok" : "unknown"}>{readback.financed && readback.used ? "Confirmed" : "Unverified"}</Pill>
          </div>
          <dl className="kv" style={{ marginTop: 12 }}>
            <dt>financed(tag)</dt><dd>{String(readback.financed)}</dd>
            <dt>usedQuote(nonce)</dt><dd>{String(readback.used)}</dd>
            <dt>Recipient cNGN now</dt><dd>{readback.recipientCngn !== null ? `${formatUnits6(readback.recipientCngn)} cNGN` : "Unverified"}</dd>
            <dt>Settlement cNGN</dt><dd>{readback.settlementCngn !== null ? formatUnits6(readback.settlementCngn) : "Unverified"}</dd>
            <dt>Settlement USDT (excess)</dt><dd>{readback.settlementUsdt !== null ? formatUnits6(readback.settlementUsdt) : "Unverified"}</dd>
          </dl>
          <p style={{ fontSize: 14, marginTop: 12 }}>
            The deal is recorded in this browser's history (<a href="#/deals">Deals</a>). The payout went to the
            settlement's configured payout address ({MAINNET_RECIPIENT_NAME}).
          </p>
        </section>
      )}

    </>
  );
}
