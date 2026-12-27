import { vi } from "vitest";

/**
 * 解説・レッスンからの 1 問練習のテストで `use-practice-quota` を差し替える module
 * 回数制限モック
 *
 * 残り回数の問い合わせ（`source.peek`）と 1 問の要求（`source.ask`）を spy に
 * する。応答は各テストが決め、残り回数の本文は {@link SIGNED_IN_QUOTA} を元に作る:
 *
 * ```ts
 * vi.mock("../../_hooks/use-practice-quota", async () => await import("../../_hooks/practice-quota-mock"));
 * ```
 *
 * このモジュールはテスト専用。
 */
export const refreshAgariQuota = vi.fn();

export const source = { peek: vi.fn(), ask: vi.fn() };

/** ログイン済みで、無料枠の残りがある応答 */
export const SIGNED_IN_QUOTA = {
  remaining: 3,
  limit: 5,
  signedIn: true,
  allowed: true,
  benefits: [],
};
