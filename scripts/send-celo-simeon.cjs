// Send 0.15 CELO from the lender wallet to Simeon Jude (Jason, 2026-12-07).
// The recipient is NOT typed by hand: it is read from the live settlement
// record (verification/mainnet-settlement.json, payout field) and asserted
// equal to the address Jason pasted in chat. The send goes through the ONE
// tagged client (ERC-8021 suffix attached where the client is built), so the
// transfer is tagged like every other mainnet send. The key is read from
// disk and never printed, logged, or stored.
'use strict';

const fs = require('fs');
const path = require('path');
const { parseEther, formatEther } = require('viem');
const {
  CHAIN_ID,
  MAINNET_RPC,
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
} = require('../src/attribution/tagged-client.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_ADDRESS = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const EXPECTED_RECIPIENT = '0x60fca230712c9b6aeedb96245d192198fc41ca9e'; // Simeon Jude, as Jason pasted it
const AMOUNT_STR = process.argv[2] || '0.15';
const AMOUNT = parseEther(AMOUNT_STR);
const RECORD_PATH = path.join(REPO_ROOT, 'verification', `simeon-celo-${AMOUNT_STR}.json`);

function loadKey(p) {
  const raw = fs.readFileSync(p, 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

async function main() {
  const publicClient = mainnetPublicClient();
  const chainId = await publicClient.getChainId();
  if (chainId !== CHAIN_ID) throw new Error(`expected chainId ${CHAIN_ID}, got ${chainId} from ${MAINNET_RPC}`);

  // Recipient: from the live settlement record, asserted against Jason's pasted address.
  const settlement = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'verification', 'mainnet-settlement.json'), 'utf8'));
  const recipient = settlement.payout;
  if (!recipient || recipient.toLowerCase() !== EXPECTED_RECIPIENT.toLowerCase()) {
    throw new Error(`settlement payout ${recipient} does not match expected recipient ${EXPECTED_RECIPIENT}. No tx sent.`);
  }
  // Guard against the known typo address (settlement #1): never pay it.
  const TYPO = '0x60fca230712c9b6e9edb96245d192198fc41ca9e';
  if (recipient.toLowerCase() === TYPO.toLowerCase()) throw new Error('recipient is the known typo address. No tx sent.');

  const lenderClient = buildTaggedClient(loadKey(path.join(REPO_ROOT, 'wallets', 'lender.key')));
  if (lenderClient.account.address.toLowerCase() !== LENDER_ADDRESS.toLowerCase()) {
    throw new Error('wallets/lender.key does not match the lender address. No tx sent.');
  }

  const lenderBefore = await publicClient.getBalance({ address: LENDER_ADDRESS });
  const recipientBefore = await publicClient.getBalance({ address: recipient });
  if (lenderBefore < AMOUNT) throw new Error(`lender balance ${formatEther(lenderBefore)} CELO cannot cover ${AMOUNT_STR} CELO. No tx sent.`);

  const txHash = await lenderClient.sendTransaction({ to: recipient, value: AMOUNT });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') throw new Error(`transfer tx ${txHash} reverted`);

  const lenderAfter = await publicClient.getBalance({ address: LENDER_ADDRESS });
  const recipientAfter = await publicClient.getBalance({ address: recipient });
  const gasCost = receipt.gasUsed * (receipt.effectiveGasPrice || 0n);
  const decoded = await verifyTaggedTx(txHash);

  const record = {
    recipient,
    recipientName: 'Simeon Jude',
    amountCelo: AMOUNT_STR,
    amountWei: AMOUNT.toString(),
    from: LENDER_ADDRESS,
    txHash,
    block: Number(receipt.blockNumber),
    status: receipt.status,
    gasUsed: receipt.gasUsed.toString(),
    gasCostWei: gasCost.toString(),
    gasCostCelo: formatEther(gasCost),
    lenderBalanceBeforeWei: lenderBefore.toString(),
    lenderBalanceAfterWei: lenderAfter.toString(),
    recipientBalanceBeforeWei: recipientBefore.toString(),
    recipientBalanceAfterWei: recipientAfter.toString(),
    recipientGainWei: (recipientAfter - recipientBefore).toString(),
    tagCodes: decoded ? decoded.codes : null,
    tagSchema: decoded ? decoded.schema : null,
    recordedAt: new Date().toISOString(),
  };
  fs.writeFileSync(RECORD_PATH, JSON.stringify(record, null, 2) + '\n');

  console.log(JSON.stringify({
    txHash,
    block: record.block,
    status: record.status,
    recipientGainCelo: formatEther(recipientAfter - recipientBefore),
    gasCostCelo: record.gasCostCelo,
    lenderAfterCelo: formatEther(lenderAfter),
    recipientAfterCelo: formatEther(recipientAfter),
    tagCodes: record.tagCodes,
  }, null, 2));
}

main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exit(1);
});
