// Deal 2 recon — read-only. Live balances + Textile indicative preview for
// 0.2 USDT (200,000 raw). The floor check: if the API rejects 0.2 USDT,
// deal 2 stops here and reports it. No signing, no spending.
'use strict';

const { erc20Abi } = require('viem');
const { mainnetPublicClient } = require('../src/attribution/tagged-client.cjs');
const { previewQuote, USDT, CNGN } = require('../src/payout/textile.cjs');

const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const TAKER = '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd';
const SIMEON = '0x60fca230712c9b6aeedb96245d192198fc41ca9e';
const SELL = 200_000n;

async function main() {
  const client = mainnetPublicClient();
  const chainId = await client.getChainId();
  if (chainId !== 42220) throw new Error(`expected chainId 42220, got ${chainId}`);

  const [lenderCelo, takerCelo, takerUsdt, takerCngn, simeonCelo, simeonCngn] = await Promise.all([
    client.getBalance({ address: LENDER }),
    client.getBalance({ address: TAKER }),
    client.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    client.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    client.getBalance({ address: SIMEON }),
    client.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [SIMEON] }),
  ]);
  console.log(JSON.stringify({
    chainId,
    lenderCeloWei: lenderCelo.toString(),
    takerCeloWei: takerCelo.toString(),
    takerUsdtRaw: takerUsdt.toString(),
    takerCngnRaw: takerCngn.toString(),
    simeonCeloWei: simeonCelo.toString(),
    simeonCngnRaw: simeonCngn.toString(),
    takerUsdtCoversSell: takerUsdt >= SELL,
    takerUsdtBufferRaw: (takerUsdt - SELL).toString(),
  }, null, 2));

  try {
    const preview = await previewQuote(SELL);
    console.log(JSON.stringify({
      preview: 'OK',
      sellAmount: preview.sellAmount.toString(),
      buyAmount: preview.buyAmount.toString(),
      feeAmount: preview.feeAmount.toString(),
      takerPays: preview.takerPays.toString(),
      rateCngnPerUsdt: preview.rateCngnPerUsdt,
      availableSellAmount: preview.availableSellAmount.toString(),
    }, null, 2));
  } catch (e) {
    console.log(JSON.stringify({ preview: 'REJECTED', error: String(e && e.message ? e.message : e) }, null, 2));
    process.exit(2);
  }
}

main().catch((e) => { console.error(`RECON FAILED: ${e.message}`); process.exit(1); });
