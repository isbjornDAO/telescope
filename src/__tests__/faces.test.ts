import { expect, it } from "@jest/globals";
import { faceSeed } from "@/components/explore/face";

it("draws one face for a wallet, however its address is spelled", () => {
  const kept = "0x52908400098527886e0f7030069857d2e4169ee7";
  const fromTheWallet = "0x52908400098527886E0F7030069857D2E4169EE7";
  expect(faceSeed(fromTheWallet)).toBe(kept);
  expect(faceSeed(kept)).toBe(kept);
});

it("leaves every other seed alone, so a nameless face stays its own", () => {
  for (const seed of ["cb69df4c", "you", "Story:Kakapo", "0xABC"]) expect(faceSeed(seed)).toBe(seed);
});
