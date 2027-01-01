/**
 * 手で入力した問題の下書きから、保存の要求を組む
 * 問題下書き
 *
 * 生成器を通らずに人が入力した盤面（管理画面の問題の作成）を、保存形式の要求にする。
 * 牌は Extended MPSZ の文字列で受け、風・ツモ / ロン・リーチなどは値のまま受ける。
 * 組んだ要求は保存の入口と同じ検証（`parsePracticeProblemArchiveRequest`）に通すので、
 * ここを通った盤面は、練習で出題して保存した盤面と同じ条件を満たす。
 *
 * @design 手牌は和了牌を除いた 13 枚相当で受け、和了牌は別の欄にする
 * 「1234566667789m ツモ 5m」のように、牌姿と和了牌を分けて書くのが普通の書き方。
 * 聴牌形（13 枚相当）とも同じ欄で済む。保存形式の純手牌は和了牌を含むので、ここで足す。
 *
 * @design 赤 5（`0m` など）は読み替えずに拒む
 * 保存形式は牌を牌種 ID で持ち、赤 5 を区別できない。5 として黙って読むと、入力した
 * 人は赤ドラが数えられたと思い込む。
 *
 * @design 空白は読み飛ばす
 * Extended MPSZ は空白を認めないが、貼り付けた牌姿には面子の間に空白が入りやすい。
 * 牌の意味を変えないので、読む前に取り除く。
 *
 * 保存形式が持たない状況（一発・嶺上開花・海底・ダブルリーチ・本場・供託）は
 * 下書きにも欄が無い。
 */
import { err, ok, type Result } from "neverthrow";
import {
  parseMpsz,
  tehaiToHaiKindId,
  type HaiKindId,
} from "@pai-forge/riichi-mahjong";
import type { TableFormat } from "../../rules/sanma";
import { parseTehai } from "../score/mpsz-serializer";
import { toArchivedMeld } from "./melds";
import { agariArchiveRequest } from "./request";
import {
  ARCHIVE_SCHEMA_VERSION,
  type ArchiveKind,
  type ArchiveValidationError,
  type ArchivedHand,
  type ArchivedRiichi,
  type PracticeProblemArchiveRequest,
  type TenpaiProblemPayload,
} from "./types";
import { parsePracticeProblemArchiveRequest } from "./validate";

/**
 * 手で入力した問題の下書き
 * 問題下書き
 *
 * 牌の欄は Extended MPSZ の文字列。風は牌種 ID（東 27・南 28・西 29・北 30）。
 */
export interface ProblemDraft {
  readonly kind: ArchiveKind;
  readonly tableFormat: TableFormat;
  /** 和了牌を除いた 13 枚相当の手牌（副露・槓は面子ブロックで書く。槓は 3 枚と数える） */
  readonly hand: string;
  /** 和了牌（牌 1 枚）。聴牌形では読まない */
  readonly agariHai: string;
  /** ツモ和了か。聴牌形では読まない */
  readonly isTsumo: boolean;
  readonly jikaze: number;
  readonly bakaze: number;
  /** 表ドラ表示牌（書いた順。1 + 槓子の数） */
  readonly doraMarkers: string;
  readonly isRiichi: boolean;
  /** 裏ドラ表示牌（書いた順）。リーチしていなければ読まない */
  readonly uraDoraMarkers: string;
  /** 抜いた北の枚数。四麻では読まない */
  readonly nukiPeiCount: number;
}

/** 下書きの文字列を読めない理由（どの欄かを区別する） */
export const PROBLEM_DRAFT_INPUT_ERRORS = [
  "unreadableHand",
  "unreadableAgariHai",
  "unreadableDoraMarkers",
  "unreadableUraDoraMarkers",
  "akaHai",
  "sanmaTenpai",
] as const;

/**
 * 下書きの入力を読めない理由
 * 問題下書き入力エラー
 *
 * - `unreadableHand`: 手牌が Extended MPSZ として読めない（空も含む）
 * - `unreadableAgariHai`: 和了牌が牌 1 枚として読めない
 * - `unreadableDoraMarkers` / `unreadableUraDoraMarkers`: 表示牌が牌の列として読めない
 * - `akaHai`: どこかの欄に赤 5（`0`）がある
 * - `sanmaTenpai`: 三麻の聴牌形（聴牌形の点数計算は三麻に対応していない）
 */
export type ProblemDraftInputError =
  (typeof PROBLEM_DRAFT_INPUT_ERRORS)[number];

/**
 * 下書きから保存の要求を組めない理由
 * 問題下書きエラー
 *
 * 文字列を読めない理由と、保存の検証が盤面を受け付けない理由。
 */
export type ProblemDraftError = ProblemDraftInputError | ArchiveValidationError;

/** 空白を取り除く（理由はモジュールの説明） */
function compact(value: string): string {
  return value.replace(/\s+/g, "");
}

/**
 * 牌の列を書いた順のまま読む（面子ブロックを含む文字列・読めない文字列は undefined）
 *
 * 表示牌は盤面の順に意味があるので理牌しない。
 */
function parseHaiList(value: string): HaiKindId[] | undefined {
  const parsed = parseMpsz(value);
  return parsed.isOk() ? [...tehaiToHaiKindId(parsed.value).closed] : undefined;
}

/** 下書きの欄から、和了形・聴牌形に共通する盤面を組む */
function composeScene(
  draft: ProblemDraft,
): Result<TenpaiProblemPayload, ProblemDraftInputError> {
  const texts = {
    hand: compact(draft.hand),
    doraMarkers: compact(draft.doraMarkers),
    uraDoraMarkers: draft.isRiichi ? compact(draft.uraDoraMarkers) : "",
    agariHai: draft.kind === "agari-score" ? compact(draft.agariHai) : "",
  };
  if (Object.values(texts).some((text) => text.includes("0"))) {
    return err("akaHai");
  }

  const tehai = parseTehai(texts.hand);
  if (!tehai) return err("unreadableHand");
  const hand: ArchivedHand = {
    closed: [...tehai.closed],
    exposed: tehai.exposed.map(toArchivedMeld),
  };

  const doraMarkers = parseHaiList(texts.doraMarkers);
  if (!doraMarkers) return err("unreadableDoraMarkers");

  let riichi: ArchivedRiichi = null;
  if (draft.isRiichi) {
    const uraDoraMarkers = parseHaiList(texts.uraDoraMarkers);
    if (!uraDoraMarkers) return err("unreadableUraDoraMarkers");
    riichi = { uraDoraMarkers };
  }

  return ok({
    hand,
    jikaze: draft.jikaze,
    bakaze: draft.bakaze,
    doraMarkers,
    riichi,
  });
}

/** 和了牌の欄を牌 1 枚として読む */
function parseAgariHai(value: string): HaiKindId | undefined {
  const hais = parseHaiList(compact(value));
  return hais?.length === 1 ? hais[0] : undefined;
}

/** 下書きから、検証前の保存の要求を組む */
function composeRequest(
  draft: ProblemDraft,
): Result<PracticeProblemArchiveRequest, ProblemDraftInputError> {
  if (draft.kind === "tenpai-score") {
    if (draft.tableFormat === "sanma") return err("sanmaTenpai");
    return composeScene(draft).map((payload) => ({
      kind: "tenpai-score",
      schemaVersion: ARCHIVE_SCHEMA_VERSION,
      payload,
    }));
  }
  return composeScene(draft).andThen((scene) => {
    const agariHai = parseAgariHai(draft.agariHai);
    if (agariHai === undefined) return err("unreadableAgariHai");
    return ok(
      agariArchiveRequest({
        ...scene,
        // 保存形式の純手牌は和了牌を含む。並びは検証が理牌し直す
        hand: { ...scene.hand, closed: [...scene.hand.closed, agariHai] },
        agariHai,
        isTsumo: draft.isTsumo,
        ...(draft.tableFormat === "sanma"
          ? { sanma: { nukiPeiCount: draft.nukiPeiCount } }
          : {}),
      }),
    );
  });
}

/**
 * 手で入力した問題の下書きを、検証済みの保存の要求にする
 * 問題下書き変換
 *
 * 文字列を読み、保存の入口と同じ検証に通す。返した要求はそのまま保存でき、
 * 標準ルール（三麻は既定の三麻のルール）で必ず問題に組み立てられる。
 *
 * @param draft - 入力された下書き
 * @returns 検証済みの要求（純手牌は理牌済み）。読めない欄・受け付けない盤面は理由
 */
export function parseProblemDraft(
  draft: ProblemDraft,
): Result<PracticeProblemArchiveRequest, ProblemDraftError> {
  return composeRequest(draft).andThen(
    (request): Result<PracticeProblemArchiveRequest, ProblemDraftError> =>
      parsePracticeProblemArchiveRequest(request),
  );
}
