import { describe, expect, it } from "vitest";
import { NATIVE_SOL } from "@/lib/assets/assets";
import { FEE, makeTx, SOL } from "@/lib/semantic/testing";
import { reconstructWalletState } from "./reconstruct";
import { summarizeEffect } from "./summarize";

describe("summarizeEffect counterparties", () => {
  it("leaves the sender's network fee out of what it sent", () => {
    const tx = makeTx({ native: { sender: [10 * SOL, 9 * SOL - FEE], receiver: [0, SOL] } });
    const summary = summarizeEffect(reconstructWalletState("receiver", [tx], { historyComplete: true }).effects[0], tx);
    expect(summary.counterparties).toEqual([{ address: "sender", assetId: NATIVE_SOL, delta: String(-SOL) }]);
  });
});
