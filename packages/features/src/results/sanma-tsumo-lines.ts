import {
  resolveSanmaTsumoTotals,
  type ScoreQuestion,
} from "@mahjong-scoring/core";

/**
 * 三麻のツモの解説に出す 2 行
 * 三麻ツモの解説行
 */
export interface SanmaTsumoLines {
  /** 支払いの足し算と合計（「子 2000 + 親 4000 = 合計 6000点」） */
  readonly total: string;
  /** 四麻との差（「ツモ損：四麻より 2000点少ない」） */
  readonly loss: string;
}

/**
 * 三麻のツモの問題の解説に出す、合計と四麻との差の行を組む
 * 三麻ツモの解説行組み立て
 *
 * 回答欄は四麻と同じ「子から / 親から」のままにし、合計は答えさせない。
 * 代わりに解説で、受け取る合計と四麻より少ない額を必ず見せる — ツモ損を
 * 知らない人は、点数表の数字が同じなので四麻と同じだけ受け取れると思い込む。
 * web とアプリの答え合わせが同じ文を出すための共有部分で、囲みの見た目は
 * 各アプリが持つ。
 *
 * 点数は桁区切りなしの文字列で渡す（答え合わせの他の点数の表記
 * `formatScoreAnswer` と揃える。数のまま渡すと ICU が言語の桁区切りを付ける）。
 *
 * @param question - 出題
 * @param t - `agariScore` 名前空間の翻訳関数（`result.sanmaTsumo.*` を引く）
 * @returns 三麻のツモの問題なら 2 行。四麻・ロンの問題は undefined
 */
export function buildSanmaTsumoLines(
  question: Pick<
    ScoreQuestion,
    "sanma" | "isTsumo" | "jikaze" | "answer" | "ruleConfig"
  >,
  t: (key: string, values: Record<string, string>) => string,
): SanmaTsumoLines | undefined {
  const totals = resolveSanmaTsumoTotals(question);
  if (totals === undefined) return undefined;
  const { payment } = question.answer;
  if (payment.type === "ron") return undefined;

  const total = String(totals.total);
  return {
    total:
      payment.type === "koTsumo"
        ? t("result.sanmaTsumo.ko", {
            ko: String(payment.amount[0]),
            oya: String(payment.amount[1]),
            total,
          })
        : t("result.sanmaTsumo.oya", { each: String(payment.amount), total }),
    loss: t("result.sanmaTsumo.loss", {
      loss: String(totals.yonmaTotal - totals.total),
    }),
  };
}
