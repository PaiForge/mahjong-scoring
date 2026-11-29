import { vi } from "vitest";

/**
 * `next/cache` の再検証（`revalidatePath` / `revalidateTag`）のテスト用スタブ
 * キャッシュ再検証モック
 *
 * 書き込みの Server Action・Route Handler は、保存の後に画面やタグを再検証する。
 * 各テストが同じ `vi.fn()` 生成と `vi.mock` 登録を書いていたのでここへまとめる。
 * export はモック対象の module 形にも揃えてあるため、`vi.mock` のファクトリに
 * そのまま渡せる:
 *
 * ```ts
 * vi.mock("next/cache", async () => await import("@/test/next-cache-mock"));
 * ```
 *
 * `unstable_cache` は持たない（呼び出しの記録や鍵ごとの出し分けがテストごとに
 * 違うため、使うテストが自分で書く）。管理者の Server Action のテストは
 * `admin-action-mocks` 経由で同じ関数を受け取る。
 *
 * このモジュールはテスト専用。
 */

/** `next/cache` の `revalidatePath` の差し替え先 */
export const mockRevalidatePath = vi.fn();

/** `next/cache` の `revalidateTag` の差し替え先 */
export const mockRevalidateTag = vi.fn();

/** `vi.mock("next/cache", ...)` 用のエイリアス */
export const revalidatePath = mockRevalidatePath;

/** `vi.mock("next/cache", ...)` 用のエイリアス */
export const revalidateTag = mockRevalidateTag;
