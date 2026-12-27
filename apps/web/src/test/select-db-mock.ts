import { vi } from "vitest";

import { createSelectSequenceMock } from "./drizzle-mock";

/**
 * `db.select()` だけを使う集計クエリのテストで `@/lib/db` を差し替える module
 * 集計クエリDBモック
 *
 * `select` は {@link sequence} に設定した結果を呼び出し順に返す spy で、表の
 * カラム名は `schema-mock` が持つ:
 *
 * ```ts
 * vi.mock("@/lib/db", async () => await import("@/test/select-db-mock"));
 * import { select, sequence } from "@/test/select-db-mock";
 *
 * beforeEach(() => select.mockClear());
 * ```
 *
 * `insert`・`transaction` も使うクエリは、この module ではなくテスト固有の `db` を組む。
 *
 * このモジュールはテスト専用。
 */
export const sequence = createSelectSequenceMock();

/** `db.select` の差し替え先。呼び出しの回数と選んだ列を検証する */
export const select = vi.fn(sequence.select);

export const db = { select };

export * from "./schema-mock";
