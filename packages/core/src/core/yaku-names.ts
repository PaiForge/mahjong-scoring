import { YAKUMAN_HAN } from "../score/tiers";

/**
 * ライブラリの役名（英語キー）から日本語名へのマッピング
 * 役名変換マップ（点数練習用）
 */
const persistedYakuNames = {
  // 1翻
  Tanyao: "断么九",
  Pinfu: "平和",
  Iipeikou: "一盃口",
  MenzenTsumo: "門前清自摸和",
  Riichi: "立直",
  Ippatsu: "一発",
  Haitei: "海底摸月",
  Houtei: "河底撈魚",
  Rinshan: "嶺上開花",
  Chankan: "槍槓",
  Yakuhai: "役牌",
  // 場風・自風はライブラリが局面から判定して返す（0.8.0〜）。点数練習の
  // 内訳ではどの風かを出さず「場風牌 / 自風牌」と表示する。回答の選択肢は
  // 風ごと（役牌 東 等）なので、役選択練習の正解も点数練習の役の判定も
  // getKazeYakuhaiDisplayName で風の名前に引き直して比べる
  Bakaze: "場風牌",
  Jikaze: "自風牌",
  Ton: "役牌 東",
  Nan: "役牌 南",
  Sha: "役牌 西",
  Pei: "役牌 北",
  Haku: "役牌 白",
  Hatsu: "役牌 發",
  Chun: "役牌 中",
  // 2翻
  SanshokuDoujun: "三色同順",
  Ikkitsuukan: "一気通貫",
  Honchan: "混全帯么九",
  Chiitoitsu: "七対子",
  Toitoi: "対々和",
  Sanankou: "三暗刻",
  Sankantsu: "三槓子",
  SanshokuDoukou: "三色同刻",
  Honroutou: "混老頭",
  Shousangen: "小三元",
  DoubleRiichi: "ダブル立直",
  // 3翻
  Honitsu: "混一色",
  Junchan: "純全帯么九",
  Ryanpeikou: "二盃口",
  // 6翻
  Chinitsu: "清一色",
  // 役満
  KokushiMusou: "国士無双",
  Suuankou: "四暗刻",
  Daisangen: "大三元",
  Shousuushii: "小四喜",
  Daisuushii: "大四喜",
  Tsuuiisou: "字一色",
  Chinroutou: "清老頭",
  Ryuuiisou: "緑一色",
  ChuurenPoutou: "九蓮宝燈",
  Suukantsu: "四槓子",
  Tenhou: "天和",
  Chiihou: "地和",
};

/** ライブラリの役名から日本語名への対応。永続化済みのキーは追加だけを許す。 */
export const SCORE_YAKU_NAME_MAP: Readonly<Record<string, string>> =
  persistedYakuNames;

/** 永続化する役ID。キーは追加のみ。ライブラリの改名はこの対応表で吸収する。 */
export type ScoreYakuId = keyof typeof persistedYakuNames;

/** 内訳に出せる役IDか。ドラ・裏ドラは役ではないため含まない。 */
export function isScoreYakuId(value: unknown): value is ScoreYakuId {
  return typeof value === "string" && Object.hasOwn(SCORE_YAKU_NAME_MAP, value);
}

/** 内訳の日本語名から永続化用の役IDへ変換する。未知の名前は補完しない。 */
export function scoreYakuIdOfName(name: string): ScoreYakuId | undefined {
  return Object.keys(SCORE_YAKU_NAME_MAP)
    .filter(isScoreYakuId)
    .find((id) => SCORE_YAKU_NAME_MAP[id] === name);
}

/** 回答の選択肢にある役IDか。場風・自風など内訳専用のIDは受けない。 */
export function isAnswerYakuId(value: unknown): value is ScoreYakuId {
  return (
    isScoreYakuId(value) && YAKU_OPTIONS.includes(SCORE_YAKU_NAME_MAP[value])
  );
}

/**
 * 役の判定結果に役満が含まれるか
 * 役満判定
 *
 * 役満は通常役と複合しない。ライブラリの `detectYaku` も役満の手では通常役を
 * 返さないが、立直はライブラリが判定せずアプリが後付けする役なので、その
 * 規則をここで引き継ぐ（役満の手には立直と裏ドラを乗せない）。
 * 数え役満（通常役の合計が 13 翻以上）は役満役ではないので真にならない。
 *
 * @param yakuResult - `detectYaku` の結果（役名と翻数の組）
 */
export function hasYakumanYaku(
  yakuResult: readonly (readonly [string, number])[],
): boolean {
  return yakuResult.some(([, han]) => han >= YAKUMAN_HAN);
}

/**
 * 英語の役名キーから日本語名を取得する
 * 役名日本語変換
 */
export function getYakuNameJa(name: string): string {
  return isScoreYakuId(name) ? SCORE_YAKU_NAME_MAP[name] : name;
}

/**
 * 状況役・偶然役の英語キー
 * 状況役キーリスト
 *
 * 手牌の形ではなく和了の状況で決まる役。「回答として選ばせない」
 * 「判定から除外する」という扱いはこの集合が唯一の定義で、
 * 日本語版が必要な箇所は {@link getYakuNameJa} 経由で導出する。
 */
export const SITUATIONAL_YAKU_KEYS: readonly string[] = [
  "Ippatsu",
  "Haitei",
  "Houtei",
  "Rinshan",
  "Chankan",
  "DoubleRiichi",
  "Tenhou",
  "Chiihou",
];

/**
 * 表ドラの内訳名
 * ドラの名前
 *
 * ライブラリの役の内訳（`yakuDetails.name`）に載る、役ではない加点の名前。
 * 出題の組み立て（表ドラを足す）・正解の事実（ドラの翻数を数える）・結果の並べ替えが
 * 同じ文字列で突き合わせるため、リテラルを書かずこの定数を読む。
 */
export const DORA_NAME = "ドラ";

/**
 * 裏ドラの内訳名
 * 裏ドラの名前
 *
 * ライブラリの役の内訳（`yakuDetails.name`）に載る、役ではない加点の名前。
 * 立直の手に裏ドラを足す（`utils/reconciler.ts`）側と、それを数える・並べる側が
 * 同じ文字列で突き合わせるため、リテラルを書かずこの定数を読む。
 */
export const URA_DORA_NAME = "裏ドラ";

/**
 * 抜きドラ（三麻で抜いた北）の内訳名
 * 抜きドラの名前
 *
 * 抜いた北 1 枚につき 1 翻。ライブラリは翻数に足すが役の一覧には出さないので、
 * 内訳の行はアプリが足す（`build-question.ts`）。表示牌が西のときに抜いた北へ
 * 重なるドラは、この行ではなく表ドラ・裏ドラの行に入る。
 */
export const NUKI_DORA_NAME = "抜きドラ";

/**
 * 役ではないが役名として内訳に載る名前の集合（判定から外す用。並び順に意味は無い）
 * ドラの名前の集合
 *
 * 結果の内訳を並べる側（features の `results/order-yaku-details.ts`）も同じ名前を
 * 持つが、あちらは表示の順を決めるので、この集合を流用せず定数から組む。
 */
const DORA_NAMES: readonly string[] = [
  DORA_NAME,
  URA_DORA_NAME,
  NUKI_DORA_NAME,
];

/**
 * 判定時に無視する役（ドラ・偶然役など）
 * 判定除外役リスト
 *
 * ライブラリは日本語名で役を返すため、状況役キーを日本語へ変換して持つ。
 */
export const IGNORE_YAKU_FOR_JUDGEMENT: readonly string[] = [
  ...DORA_NAMES,
  ...SITUATIONAL_YAKU_KEYS.map(getYakuNameJa),
];

/**
 * ドロップダウンリスト用の役選択肢（門前翻数ごとのグループ、翻数の低い順 = 表示順序）
 * 役選択肢グループ
 *
 * 「どの役が何翻か」は YAKU_HAN_ENTRIES と同じ知識なので、両者が食い違って
 * いないことを yaku-han/constants.test.ts が検証する。表示側は選択肢の並びを
 * ここから引き、インデックス範囲を自前で持たないこと。
 */
export const YAKU_OPTION_GROUPS: readonly {
  /** グループの門前翻数（役満は YAKUMAN_HAN） */
  readonly han: number;
  readonly names: readonly string[];
}[] = [
  {
    han: 1,
    names: [
      "立直",
      "門前清自摸和",
      "断么九",
      "平和",
      "一盃口",
      "役牌 東",
      "役牌 南",
      "役牌 西",
      "役牌 北",
      "役牌 白",
      "役牌 發",
      "役牌 中",
    ],
  },
  {
    han: 2,
    names: [
      "三色同順",
      "一気通貫",
      "混全帯么九",
      "七対子",
      "対々和",
      "三暗刻",
      "三色同刻",
      "三槓子",
      "小三元",
      "混老頭",
    ],
  },
  { han: 3, names: ["混一色", "純全帯么九", "二盃口"] },
  { han: 6, names: ["清一色"] },
  {
    han: YAKUMAN_HAN,
    names: [
      "国士無双",
      "四暗刻",
      "大三元",
      "字一色",
      "小四喜",
      "大四喜",
      "清老頭",
      "緑一色",
      "九蓮宝燈",
      "四槓子",
    ],
  },
];

/**
 * ドロップダウンリスト用の役選択肢（翻数の低い順 = 表示順序）
 * 役選択肢リスト
 */
export const YAKU_OPTIONS: readonly string[] = YAKU_OPTION_GROUPS.flatMap(
  (group) => group.names,
);
