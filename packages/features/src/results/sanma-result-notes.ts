import {
  HaiKind,
  haiIdToMpsz,
  resolveSanmaTsumoTotals,
  type SanmaScene,
  type SanmaTsumoTotals,
  type ScoreQuestion,
  type ScoreTableAnswer,
  type YakuDetail,
} from "@mahjong-scoring/core";
import { NUKI_DORA_NAME } from "@mahjong-scoring/core/core/yaku-names";

import { paymentToScoreTableAnswer } from "./payment-adapter";
import type {
  ScoreQuestionResult,
  ScoreQuestionSnapshot,
} from "./score-question-result";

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

/** `agariScore` 名前空間の翻訳関数（`result.sanma.*` を引く） */
type NotesTranslator = (key: string, values: Record<string, string>) => string;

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
  t: NotesTranslator,
): SanmaResultNotes | undefined {
  if (question.sanma === undefined) return undefined;
  const markers = [...question.doraMarkers, ...(question.uraDoraMarkers ?? [])];
  return notesOrUndefined({
    ...tsumoNotes(
      paymentToScoreTableAnswer(question.answer.payment),
      resolveSanmaTsumoTotals(question),
      t,
    ),
    nukiPeiIsDora: nukiPeiIsDoraNote(
      question.sanma,
      question.yakuDetails,
      markers.includes(HaiKind.Sha),
      t,
    ),
  });
}

/**
 * 保存した結果（問題別一覧）から、三麻の補足の文を組む
 * 三麻の結果の補足組み立て
 *
 * 文と出す条件は {@link buildSanmaResultNotes} と同じ。結果は採点の結果全体を
 * 持たないので、ツモの合計は出題のときに保存した値から引く。
 */
export function buildSanmaResultNotesOfResult(
  result: Pick<ScoreQuestionResult, "correctAnswer" | "question">,
  t: NotesTranslator,
): SanmaResultNotes | undefined {
  const { correctAnswer, question: snapshot } = result;
  if (snapshot === undefined) return undefined;
  return notesOrUndefined({
    ...tsumoNotes(correctAnswer, snapshot.sanmaTsumoTotals, t),
    ...buildSanmaHanNotes(snapshot, t),
  });
}

/**
 * 翻数だけを答える練習の、保存した出題に添える三麻の補足
 * 三麻の翻数の補足組み立て
 *
 * 支払いを答えない練習（翻数即答）ではツモの合計を出さず、翻数の数え方に
 * 関わる「抜いた北がドラ」だけを出す。
 */
export function buildSanmaHanNotes(
  snapshot: Pick<
    ScoreQuestionSnapshot,
    "sanma" | "yakuDetails" | "doraMarkers" | "uraDoraMarkers"
  >,
  t: NotesTranslator,
): SanmaResultNotes | undefined {
  if (snapshot.sanma === undefined) return undefined;
  const markers = [...snapshot.doraMarkers, ...(snapshot.uraDoraMarkers ?? [])];
  return notesOrUndefined({
    nukiPeiIsDora: nukiPeiIsDoraNote(
      snapshot.sanma,
      snapshot.yakuDetails,
      markers.includes(haiIdToMpsz(HaiKind.Sha)),
      t,
    ),
  });
}

/** 添える文が 1 つも無ければ undefined（空の囲みを出さない） */
function notesOrUndefined(
  notes: SanmaResultNotes,
): SanmaResultNotes | undefined {
  return Object.values(notes).some((note) => note !== undefined)
    ? notes
    : undefined;
}

/**
 * 「抜いた北がドラ」の文
 *
 * 内訳に「抜きドラ」の行があるときだけ添える。役満は翻を数えないので行が無く、
 * ドラの補足も要らない。
 */
function nukiPeiIsDoraNote(
  sanma: SanmaScene,
  yakuDetails: readonly YakuDetail[],
  hasShaMarker: boolean,
  t: NotesTranslator,
): string | undefined {
  const hasNukiDoraRow = yakuDetails.some(
    (detail) => detail.name === NUKI_DORA_NAME,
  );
  return hasNukiDoraRow && hasShaMarker
    ? t("result.sanma.nukiPeiIsDora", { count: String(sanma.nukiPeiCount) })
    : undefined;
}

function tsumoNotes(
  answer: ScoreTableAnswer,
  totals: SanmaTsumoTotals | undefined,
  t: NotesTranslator,
): Pick<SanmaResultNotes, "tsumoTotal" | "tsumoLoss"> | undefined {
  if (totals === undefined || answer.type === "ron") return undefined;
  const total = String(totals.total);
  return {
    tsumoTotal:
      answer.type === "koTsumo"
        ? t("result.sanma.tsumoKo", {
            ko: String(answer.fromKo),
            oya: String(answer.fromOya),
            total,
          })
        : t("result.sanma.tsumoOya", { each: String(answer.all), total }),
    tsumoLoss: t("result.sanma.tsumoLoss", {
      loss: String(totals.yonmaTotal - totals.total),
    }),
  };
}
