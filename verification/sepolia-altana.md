# Altana session attempt — Sepolia task S3 (recorded trace)

Celo Sepolia ONLY (chain 11142220, `https://celo-sepolia.drpc.org`); Altana testnet relay `https://testnet-relay.altana.network`. No Anvil, no fork, no mainnet broadcast, no real funds.

Outcome: **BLOCKED**.

## Config (SDK `CELO_SEPOLIA`, verified in-test)

| Field | Value |
|---|---|
| Chain ID | 11142220 |
| KeyStore | `0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6` |
| KeyStore code on Sepolia | 8756 bytes |
| Relay | `https://testnet-relay.altana.network` |
| Wallet (counterfactual, = lender admin) | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` |

## Session design

- Spend cap: exactly the advance, `1,463,462,509` raw TNGN per day (token `0x3D9B49d4730eB8882c793d7750187B74eE26fb88`).
- Allowlist: settlement `close()` (`0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`) + Sepolia USDT `transfer` (`0xd077A400968890Eacc75cdc901F0356c943e4fDb`) + TNGN `transfer` (`0x3D9B49d4730eB8882c793d7750187B74eE26fb88`).
- The Textile LimitOrderReactor has NO Sepolia deployment and is NOT allowlisted; the mainnet reactor address was NOT put in a Sepolia allowlist.
- Expiry: 24h from grant (unix 1796722776).

## Relay fee quote (quoteGrantSession — nothing signed or sent)

```json
{
  "lines": [
    {
      "chainId": 11142220,
      "kind": "account",
      "payer": "0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78",
      "feeToken": "0x01C5C0122039549AD1493B8220cABEdD739BC44E",
      "value": "455109640049648322",
      "needed": "455109640049648322",
      "neededFromRelay": false,
      "legs": [
        {
          "chainId": 11142220,
          "combinedGas": "4527145"
        }
      ],
      "charges": [
        {
          "chainId": 11142220,
          "feeToken": "0x01C5C0122039549AD1493B8220cABEdD739BC44E",
          "fee": "1042302",
          "feeTokenDeficit": "0"
        }
      ],
      "fee": "1042302",
      "needs": [
        {
          "chainId": 11142220,
          "token": "0x01C5C0122039549AD1493B8220cABEdD739BC44E",
          "amount": "1042302",
          "fromRelay": false,
          "symbol": "USDC",
          "decimals": 6
        },
        {
          "chainId": 11142220,
          "token": "0x0000000000000000000000000000000000000000",
          "amount": "455109640049648322",
          "fromRelay": false
        }
      ]
    }
  ],
  "balances": [
    {
      "chainId": 11142220,
      "address": "0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78",
      "token": "0x01C5C0122039549AD1493B8220cABEdD739BC44E",
      "symbol": "USDC",
      "decimals": 6,
      "balance": "20000000",
      "needed": "1042302",
      "sufficient": true
    },
    {
      "chainId": 11142220,
      "address": "0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78",
      "token": "0x0000000000000000000000000000000000000000",
      "symbol": "S-CELO",
      "decimals": 18,
      "balance": "3676747307717927356",
      "needed": "455109640049648322",
      "sufficient": true
    }
  ],
  "complete": true
}
```

## Grant

```json
{
  "attempted": true,
  "liveGranted": false,
  "status": "designed-only",
  "keyId": null,
  "keyHash": null,
  "grantTransactionHash": null,
  "liveGrantError": "AltanaError unknown: Invalid auth item nonce, expected 43, got 0. Try again; the debug log has the whole failure.",
  "legs": null,
  "retry": {
    "attempted": true,
    "liveGranted": false,
    "liveGrantError": "AltanaError unknown: Invalid auth item nonce, expected 44, got 0. Try again; the debug log has the whole failure."
  }
}
```

## What did NOT happen

- The grant WAS attempted (and retried identically once) and was refused by the testnet relay at prepare time, before any transaction: no KeyStore registration, no session key, no funds moved, no gas spent.
- No `close()` was executed via any key; the settlement was NOT funded in this test and no payout happened.
- The session stays DESIGNED-ONLY on Sepolia as on mainnet.
