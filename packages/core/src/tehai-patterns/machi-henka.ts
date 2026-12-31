import { getUkeire } from "@pai-forge/riichi-mahjong";
import { scoreYakuIdOfName } from "../core/yaku-names";
import {
  rebuildAgariQuestion,
  rebuildTenpaiQuestion,
} from "../problem/archive/rebuild";
import { toTenpaiProblemPayload } from "../problem/archive/to-payload";
import type { ScoreQuestion } from "../problem/score/types";
import { finalizeTehai13 } from "../problem/shared/hand-skeleton";
import { hasKaraWait } from "../problem/tenpai-score/generator";
import type { TenpaiScoreQuestion } from "../problem/tenpai-score/types";
import type { AgariTehaiPatternQuestion } from "./types";

/**
 * 別の待ちで和了ったときに変わるもの
 * 待ち変化の種類
 *
 * - `yaku`: 役が変わる（翻・符も一緒に変わることが多い）
 * - `han`: 役は同じで翻数が変わる（ドラ・裏ドラの枚数）
 * - `fu`: 役も翻数も同じで符が変わる
 * - `cannotRon`: 和了れる別の待ちは何も変わらないか 1 つも無く、役が付かずロンできない
 *   待ちだけがある（片和了り）
 */
export type MachiHenkaKind = "yaku" | "han" | "fu" | "cannotRon";

/**
 * 同じ聴牌形を別の待ちで和了ったときの違い
 * 待ち変化
 */
export interface MachiHenka {
  /** いちばん大きな違い（役 > 翻 > 符 > ロンできない） */
  readonly kind: MachiHenkaKind;
  /**
   * 元の和了から役・翻・符のどれかが変わる和了。和了方法（ツモ・ロン）は元と同じで、
   * 牌種 ID の昇順。`cannotRon` では空
   */
  readonly changed: readonly ScoreQuestion[];
  /** 待ちをまとめて解く問題。聴牌形の点数計算として成り立たない手では持たない */
  readonly tenpai?: TenpaiScoreQuestion;
}

/** ドラ・裏ドラを除いた役の並び（比較用） */
function yakuSignature(question: Readonly<ScoreQuestion>): string {
  return question.yakuDetails
    .flatMap(({ name }) => scoreYakuIdOfName(name) ?? [])
    .sort()
    .join();
}

/** 2 つの和了の違い。役・翻・符がすべて同じなら undefined */
function henkaKindOf(
  original: Readonly<ScoreQuestion>,
  other: Readonly<ScoreQuestion>,
): Exclude<MachiHenkaKind, "cannotRon"> | undefined {
  if (yakuSignature(original) !== yakuSignature(other)) return "yaku";
  if (original.answer.han !== other.answer.han) return "han";
  if (original.answer.fu !== other.answer.fu) return "fu";
  return undefined;
}

/**
 * 和了 1 つについて、同じ聴牌形の別の待ちで和了ると何が変わるかを求める
 * 待ち変化の導出
 *
 * 和了牌を抜いた 13 枚の待ちを列挙し、元と同じ和了方法・局面・ルールで 1 つずつ
 * 採点して比べる。何も変わらない待ちは解き直しても新しく分かることが無いので外し、
 * 変わる待ちが 1 つも無い手では undefined を返す。点数は見ない — 満貫で頭打ちに
 * なる手や丸めで同額になる手も、役や翻を数え直す練習にはなる。
 *
 * 待ちは 1 つずつ採点する。聴牌形の点数計算（`rebuildTenpaiQuestion`）は、純カラの
 * 待ち・ツモでも役の付かない待ち・リーチと役なしのロン待ちの重なりが 1 つでもあると
 * 手全体を組み立てないため、その結果だけに頼ると、解ける別の待ちまで失われる。
 *
 * ロンできない待ちを違いに数えるのは聴牌形の問題を組み立てられるときだけ。その待ちは
 * 和了形の問題にできず、待ちをまとめて解く問題でしか練習できない。リーチしている手の
 * 「役なし」は実際には立直だけでロンできる（アプリが立直のみの和了を採点しないだけ）
 * ので、ロンできないとは言えない。そうした手は聴牌形としても組み立てられない。
 *
 * 局面が欠けている問題（表示牌を持たない保存結果など）は、架空のドラを補わずに
 * undefined を返す。
 *
 * 三麻の問題も undefined を返す。別の待ちの採点と、その待ちを解く問題の保存形は
 * 四麻のもので、抜きドラと三麻のルールを運べない。比べた結果も行き先の問題も
 * 別のルールのものになる。
 */
export function resolveMachiHenka(
  question: Readonly<AgariTehaiPatternQuestion>,
): MachiHenka | undefined {
  const { tehai, agariHai, isTsumo, doraMarkers, uraDoraMarkers } = question;
  if (question.sanma !== undefined) return undefined;
  const isRiichi = question.isRiichi ?? false;
  if (!doraMarkers || (isRiichi && !uraDoraMarkers)) return undefined;
  const index = tehai.closed.indexOf(agariHai);
  if (index < 0) return undefined;
  const tehai13 = finalizeTehai13(
    tehai.closed.filter((_, i) => i !== index),
    tehai.exposed,
  );
  if (!tehai13) return undefined;

  const scene = {
    jikaze: question.jikaze,
    bakaze: question.bakaze,
    doraMarkers,
    isRiichi,
    uraDoraMarkers,
  };
  const ruleConfig = question.ruleConfig ?? {};
  const waits = getUkeire(tehai13);
  // 1 面待ちは比べる待ちが無い
  if (!waits.some((hai) => hai !== agariHai)) return undefined;

  const tenpaiPayload = toTenpaiProblemPayload({
    ...scene,
    tehai: tehai13,
    waits: [],
  });
  const agariOf = (hai: (typeof waits)[number]) =>
    rebuildAgariQuestion(
      {
        ...tenpaiPayload,
        hand: {
          ...tenpaiPayload.hand,
          closed: [...tenpaiPayload.hand.closed, hai],
        },
        agariHai: hai,
        isTsumo,
      },
      ruleConfig,
    );
  const original = agariOf(agariHai);
  if (original.isErr()) return undefined;

  const visibleMarkers = [
    ...doraMarkers,
    ...(isRiichi ? (uraDoraMarkers ?? []) : []),
  ];
  const changes = waits.flatMap((hai) => {
    if (hai === agariHai || hasKaraWait(tehai13, [hai], visibleMarkers)) {
      return [];
    }
    const other = agariOf(hai);
    if (other.isErr()) return [];
    const kind = henkaKindOf(original.value, other.value);
    return kind ? [{ kind, question: other.value }] : [];
  });
  const kind = (["yaku", "han", "fu"] as const).find((candidate) =>
    changes.some((change) => change.kind === candidate),
  );
  // ツモで何も変わらなければ、待ちごとの採点（重い）をするまでもなく比べるものが無い
  if (!kind && isTsumo) return undefined;
  const built = rebuildTenpaiQuestion(tenpaiPayload, ruleConfig);
  const tenpai = built.isOk() ? built.value : undefined;
  if (kind) {
    return { kind, changed: changes.map((change) => change.question), tenpai };
  }
  const hasCannotRon = tenpai?.waits.some((wait) => wait.ron === undefined);
  return hasCannotRon ? { kind: "cannotRon", changed: [], tenpai } : undefined;
}
