import {
  HaiKind,
  type HaiKindId,
  type Kazehai,
  type ManzuDoraCycle,
  type NukiPeiCount,
  type RuleConfig,
  type TsumoPaymentMethod,
} from "@pai-forge/riichi-mahjong";
import { isHaiKindId } from "../core/type-guards";
import {
  doubleWindJantouFu,
  toYakumanRuleConfig,
  type YakumanRuleSettings,
} from "./settings";

/**
 * 対局の形式（四人麻雀 / 三人麻雀）
 * 対局の形式
 *
 * 利用者はアプリ全体で 1 つを選ぶ（ホームの切り替え。features の
 * `sanma/table-mode.ts`）。三麻のあいだは三麻に対応した練習と三麻の本日の問題だけを
 * 並べ、段級位のような四麻だけのものは入口を出さない。どの形式の問題かを決めるのは
 * 選んだモードではなく問題や URL の側で、モードは「これから何を始めるか」にだけ効く。
 *
 * チャレンジの記録はこの値で分ける。四麻と三麻は牌もツモの支払いも違い、同じ
 * 練習でも難易度が別になるため、自己ベスト・ランキングを混ぜない。三麻の
 * ルール（{@link SanmaRuleId}）では分けない — チャレンジの出題からルールで
 * 正解が割れる手を落とすので、どのルールで遊んでも同じ問題になる
 * （features の `challenge/rule-boundary.ts`）。
 */
export type TableFormat = (typeof TABLE_FORMATS)[number];

/** 選べる対局の形式。保存値・URL の検証がこの並びを引く */
export const TABLE_FORMATS = ["yonma", "sanma"] as const;

/** 既定は四麻。既存の利用者の設定・記録・URL を変えない */
export const DEFAULT_TABLE_FORMAT: TableFormat = "yonma";

/**
 * 三麻のルールの名前
 * 三麻ルールID
 *
 * 採点の設定の組に付けた名前で、列挙した中から 1 つ選ぶ（自由な組み合わせに
 * しない）。チャレンジの土俵に載せるときに、名前を付けて並べて比べられる形を
 * 保つため（練習の設定を列挙したバリアントに限るのと同じ理由）。
 */
export type SanmaRuleId = (typeof SANMA_RULE_IDS)[number];

/** 選べる三麻のルール。保存値・URL の検証がこの並びを引く */
export const SANMA_RULE_IDS = ["tenhou", "mahjongSoul"] as const;

/** 三麻を選んだときに最初に選ばれているルール */
export const DEFAULT_SANMA_RULE_ID: SanmaRuleId = "tenhou";

/**
 * 三麻のルールの中身
 * 三麻ルール
 *
 * 「三麻かどうか」のフラグ 1 つにまとめず、独立した項目で持つ。三麻のルールは
 * 卓ごとに組み合わせが違い（折半・抜きドラの無い三麻・萬子をすべて使う三麻）、
 * 項目を足すだけで新しいルールを表せるようにするため。ライブラリの
 * `ruleConfig` も同じ分け方をしている。
 *
 * 三麻ではこの値が `/preferences` のルール設定（連風牌・切り上げ満貫・役満）
 * より優先する。「天鳳」を名乗って連風牌を 2 符で採点する、という食い違いを
 * 作らないため。端末のルール設定は書き換えない（四麻の設定を壊さない）。
 */
export interface SanmaRule {
  /** ツモの支払い方式（ツモ損 / 北家折半） */
  readonly tsumoPayment: Exclude<TsumoPaymentMethod, "yonma">;
  /** 萬子の使い方。`routou` は一萬・九萬だけを使い、表示牌が一萬ならドラは九萬 */
  readonly manzu: ManzuDoraCycle;
  /** 北を抜きドラにするか。偽なら北は抜かない */
  readonly nukiDora: boolean;
  /** 連風牌の雀頭を 4 符とするか */
  readonly renfonpaiAs4Fu: boolean;
  /** 30符4翻・60符3翻を満貫に切り上げるか */
  readonly kiriageMangan: boolean;
  /** ダブル役満と役満の複合の扱い */
  readonly yakuman: YakumanRuleSettings;
}

/**
 * 三麻のルールの一覧（名前 → 中身）
 * 三麻ルール表
 *
 * 各サービスの段位戦のルールに合わせた設定で、サービスが公式に示したものでは
 * ない。ライブラリはルール名を持たない（サイトのルールは変わりうる）ので、
 * 組はここで持つ。
 *
 * - ツモ損・北の抜きドラ・二萬〜八萬を使わない・連風牌の雀頭 4 符・切り上げ満貫
 *   なしは、どちらも同じ
 * - 手に残した北はどちらもオタ風として採点する（自風に北を渡さない。ライブラリは
 *   北を全員の役牌とするルールに対応していない）
 * - 役満の扱いは作者の記憶に基づく値で、裏付けを取れていない: 天鳳は単独の
 *   ダブル役満なし、雀魂は四暗刻単騎・大四喜・国士無双十三面待ち・純正九蓮宝燈が
 *   ダブル役満。複合はどちらも合算。違っていたらこの表の値だけを直す
 */
export const SANMA_RULES: Readonly<Record<SanmaRuleId, SanmaRule>> = {
  tenhou: {
    tsumoPayment: "sanmaTsumoZon",
    manzu: "routou",
    nukiDora: true,
    renfonpaiAs4Fu: true,
    kiriageMangan: false,
    yakuman: {
      suuankouTankiDouble: false,
      daisuushiiDouble: false,
      kokushiJuusanmenDouble: false,
      junseiChuurenDouble: false,
      fukugouYakuman: true,
    },
  },
  mahjongSoul: {
    tsumoPayment: "sanmaTsumoZon",
    manzu: "routou",
    nukiDora: true,
    renfonpaiAs4Fu: true,
    kiriageMangan: false,
    yakuman: {
      suuankouTankiDouble: true,
      daisuushiiDouble: true,
      kokushiJuusanmenDouble: true,
      junseiChuurenDouble: true,
      fukugouYakuman: true,
    },
  },
};

/**
 * 三麻の問題が持つ情報
 * 三麻の局面
 *
 * 問題（`ScoreQuestion.sanma`）はこれを持つときだけ三麻で、無ければ四麻。
 * 四麻の問題にキーごと現れないので、保存済みの問題・結果の形は変わらない。
 * 採点のルール設定そのもの（ツモの支払い方式など）は問題の `ruleConfig` が
 * 持つ。ここに置くのは `ruleConfig` に入らないものだけ。
 */
export interface SanmaScene {
  /** 採点に使った三麻のルールの名前（画面に出す・ルールの説明を引く） */
  readonly rule: SanmaRuleId;
  /**
   * 抜いた北の枚数（抜きドラ）
   *
   * 手牌（14 枚）には含めない。ライブラリの採点・役判定・ドラの数え上げの
   * すべてに同じ値を渡す（渡し漏れると、同じ手の翻と内訳が食い違う）。
   */
  readonly nukiPeiCount: NukiPeiCount;
}

/** 抜ける北の枚数（卓に 4 枚） */
const NUKI_PEI_COUNTS: readonly NukiPeiCount[] = [0, 1, 2, 3, 4];

/**
 * 値が抜いた北の枚数として正しいか
 * 抜きドラ枚数判定
 */
export function isNukiPeiCount(value: unknown): value is NukiPeiCount {
  return NUKI_PEI_COUNTS.some((count) => count === value);
}

/**
 * 文字列が三麻のルールの名前か
 * 三麻ルールID判定
 */
export function isSanmaRuleId(value: unknown): value is SanmaRuleId {
  return SANMA_RULE_IDS.some((id) => id === value);
}

/**
 * 文字列が対局の形式か
 * 対局の形式判定
 */
export function isTableFormat(value: unknown): value is TableFormat {
  return TABLE_FORMATS.some((format) => format === value);
}

/**
 * 保存値から、出題に使う三麻のルールの名前を決める
 * 三麻ルール解決
 *
 * 四麻なら undefined。保存値・URL は検証せずに届くので、知らない形式は四麻、
 * 知らないルール名は既定のルールとして読む（保存値の版と移行を持たない方針。
 * 古い・壊れた値は既定に戻すだけでよい）。
 */
export function resolveSanmaRuleId(
  tableFormat: unknown,
  sanmaRule: unknown,
): SanmaRuleId | undefined {
  if (tableFormat !== "sanma") return undefined;
  return isSanmaRuleId(sanmaRule) ? sanmaRule : DEFAULT_SANMA_RULE_ID;
}

/**
 * 出題に使う三麻のルールの名前から、対局の形式を決める
 * 対局の形式導出
 *
 * 出題と URL はルールの名前まで持ち、記録は形式だけで分ける。その間の変換。
 *
 * @param sanmaRule - 三麻のルールの名前。四麻は undefined
 */
export function tableFormatOf(sanmaRule: SanmaRuleId | undefined): TableFormat {
  return sanmaRule === undefined ? DEFAULT_TABLE_FORMAT : "sanma";
}

/**
 * 三麻のルールからライブラリへ渡すルール設定を組み立てる
 * 三麻ルール設定変換
 *
 * 三麻のルールとライブラリの `RuleConfig` の対応の唯一の定義。生成・採点・
 * 表示のどの経路もこの変換を通すこと。
 */
export function toSanmaRuleConfig(rule: Readonly<SanmaRule>): RuleConfig {
  return {
    doubleWindJantouFu: doubleWindJantouFu(rule.renfonpaiAs4Fu),
    kiriageMangan: rule.kiriageMangan,
    ...toYakumanRuleConfig(rule.yakuman),
    tsumoPayment: rule.tsumoPayment,
    manzuDoraCycle: rule.manzu,
  };
}

/** 二萬〜八萬（`routou` の三麻で使わない牌） */
const MANZU_CHUNCHAN: readonly HaiKindId[] = [
  HaiKind.ManZu2,
  HaiKind.ManZu3,
  HaiKind.ManZu4,
  HaiKind.ManZu5,
  HaiKind.ManZu6,
  HaiKind.ManZu7,
  HaiKind.ManZu8,
].filter(isHaiKindId);

/**
 * そのルールの卓に無い牌種
 * 不使用牌
 *
 * 生成器はこれを「使い切った牌」として牌の管理に登録し、手牌・和了牌・
 * ドラ表示牌のどこにも出さない。ライブラリは人数を知らず、手牌に二萬〜八萬が
 * あっても通常どおり計算するので、矛盾した盤面を作らないのはアプリの責務。
 */
export function sanmaUnusedHais(
  rule: Pick<SanmaRule, "manzu">,
): readonly HaiKindId[] {
  return rule.manzu === "routou" ? MANZU_CHUNCHAN : [];
}

/**
 * 三麻の自風の候補（北家はいない）
 * 三麻の自風
 *
 * ライブラリは自風に北を渡すと北を役牌として計算するため、候補から外して
 * 最初から作らない。
 */
export const SANMA_JIKAZE: readonly Kazehai[] = [
  HaiKind.Ton,
  HaiKind.Nan,
  HaiKind.Sha,
];
