import type { CurriculumChapterSlug } from "../curriculum/registry";
import type { PracticeMenuType } from "../practice-menu-types";

/**
 * 段級位レジストリ — ランク定義の単一の真実のソース
 * 段級位レジストリ
 *
 * @description
 * 段級位（5級〜）の定義と昇級要件をコードで管理する。ランクの追加・
 * 要件の変更はこの配列の編集だけで完結し、DB マイグレーションを必要と
 * しない（DB が持つのは `user_ranks` = 付与記録のみ）。
 *
 * @design ランク定義を DB シードでなくコードに置く理由
 *
 * このリポジトリはマスタデータを一貫してコードのレジストリで管理する
 * （`PRACTICE_MENU_REGISTRY` / `CURRICULUM_REGISTRY` / `PRACTICE_CATALOG`）。
 * 要件の `menuType` を {@link PracticeMenuType} で型付けすることで、
 * 存在しない練習を参照する要件はコンパイル時に弾かれる。DB シード方式だと
 * 「未知の要件はパース時に黙って捨てられ、昇級判定が素通りする」という
 * 実行時の落とし穴が生まれる。
 *
 * @design 合格判定が「その走行の score >= minScore」だけで成立する理由
 *
 * 試験の走行は記録しない（`challenge_results` に残さない）。合否はその
 * 場の 1 走行で決め、合格なら `user_ranks` に付与するだけなので、
 * 「過去のベスト」という概念がそもそも無い。ミス許容などのチャレンジの
 * ルールは練習レジストリ側（`PRACTICE_MENU_REGISTRY` の `mistakeLimit`）で
 * 強制する。昇級試験はミス1回で強制終了するため、走行はミス0〜1でしか
 * 終われず、「score >= 合格点」⟺「制限時間内に合格点まで正解した」が
 * 常に成立する。
 *
 * 走行は合格点に届いた時点で終わる（クライアントの `useTimedSession` の
 * `goalCount` と、サーバーの `finishedChallengeTime`）。届いた時点で合否は
 * 決まり、その先を解いても結果は変わらないため。以前は時間切れかミスまで
 * 続けさせていたが、合格が確定した後のミスで「落ちたのでは」と受験者を
 * 迷わせるだけだった（判定上はその場合も合格だった）。
 */

/**
 * 昇級試験の合格要件
 * 合格要件
 *
 * 1 つの級は 1 つの試験で決まる。要件を複数持たせないのは、走行を
 * 記録しない以上「別々の走行の結果を AND で合わせる」判定が成立しない
 * ため。級を足すときは試験も 1 つ足す。
 */
export interface ExamRequirement {
  /** 試験として受ける練習種別 */
  readonly menuType: PracticeMenuType;
  /** 合格に必要な正解数（制限時間内） */
  readonly minScore: number;
}

/**
 * 段級位の種別（級 / 段）
 * 段級位種別
 *
 * 表示文言の「昇級 / 昇段」を分けるためだけに持つ。級と段で違うのは呼び方と
 * 序列（`level`）だけで、要件の立て方も判定も同じ仕組みに乗る。
 *
 * スラッグの接頭辞（`kyu-` / `dan-`）から導かず明示的に持つのは、文字列の
 * 形に意味を持たせると命名を変えた瞬間に文言が黙って壊れるため。
 */
export type RankTier = "kyu" | "dan";

/**
 * 段級位1件の定義
 * 段級位定義
 */
interface RankDefinitionEntry {
  /** URL・DB（user_ranks.rank_slug）で使う識別子 */
  readonly slug: string;
  /** 級か段か。文言の「昇級 / 昇段」の出し分けに使う */
  readonly tier: RankTier;
  /**
   * 昇順の序列。将来の中間段位の挿入に備えて飛び番（10, 20, ...）にする。
   * 段は級と桁を分ける（級は 50 まで、段は 110 から）。
   */
  readonly level: number;
  /** この試験に合格すると昇級 */
  readonly exam: ExamRequirement;
  /**
   * 受験前に読んでおく教本の章（カリキュラムの表示順で並べる）。
   * 前提章
   *
   * 道場ページが「前提となる教本の章」として表示する。章側の `examSlug`
   * （章末に試験 CTA を出す章）とは向きが違う関係で、互いの逆写像ではない —
   * 試験 CTA は前提知識が揃う最後の章にだけ出すが、前提章はそれより前の
   * 章も含む（5級なら満貫セクションの4章 + 役の章）。
   */
  readonly learnChapterSlugs: readonly CurriculumChapterSlug[];
}

/**
 * 段級位のマスタ配列（level 昇順で並べる）
 *
 * 級は数字が大きいほど下位（5級 → 4級 → … → 初段）。
 */
export const RANK_REGISTRY = [
  {
    // 合格基準: 満貫以上の点数計算ができること
    slug: "kyu-5",
    tier: "kyu",
    level: 10,
    exam: {
      menuType: "mangan_exam",
      // 合格条件: 昇級試験で制限時間以内に6問正解（ミスは1回で終了 —
      // 練習レジストリの mistakeLimit が強制する）。
      // 制限時間 60 秒に対して 10 秒に 1 問のペース。最初の級なので、
      // 「満貫以上の点数を知っている」ことが確かめられれば足りる —
      // 役満の 6%（役一覧なしで 13 翻を数える）が混ざる 1 問の重さを踏まえ、
      // 速さではなく知識で合否が決まる本数に置く
      minScore: 6,
    },
    learnChapterSlugs: [
      "mangan-ko-ron",
      "mangan-ko-tsumo",
      "mangan-oya-ron",
      "mangan-oya-tsumo",
      "yaku",
    ],
  },
  {
    // 合格基準: 手牌の符が計算できること
    slug: "kyu-4",
    tier: "kyu",
    level: 20,
    exam: {
      menuType: "fu_exam",
      // 合格条件: 昇級試験で制限時間以内に6問正解（ミスは1回で終了 —
      // 練習レジストリの mistakeLimit が強制する）。
      // 5級と同じ6問。1問の重さは5級より増す（あちらは翻数を数えて点数を
      // 引くだけだが、こちらは副底から待ち符までを積み上げて切り上げる
      // 手数が要る）が、そこは級が1つ上がったぶんの難度差として吸収する
      minScore: 6,
    },
    learnChapterSlugs: ["jantou-fu", "mentsu-fu", "machi-fu", "tehai-fu"],
  },
  {
    // 合格基準: 七対子の場合における点数計算ができること
    slug: "kyu-3",
    tier: "kyu",
    level: 30,
    exam: {
      menuType: "chiitoitsu_exam",
      // 合格条件: 昇級試験で制限時間以内に8問正解（ミスは1回で終了 —
      // 練習レジストリの mistakeLimit が強制する）。
      // 1問の中身は5級（6問）と同じ「翻数を数えて点数を引く」。満貫未満は
      // 点数の刻みが細かく、選択肢が満貫以上の倍近くある（子ロンで 20 対 10）
      // ぶん1問の読み取りは重いが、5級が入口として知識だけを問う本数に
      // 抑えているのに対し、ここは翻数を数えることに慣れた受験者に読み取りの
      // 速さも求める級として本数を上げる
      minScore: 8,
    },
    learnChapterSlugs: ["chiitoitsu-score"],
  },
  {
    // 合格基準: 平和の場合における点数計算ができること
    slug: "kyu-2",
    tier: "kyu",
    level: 40,
    exam: {
      menuType: "pinfu_exam",
      // 合格条件: 昇級試験で制限時間以内に8問正解（ミスは1回で終了 —
      // 練習レジストリの mistakeLimit が強制する）。
      // 3級と同じ8問。1問の中身は「ツモなら20符・ロンなら30符」の
      // 場合分けが1つ増えるぶんだけ重いが、そこは級が1つ上がったぶんの
      // 難度差として吸収する（問題数は揃え、扱う役だけを進める）
      minScore: 8,
    },
    learnChapterSlugs: ["pinfu-score"],
  },
  {
    // 合格基準: 30〜50符の場合の点数計算ができること
    slug: "kyu-1",
    tier: "kyu",
    level: 50,
    exam: {
      menuType: "fu_score_exam",
      // 合格条件: 昇級試験で制限時間以内に5問正解（ミスは1回で終了 —
      // 練習レジストリの mistakeLimit が強制する）。
      // 下の級より問題数が少ないのは1問の重さが違うため: 3級・2級は符が
      // 役で決まっていて翻数を数えるだけだが、この級は副底から待ち符までを
      // 積み上げて切り上げ、そのうえで翻数を数えて点数表を引く。4級の
      // 符だけの試験（6問）にさらに翻数と表引きが乗る。当初は4問だったが、
      // 実際に解いてみて易しかったため1問増やした
      minScore: 5,
    },
    // 面子手の点数計算は門前と副露の2章に分かれており、どちらの手も
    // 出題される（`EXAM_GENERATE_OPTIONS` 参照）
    learnChapterSlugs: ["menzen-mentsu-score", "furo-score"],
  },
  {
    // 合格基準: どんな場合でも点数計算ができること
    slug: "dan-1",
    tier: "dan",
    // 級（10〜50）から桁を離す。級と段は数え方が逆向き（級は数字が小さい
    // ほど上位、段は大きいほど上位）なので、番号が地続きだと級の続きに
    // 見えてしまう
    level: 110,
    exam: {
      menuType: "score_exam",
      // 合格条件: 昇段試験で制限時間以内に4問正解（ミスは1回で終了 —
      // 練習レジストリの mistakeLimit が強制する）。
      // 1問の重さは1級と一方向には比べられない。平和・七対子・面子手・
      // 満貫以上が予告なく続けて出るので「どの解き方に入るかを毎問見極める」
      // 手間と60符以上の手が加わる一方、満貫以上（約18%）や七対子（約12%）
      // のように符を積み上げずに済む手も混ざる（内訳は `exam/score/types.ts`）。
      // 1級を4問から5問に上げたときは作者が1級を解いた手応えだけで決め、
      // この段は解いて確かめていないので変更の対象にしなかった。合格ラインを
      // 見直すときは、人が解いた所要時間と誤答を見て決めること
      minScore: 4,
    },
    // 前提章は持たない（未作成）。教本に「60符以上」を扱う章がまだ無く、
    // 既存章の寄せ集めを前提として掲げると、読んでも埋まらない範囲が
    // 残ったまま「読み終えた」ことになる。章を書いたらここへ足すこと。
    // 空である間は黒帯への道のこの級は学ぶ段も練習の段も持たず、
    // 「次にやること」はすぐに試験を指す（`journey/journey.ts` の `buildJourneyPath` 参照）
    learnChapterSlugs: [],
  },
] as const satisfies readonly RankDefinitionEntry[];

/** 段級位スラッグ */
export type RankSlug = (typeof RANK_REGISTRY)[number]["slug"];

/**
 * 黒帯（初段）のスラッグ
 * 黒帯スラッグ
 *
 * 黒帯への道の終点。これを取った人には、道場で次の行き先として
 * 実戦練習を案内する（web とモバイルの道場が同じ値で判定する）。
 */
export const BLACK_BELT_SLUG = "dan-1" satisfies RankSlug;

/** 段級位1件の定義（公開型） */
export type RankDefinition = (typeof RANK_REGISTRY)[number];

/**
 * スラッグから種別を引く表。全スラッグを網羅するため
 * `Record<RankSlug, RankTier>` として扱う（`Object.fromEntries` の戻り値は
 * インデックスシグネチャになるのでここで絞る）。
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Object.fromEntries の戻り値を全スラッグ網羅の Record に絞る（上の TSDoc 参照）
const RANK_TIERS = Object.fromEntries(
  RANK_REGISTRY.map((rank) => [rank.slug, rank.tier]),
) as Readonly<Record<RankSlug, RankTier>>;

/**
 * 段級位が級か段かを返す
 * 段級位種別取得
 *
 * 「{rank} 昇級試験 / 昇段試験」「昇級しました / 昇段しました」のように、
 * 級と段で語が変わる文言を引き分けるのに使う（i18n のキーの末尾がこの値）。
 */
export function rankTier(slug: RankSlug): RankTier {
  return RANK_TIERS[slug];
}

/** 全段級位スラッグの配列（level 昇順） */
export const RANK_SLUGS: readonly RankSlug[] = RANK_REGISTRY.map(
  (rank) => rank.slug,
);

const rankSlugSet: ReadonlySet<string> = new Set(RANK_SLUGS);

/** 値が有効な段級位スラッグかを判定する型ガード */
export function isRankSlug(value: string): value is RankSlug {
  return rankSlugSet.has(value);
}

/**
 * 達成済みスラッグの中で最上位（level 最大）のランク定義を返す
 * 最上位段級位取得
 *
 * マイページ等で「現在の段級位」を表示するのに使う。未達成なら undefined。
 */
export function highestRank(
  slugs: readonly RankSlug[],
): RankDefinition | undefined {
  const achieved = new Set<string>(slugs);
  // RANK_REGISTRY は level 昇順のため、後ろから最初に見つかったものが最上位
  return [...RANK_REGISTRY].reverse().find((rank) => achieved.has(rank.slug));
}

/**
 * 次に目指す段級位（level 昇順で最初の未達成ランク）を返す
 * 次の段級位取得
 *
 * 道場ページが「次の目標」を表示するのに使う。全ランク達成済みなら
 * undefined（道場は「新しい段級位は準備中」を出す）。
 */
export function nextRank(
  slugs: readonly RankSlug[],
): RankDefinition | undefined {
  const achieved = new Set<string>(slugs);
  return RANK_REGISTRY.find((rank) => !achieved.has(rank.slug));
}

/**
 * ある練習を昇級試験として要求しているランクを返す
 * 試験対応ランク取得
 *
 * 教本章末の「昇級試験へ」CTA が、試験（練習）からランク名・合格基準を
 * 逆引きするのに使う。どのランクの要件にも含まれない練習なら undefined。
 */
export function rankRequiringMenu(menuType: string):
  | {
      readonly rank: RankDefinition;
      readonly requirement: ExamRequirement;
    }
  | undefined {
  const rank = RANK_REGISTRY.find((entry) => entry.exam.menuType === menuType);
  return rank === undefined ? undefined : { rank, requirement: rank.exam };
}

/**
 * スラッグから段級位の定義を引く
 * 段級位取得
 *
 * 段級位の詳細ページが URL の slug から定義を引くのに使う。未知の slug なら
 * undefined。
 */
export function rankBySlug(slug: string): RankDefinition | undefined {
  return RANK_REGISTRY.find((rank) => rank.slug === slug);
}

/**
 * レッスン一覧の `?rank=` の値から、目次を絞り込む級を引く
 * 絞り込む級
 *
 * 未知の級・前提レッスンを持たない級（`learnChapterSlugs` が空）は絞らずに
 * undefined を返す。文字列でない値（未指定の null・undefined、expo-router の
 * 検索パラメータが配列で来た場合）も絞らない。web とモバイルのレッスン一覧が
 * 同じ値から同じ目次に着地するためにここに置く。
 *
 * @param value - `rank` の検索パラメータの値
 */
export function rankForLessonFilter(
  value: unknown,
): RankDefinition | undefined {
  if (typeof value !== "string") return undefined;
  const rank = rankBySlug(value);
  if (rank === undefined || rank.learnChapterSlugs.length === 0) {
    return undefined;
  }
  return rank;
}
