import { describe, expect, it, vi } from "vitest";
import type { CachedCoverage } from "@/lib/cache/coverage";
import type { RawParsedTransaction, SolanaRpcAdapter } from "@/lib/rpc/generic-adapter";
import { read } from "@/lib/semantic/testing";
import type { CanonicalTransaction } from "@/lib/solana/canonical";
import { type IngestionCache, ingestWallets, type SignatureEntry } from "./ingest";

const raw = read<RawParsedTransaction>("basic/sol-transfer.json");
const signature = raw.transaction.signatures[0];
const [PAUSED, ACTIVE] = raw.transaction.message.accountKeys.map((k) => k.pubkey);
const range = { start: new Date((raw.blockTime! - 3600) * 1000).toISOString(), end: new Date((raw.blockTime! + 3600) * 1000).toISOString() };

describe("ingestWallets", () => {
  it("still fetches a transaction a paused wallet couldn't load, for a later wallet that shares it", async () => {
    // The paused wallet has the signature indexed and its range covered, but not the transaction itself.
    const signatures = new Map<string, SignatureEntry[]>([[PAUSED, [{ signature, blockTime: raw.blockTime! }]]]);
    const coverage = new Map<string, CachedCoverage>([[PAUSED, { wallet: PAUSED, ranges: [{ ...range, complete: true }], updatedAt: range.end }]]);
    const cache: IngestionCache = {
      getCoverage: async (wallet) => coverage.get(wallet),
      putCoverage: async () => {},
      getWalletSignatures: async (wallet) => signatures.get(wallet) ?? [],
      putWalletSignatures: async () => {},
      getTransactions: async () => new Map<string, CanonicalTransaction>(),
      putTransactions: async () => {},
      describeWriteError: String,
    };
    const getTransaction = vi.fn(async () => raw);
    const adapter = {
      getSignaturesForAddress: async (address: string, opts: { before?: string }) =>
        address === ACTIVE && !opts.before ? [{ signature, slot: raw.slot, blockTime: raw.blockTime, err: null }] : [],
      getTransaction,
      getTokenAccountsByOwner: async () => [],
      getAccountInfo: async () => null,
      getAsset: async () => null,
    } as unknown as SolanaRpcAdapter;

    const result = await ingestWallets({ adapter, wallets: [PAUSED, ACTIVE], range, signal: new AbortController().signal, cache, cacheOnly: new Set([PAUSED]) });

    expect(getTransaction).toHaveBeenCalledWith(signature, expect.anything());
    expect(result.transactions.has(signature)).toBe(true);
    const active = result.wallets.find((w) => w.wallet === ACTIVE)!;
    expect(active.coverage.transactionCount).toBe(1);
  });
});
