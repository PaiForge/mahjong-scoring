import {
  HaiKind,
  resolveSanmaTsumoTotals,
  type ScoreQuestion,
} from "@mahjong-scoring/core";
import { NUKI_DORA_NAME } from "@mahjong-scoring/core/core/yaku-names";

/**
 * 三麻の問題の解説に添える補足
 * 三麻の解説の補足
 */
export interface SanmaResultNotes {
  /** ツモの支払いの足し算と合計（「子 2000 + 親 4000 = 合計 6000点」） */
  readonly tsumoTotal?: string;
  /** 四麻との差（「ツモ損：四麻より 2000点少ない」） */
  readonly tsumoLoss?: string;
  /** 表示牌が西で、抜いた北がドラにも数えられていること */
  readonly nukiPeiIsDora?: string;
}

type NotesQuestion = Pick<
  ScoreQuestion,
  | "sanma"
  | "isTsumo"
  | "jikaze"
  | "answer"
  | "ruleConfig"
  | "doraMarkers"
  | "uraDoraMarkers"
  | "yakuDetails"
>;

/**
 * 三麻の問題の解説に添える補足の文を組む
 * 三麻の解説の補足組み立て
 *
 * 内訳の表だけでは四麻との違いが読み取れない 2 か所を文にする。web とアプリの
 * 答え合わせが同じ文を出すための共有部分で、囲みの見た目は各アプリが持つ。
 *
 * - **ツモの合計**: 回答欄は四麻と同じ「子から / 親から」のままにし、合計は
 *   答えさせない。代わりに、受け取る合計と四麻より少ない額を必ず見せる。
 *   ツモ損を知らない人は、1 人ぶんの数字が点数表と同じなので、四麻と同じだけ
 *   受け取れると思い込む。ロンでは出さない（四麻と同じ）
 * - **抜いた北がドラ**: 表示牌が西のとき、抜いた北は「抜きドラ」の行と「ドラ」
 *   （裏の表示牌なら「裏ドラ」）の行の両方に数えられる。手牌に北が無いのに
 *   ドラが付くので、理由を添える
 *
 * 点数は桁区切りなしの文字列で渡す（答え合わせの他の点数の表記
 * `formatScoreAnswer` と揃える。数のまま渡すと ICU が言語の桁区切りを付ける）。
 *
 * @param question - 出題
 * @param t - `agariScore` 名前空間の翻訳関数（`result.sanma.*` を引く）
 * @returns 添える文があればその組。四麻の問題・添える文が無い問題は undefined
 */
export function buildSanmaResultNotes(
  question: NotesQuestion,
  t: (key: string, values: Record<string, string>) => string,
): SanmaResultNotes | undefined {
  const { sanma } = question;
  if (sanma === undefined) return undefined;

  const tsumo = tsumoNotes(question, t);
  const markers = [...question.doraMarkers, ...(question.uraDoraMarkers ?? [])];
  // 内訳に「抜きドラ」の行があるときだけ添える。役満は翻を数えないので行が無く、
  // ドラの補足も要らない
  const hasNukiDoraRow = question.yakuDetails.some(
    (detail) => detail.name === NUKI_DORA_NAME,
  );
  const nukiPeiIsDora =
    hasNukiDoraRow && markers.includes(HaiKind.Sha)
      ? t("result.sanma.nukiPeiIsDora", { count: String(sanma.nukiPeiCount) })
      : undefined;

  if (tsumo === undefined && nukiPeiIsDora === undefined) return undefined;
  return { ...tsumo, nukiPeiIsDora };
}

function tsumoNotes(
  question: NotesQuestion,
  t: (key: string, values: Record<string, string>) => string,
): Pick<SanmaResultNotes, "tsumoTotal" | "tsumoLoss"> | undefined {
  const totals = resolveSanmaTsumoTotals(question);
  if (totals === undefined) return undefined;
  const { payment } = question.answer;
  if (payment.type === "ron") return undefined;

  const total = String(totals.total);
  return {
    tsumoTotal:
      payment.type === "koTsumo"
        ? t("result.sanma.tsumoKo", {
            ko: String(payment.amount[0]),
            oya: String(payment.amount[1]),
            total,
          })
        : t("result.sanma.tsumoOya", { each: String(payment.amount), total }),
    tsumoLoss: t("result.sanma.tsumoLoss", {
      loss: String(totals.yonmaTotal - totals.total),
    }),
  };
}
