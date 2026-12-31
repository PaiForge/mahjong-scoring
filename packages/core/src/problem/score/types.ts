import type {
  HaiKindId,
  MachiType,
  Tehai14,
  Kazehai,
  RuleConfig,
  ScoreResult,
  YakumanRuleConfig,
} from "@pai-forge/riichi-mahjong";
import type { FuDetail } from "../../score/fu-calculator";
import type { RandomSource } from "../../core/random";
import type { SanmaRuleId, SanmaScene } from "../../rules/sanma";

/**
 * 役の内訳詳細
 * 役内訳
 */
export interface YakuDetail {
  /** 役名（日本語） */
  readonly name: string;
  /** 翻数 */
  readonly han: number;
}

/**
 * 練習問題
 * 点数計算練習問題
 */
export interface ScoreQuestion {
  /** 手牌（14枚） */
  readonly tehai: Tehai14;
  /** 和了牌 */
  readonly agariHai: HaiKindId;
  /** ツモ和了かどうか */
  readonly isTsumo: boolean;
  /** 自風 */
  readonly jikaze: Kazehai;
  /** 場風 */
  readonly bakaze: Kazehai;
  /** ドラ表示牌 */
  readonly doraMarkers: readonly HaiKindId[];
  /**
   * リーチを宣言しているか（盤面にリーチ棒を出す）。
   *
   * 宣言していても役満の手では `yakuDetails` に立直と裏ドラが入らず、点数にも
   * 効かない（役満は通常役と複合しない。`build-question.ts` 参照）
   */
  readonly isRiichi: boolean;
  /** 裏ドラ表示牌（リーチしている手だけが持つ） */
  readonly uraDoraMarkers?: readonly HaiKindId[];
  /**
   * 採点に使ったルール設定（連風牌の雀頭符・切り上げ満貫・役満のルール）
   *
   * 正解と同じ設定で面子分解の候補を評価するために持つ。設定は端末ローカル
   * なので、出題時の値を問題に残さないと表示側が既定ルールに戻り、正解が
   * 50符でも候補が 40符になる
   */
  readonly ruleConfig: RuleConfig;
  /**
   * 三麻の局面（採点に使った三麻のルールの名前と、抜いた北の枚数）
   *
   * 三麻の問題だけが持つ。四麻の問題にはキーごと無い（保存済みの問題・結果の
   * 形を変えない）。持つ問題は、手牌に二萬〜八萬とチーが無く、自風が北でなく、
   * `ruleConfig` が三麻のルールから作られている
   */
  readonly sanma?: SanmaScene;
  /** 正解の点数計算結果 */
  readonly answer: ScoreResult;
  /**
   * 符計算の内訳
   *
   * ライブラリが構造解釈の詳細（`ScoreResult.detail`）を返さなかった手では
   * 持たない
   */
  readonly fuDetails?: readonly FuDetail[];
  /** 役の内訳（ドラ・裏ドラ・抜きドラを含む。役満の手は役満役だけ） */
  readonly yakuDetails: readonly YakuDetail[];
  /**
   * 採点に採用された構造解釈の待ちの形（七対子・国士無双、構造解釈の無い手は持たない）
   *
   * 立直・ドラの後付けで点数を再計算すると `answer.detail` は落ちるので、
   * 分類に使う待ちの形は補正前の結果からここへ写す
   */
  readonly machiType?: MachiType;
}

/**
 * ユーザーの回答
 * ユーザー回答
 */
export interface UserAnswer {
  /** 翻数（翻数と符を問わない出題では undefined） */
  readonly han: number | undefined;
  /** 符（満貫以上・翻数と符を問わない出題では undefined） */
  readonly fu: number | undefined;
  /** 点数（ロンまたは親ツモの場合） */
  readonly score?: number;
  /** 子のツモ時: 子からの点数 */
  readonly scoreFromKo?: number;
  /** 子のツモ時: 親からの点数 */
  readonly scoreFromOya?: number;
  /** 選択された役 */
  readonly yakus: readonly string[];
}

/**
 * 役ひとつの答え合わせの状態
 * 役別判定状態
 *
 * - `correct`: 選択して正解だった役
 * - `incorrect`: 選択したが成立していない役
 * - `missed`: 成立していたが選ばなかった役
 */
export type YakuSelectionState = "correct" | "incorrect" | "missed";

/**
 * 役ひとつの答え合わせ結果
 * 役別判定
 */
export interface YakuSelectionJudgement {
  /** 役名 */
  readonly name: string;
  /** その役の答え合わせの状態 */
  readonly state: YakuSelectionState;
}

/**
 * 判定結果
 * 回答判定結果
 */
export interface JudgementResult {
  /** 正解かどうか */
  readonly isCorrect: boolean;
  /** 翻が正解かどうか */
  readonly isHanCorrect: boolean;
  /** 符が正解かどうか（満貫以上は常にtrue） */
  readonly isFuCorrect: boolean;
  /** 点数が正解かどうか */
  readonly isScoreCorrect: boolean;
  /** 役が正解かどうか */
  readonly isYakuCorrect: boolean;
}

/**
 * 問題生成オプション
 * 練習問題生成オプション
 */
/**
 * 出題する点数帯の一覧（満貫未満 / 満貫以上）。絞り込まない出題の既定値でもある
 * 点数帯一覧
 */
export const SCORE_RANGES = ["nonMangan", "manganPlus"] as const;

/**
 * 出題する点数帯
 * 点数帯
 *
 * 点数計算練習と点数表早引きで共通。URL 上の表記は別（"non" / "plus"）で、
 * 変換は web の `practice/_lib/range-params.ts` が担う。
 */
export type ScoreRange = (typeof SCORE_RANGES)[number];

export interface QuestionGeneratorOptions {
  /** 副露を含めるかどうか */
  readonly includeFuro?: boolean;
  /**
   * 副露している手だけを出題するか（既定 false=門前も出す）
   * 副露縛り
   *
   * `includeFuro` は「副露した手も混ぜるか」で、門前手を除く手段が無い。
   * 鳴いた手だけを扱う出題（教本の副露の章など）はこちらを立てる。
   * 生成器は門前手を作ったら捨てる方式なので、`includeFuro` が false だと
   * どの手も条件を満たさず生成に失敗する。
   */
  readonly requireFuro?: boolean;
  /** 七対子を含めるかどうか */
  readonly includeChiitoi?: boolean;
  /** 出題する点数範囲 */
  readonly allowedRanges?: readonly ScoreRange[];
  /** 親（東家）を含めるかどうか */
  readonly includeParent?: boolean;
  /** 子（散家）を含めるかどうか */
  readonly includeChild?: boolean;
  /** 連風牌の雀頭を4符として扱うか（既定 false=2符） */
  readonly renfonpaiAs4Fu?: boolean;
  /**
   * 場風＝自風の局面を出題しないか（既定 false）
   * 連風牌除外
   *
   * 連風牌の雀頭を2符とするか4符とするかはローカルルールで割れており
   * （`renfonpaiAs4Fu`）、その1点だけで符が、ひいては点数が変わる。答えを
   * 1つに定めたい出題（端末ごとのルール設定に左右されてはならない昇級試験）
   * が立てる。
   *
   * 雀頭が連風牌の手だけを弾く形にはしない。ライブラリは符が最大になる面子
   * 構成を選ぶため、「選ばれた構成の雀頭は連風牌でないが、別の解釈では
   * 連風牌の雀頭が立ち、4符ルールではそちらが選ばれる」手が残りうる。
   * 場風＝自風の局面ごと出題しなければ、どの解釈をとっても連風牌は現れない。
   */
  readonly excludeRenfonpai?: boolean;
  /** 30符4翻・60符3翻を満貫に切り上げるか（切り上げ満貫、既定 false） */
  readonly kiriageMangan?: boolean;
  /**
   * 役満ルール設定（ダブル役満の形・複合役満の合算。既定: すべて無効）
   * 役満ルール
   *
   * ライブラリの `YakumanRuleConfig` をそのまま受ける。アプリの
   * `RuleSettings` からは `toYakumanRuleConfig` で変換して渡すこと
   * （フラグの対応関係をここで再実装しない）。
   */
  readonly yakumanRules?: YakumanRuleConfig;
  /**
   * 役満ルールの採否で正解の点数が割れる手を出題しないか（既定 false）
   * 役満ルール境界除外
   *
   * 四暗刻単騎・大四喜・国士十三面・純正九蓮・複合役満は、ダブル役満系の
   * ルール設定次第で正解が役満（32000等）とダブル役満（64000等）に割れる。
   * `excludeRenfonpai` / `excludeKiriageBoundary` と同じ理由で、答えを1つに
   * 定めたい出題（端末ごとのルール設定に左右されてはならない昇級試験）が
   * 立てる。
   *
   * 形を列挙して弾くのではなく「全ルール有効時に役満2個分以上になる手」を
   * 弾く。全ルール無効時の役満手の支払いは常に役満1つ分なので、これが
   * 「有効・無効で点数が割れる手」と同値であり、将来ルールのフラグが
   * 増えても判定が漏れない。
   */
  readonly excludeYakumanRuleBoundary?: boolean;
  /**
   * 切り上げ満貫で点数が割れる手（30符4翻・60符3翻）を出題しないか（既定 false）
   * 切り上げ満貫境界除外
   *
   * この2つは標準ルールなら満貫未満、切り上げ満貫ルールなら満貫と、採用ルール
   * によって正解の点数が割れる唯一の手。`excludeRenfonpai` が符の割れる局面を
   * 落とすのと同じ理由で、答えを1つに定めたい出題（端末ごとのルール設定に
   * 左右されてはならない昇級試験）が立てる。
   *
   * 点数帯を絞る出題では要らない。満貫未満／満貫以上のどちらかに選択肢を
   * 固定すれば、切り上げた側の点数はそもそも選べないため。境界が露出するのは
   * 選択肢を全点数に開く出題（どんな手でも出す試験）だけ。
   */
  readonly excludeKiriageBoundary?: boolean;
  /**
   * 出題する役（いずれか1つでも成立していれば出題。既定: 絞り込まない）
   * 出題役の絞り込み
   *
   * 値は `yakuDetails.name` と同じ日本語表示名（役選択・判定と同じ語彙）。
   * 複数指定は OR で解釈する。AND にすると同時に成立しない組
   * （平和 + 対々和 等）でプールが即空になるため。
   *
   * 生成器は「ランダムに作って条件に合わなければ捨てる」方式なので、
   * 出現率の低い役を指定するとリトライを使い切って生成に失敗しうる。
   * UI から選ばせる場合は `SCORE_FILTERABLE_YAKU`（filterable-yaku.ts）に絞ること。
   */
  readonly requiredYaku?: readonly string[];
  /**
   * 出題する符（既定: 制約なし）
   * 出題符の絞り込み
   *
   * 出題の符の帯を切る出題（30〜50符の昇級試験など）と、符が固定される役
   * だけを出す出題（七対子・平和の昇級試験など）が渡す。後者は防波堤として
   * 持つ。役の判定（`detectYaku`）と点数計算（`calculateScoreForTehai`）は
   * 同じ解釈（高点法）を採るため、平和が立った手の符が 20/30符 以外になる
   * ことは無い。ライブラリ 0.5 までは両者が解釈を独立に選び、
   * 999m 111p 222p 333p + 単騎 のような手で「役には平和が立つのに点数は
   * 暗刻側の 50符」が出ていた（平和を名指しした出題の約 0.05%）。
   * `allowedFu` は最終的な点数計算の符で弾くので、仮に再発しても落とせる。
   */
  readonly allowedFu?: readonly number[];
  /**
   * 出題する最小翻数（既定: 制約なし）
   * 最小翻数
   *
   * `allowedRanges: ["manganPlus"]` だけでは符由来の満貫（4翻40符等、
   * プールの約 37%）が混ざり、符を計算しないと点数が確定しない問題が出る。
   * `MANGAN_MIN_HAN` を渡すと翻数だけで点数が確定する手に限定でき、
   * 符の知識を前提にしない出題（昇級試験等）が組める。
   */
  readonly minHan?: number;
  /**
   * 三麻で出題するときの、三麻のルールの名前（既定: 四麻）
   * 三麻ルール指定
   *
   * 渡すと三麻の盤面（二萬〜八萬なし・チーなし・自風は東南西・北の抜きドラ）を
   * 作り、採点のルールはこの名前のルールがすべて決める。`renfonpaiAs4Fu`・
   * `kiriageMangan`・`yakumanRules` は読まない（「天鳳」を名乗って連風牌を
   * 2 符で採点する、という食い違いを作らない）。
   */
  readonly sanma?: SanmaRuleId;
  /** 乱数供給源。既定: Math.random */
  readonly rng?: RandomSource;
}
