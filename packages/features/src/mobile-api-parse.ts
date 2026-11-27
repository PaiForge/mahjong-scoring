import type { z } from "zod";

/**
 * スキーマで検証し、通ればその値を返す。形が違えば undefined
 * スキーマ検証
 *
 * アプリ向け API の応答パーサ（`parseMobile*Response`）が、応答をそのまま
 * 契約の型で返すときの定型（`safeParse` して成功なら `data`、失敗なら
 * undefined）。戻り値の型はスキーマの出力型から導出する。値を詰め替える・
 * 要素ごとに検証する応答は、この関数を通さず各パーサが書く。
 *
 * @param schema - 応答の契約を表す zod スキーマ
 * @param body - 検証する値（JSON をパースしたもの）
 */
export function parseWithSchema<TSchema extends z.ZodType>(
  schema: TSchema,
  body: unknown,
): z.output<TSchema> | undefined {
  const parsed = schema.safeParse(body);
  return parsed.success ? parsed.data : undefined;
}

/**
 * 列挙したコードのどれかかを判定する型ガードを作る
 * コードの型ガード生成
 *
 * アプリ向け API の契約（各 `mobile-api.ts`）は失敗の理由を `as const` の
 * 配列で列挙し、応答の `error` がその 1 つかを確かめる型ガードを公開する。
 * 判定は「文字列で、列挙に含まれる」だけなので、契約ごとに同じ形を書かず
 * ここで組む。web の Route Handler とモバイルの API クライアントが同じ判定を
 * 共有するため、両アプリが読める純粋な層に置く。集合は生成時に 1 度だけ作る。
 *
 * @param codes - 通す値の一覧（`as const` の配列。型述語はその要素の型になる）
 */
export function createCodeGuard<const T extends string>(
  codes: readonly T[],
): (value: unknown) => value is T {
  const codeSet: ReadonlySet<string> = new Set(codes);
  return (value: unknown): value is T =>
    typeof value === "string" && codeSet.has(value);
}
