import { parseHais, parseKazehai, parseTehai } from "@mahjong-scoring/core";
import type {
  HaiKindId,
  Kazehai,
  RuleConfig,
  SanmaScene,
  Tehai,
} from "@mahjong-scoring/core";

/**
 * 結果に保存された牌まわりの MPSZ 文字列と三麻の局面
 * 出題牌スナップショット
 *
 * sessionStorage を経由する都合上、ブランド型（`Tehai` 等）はそのまま往復
 * できないため、牌はすべて MPSZ 文字列で保存されている。どれも点数系・
 * 符系・役系のどの練習でも同じ名前で保存する共通の最小単位。
 */
export interface QuestionTilesSnapshot {
  /** 手牌（Extended MPSZ。和了牌を含む14枚 + 副露・暗槓） */
  readonly tehai: string;
  /** 和了牌（MPSZ） */
  readonly agariHai: string;
  /** 場風（MPSZ） */
  readonly bakaze: string;
  /** 自風（MPSZ） */
  readonly jikaze: string;
  /**
   * 三麻の局面。三麻の問題だけが持ち、四麻の結果にはキーごと無い。結果の
   * 一覧の手牌にも「三麻」を出し、面子分解を三麻のルールで評価するために持つ
   */
  readonly sanma?: SanmaScene;
}

/** {@link parseQuestionTiles} が復元した牌 */
export interface QuestionTiles {
  readonly tehai: Tehai;
  readonly agariHai: HaiKindId;
  readonly bakaze: Kazehai;
  readonly jikaze: Kazehai;
}

/**
 * 保存された MPSZ 文字列から手牌・和了牌・場風・自風を復元する
 * 出題牌復元
 *
 * どれか 1 つでもパースに失敗したら undefined を返す。呼び出し側は手牌の
 * 再表示だけを諦めればよく、正誤や回答の比較は牌の復元に依存しないため
 * そのまま表示できる。スキーマは文字列であることしか見ないので、壊れた
 * 値への備えとしてここで落とす。
 *
 * 部分的に復元した結果を返さないのは、4 つが揃って初めて「その局面」を
 * 描けるため（和了牌が欠けた手牌は牌姿として意味を成さない）。
 */
export function parseQuestionTiles(
  snapshot: QuestionTilesSnapshot,
): QuestionTiles | undefined {
  const tehai = parseTehai(snapshot.tehai);
  const agariHai = parseHais(snapshot.agariHai)[0];
  const bakaze = parseKazehai(snapshot.bakaze);
  const jikaze = parseKazehai(snapshot.jikaze);
  if (!tehai || agariHai === undefined || !bakaze || !jikaze) return undefined;
  return { tehai, agariHai, bakaze, jikaze };
}

/** {@link restoreTehaiQuestion} が復元した出題（`TehaiDisplay` にそのまま渡せる形） */
export interface RestoredTehaiQuestion {
  readonly tehai: Tehai;
  readonly context: Omit<QuestionTiles, "tehai"> & {
    readonly isTsumo: boolean;
    /** 採点に使ったルール設定（保存していれば）。面子分解の候補の評価に使う */
    readonly ruleConfig?: RuleConfig;
    /** 三麻の局面。三麻の問題だけが持つ */
    readonly sanma?: SanmaScene;
  };
}

/**
 * 保存された結果から出題の手牌と状況（和了牌・場風・自風・ツモ/ロン）を復元する
 * 出題復元
 *
 * 問題別フィードバック一覧で、出題中と同じ体裁の手牌を描き直すために使う。
 * MPSZ のパースに失敗した場合は undefined を返し、手牌の再表示だけを諦める
 * （正誤や回答の比較は手牌の復元に依存しないため表示できる）。状況を足す
 * 練習（リーチ・ドラ等）は、戻り値の `context` に項目を足して使う。
 * 採点に使ったルール設定を保存している結果からはそれも引き継ぐ。
 */
export function restoreTehaiQuestion(
  result: QuestionTilesSnapshot & {
    readonly isTsumo: boolean;
    readonly ruleConfig?: RuleConfig;
  },
): RestoredTehaiQuestion | undefined {
  const tiles = parseQuestionTiles(result);
  if (!tiles) return undefined;
  const { tehai, ...context } = tiles;
  return {
    tehai,
    context: {
      ...context,
      isTsumo: result.isTsumo,
      ruleConfig: result.ruleConfig,
      ...(result.sanma === undefined ? {} : { sanma: result.sanma }),
    },
  };
}

/**
 * MPSZ 文字列のドラ表示牌リストを牌IDに復元する
 * ドラ表示牌復元
 *
 * 表示牌は 1 文字ずつ別の要素で保存されるとは限らないため、要素ごとに
 * `parseHais` を通して平坦化する。
 */
export function parseMarkers(
  markers: readonly string[] | undefined,
): readonly HaiKindId[] | undefined {
  return markers?.flatMap((marker) => parseHais(marker));
}
