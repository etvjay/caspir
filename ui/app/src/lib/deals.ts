// Run history: localStorage only. Nothing leaves the device.
// A deal is recorded when its proof is generated and updated as each
// leg's receipt is read back.
export interface StoredDeal {
  id: string;
  createdAt: number;
  tag: string | null;
  nonce: string;
  invoiceId: string;
  faceRaw: string;
  advanceRaw: string;
  amountInRaw: string;
  recipient: string;
  quoteDigest: string | null;
  fundingTx: string | null;
  closeTx: string | null;
  rfqId: string | null;
  swapTx: string | null;
  status: "draft" | "proved" | "quoted" | "accepted" | "converted" | "funded" | "settled" | "failed";
  note: string | null;
}

const KEY = "scoped-celo.deals.v1";

export function loadDeals(): StoredDeal[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredDeal[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDeals(deals: StoredDeal[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(deals));
  } catch {
    // Storage full or blocked: history is a convenience, not the deal.
  }
}

export function upsertDeal(deal: StoredDeal): StoredDeal[] {
  const deals = loadDeals();
  const i = deals.findIndex((d) => d.id === deal.id);
  if (i >= 0) deals[i] = deal;
  else deals.unshift(deal);
  saveDeals(deals);
  return deals;
}

export function newDealId(): string {
  return `deal-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}
