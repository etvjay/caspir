// Plain formatting helpers. No chain data is typed here.
export function shortHex(value: string, head = 6, tail = 4): string {
  if (typeof value !== "string" || value.length <= head + tail + 2) return value;
  return `${value.slice(0, head + 2)}…${value.slice(-tail)}`;
}

export function shortAddress(address: string): string {
  return shortHex(address, 6, 4);
}

/** Raw 6-decimal token units -> human string, e.g. 1463462509n -> "1,463.46". */
export function formatUnits6(raw: bigint, decimals = 2): string {
  const whole = raw / 1_000_000n;
  const frac = raw % 1_000_000n;
  const fracStr = frac.toString().padStart(6, "0").slice(0, decimals);
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${wholeStr}.${fracStr}`;
}

/** CELO wei -> "1.2345" (4 dp). */
export function formatCelo(wei: bigint): string {
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n).toString().padStart(18, "0").slice(0, 4);
  return `${whole}.${frac}`;
}

export function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
}

export function isTxHash(value: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(value.trim());
}

export function isAddress(value: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(value.trim());
}

export function isDecimalTag(value: string): boolean {
  return /^[0-9]+$/.test(value.trim());
}
