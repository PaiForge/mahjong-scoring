/**
 * 練習種別の型定義と変換ユーティリティ
 *
 * チャレンジモード（ランキング対応）の練習種別を定義する。
 * `challenge_results` / `challenge_best_scores` テーブルの `menu_type` カラムに格納される値。
 * ただし昇級試験（`*_exam`）は記録を残さないため、レジストリにあってもテーブルには入らない。
 *
 * @description 練習種別の正典は下の `PRACTICE_MENU_REGISTRY`。ただし新しい練習を
 * 足す作業は「1 行足すだけ」では終わらない — 盤面・出題・辞書・スケルトンは
 * 練習ごとのファイルを持ち、レジストリに足した時点で型エラーやテストが
 * 教えてくれる場所と、黙って既定に落ちる場所がある。全体の手順は
 * `PRACTICE_MENU_REGISTRY` の TSDoc を参照。
 *
 * 練習の slug はレッスン（教本の章）の slug と共有している（`machi-fu` 等。
 * `curriculum/registry.ts`・`lessons/registry.ts`・`glossary/`）。slug で grep すると
 * 練習以外の章・用語にも当たる。
 *
 * @design menuType — 練習種別
 *
 * - 'jantou_fu': 雀頭の符計算
 * - 'machi_fu': 待ちの符計算
 * - 'mentsu_fu': 面子の符計算
 * - 'mentsu_jantou_fu': 面子と雀頭の符計算
 * - 'total_fu': 手牌の合計符
 * - 'yaku': 役判定
 * - 'score_table': 点数表早引き
 * - 'score_calculation': 点数計算練習
 * - 'han_count': 翻数即答
 * - 'yaku_han': 役の翻数
 * - 'mangan_score_calculation': 満貫以上の点数計算
 * - 'mangan_exam': 昇級試験（満貫以上の点数計算・役表示なし・ミス1回で終了）
 * - 'fu_exam': 昇級試験（手牌の合計符・ミス1回で終了）
 * - 'chiitoitsu_exam': 昇級試験（七対子の点数計算・役表示なし・ミス1回で終了）
 * - 'pinfu_exam': 昇級試験（平和の点数計算・役表示なし・ミス1回で終了）
 * - 'fu_score_exam': 昇級試験（30〜50符の点数計算・役表示なし・ミス1回で終了）
 * - 'score_exam': 昇段試験（あらゆる手の点数計算・役表示なし・ミス1回で終了）
 *
 * `practice/agari-score` / `practice/tenpai-score` は終了条件の無い無限訓練のため、
 * レジストリに載らず記録対象外。
 */

// バレル（`@mahjong-scoring/core`）ではなく定数のモジュールを直に指す。
// バレルは ESM 専用の @pai-forge/riichi-mahjong を引き込み、tsx が CJS として
// 解決する開発スクリプト（`scripts/dev-seed.ts`）から読めなくなるため。
// このモジュールはランキングの練習種別一覧の出所なので、スクリプト側も読む。
import {
  CHALLENGE_TIME_LIMIT,
  MISTAKE_LIMIT,
} from "@mahjong-scoring/core/challenge/constants";
import type { SanmaRuleId } from "@mahjong-scoring/core";

// ---------------------------------------------------------------------------
// Registry — single source of truth
// ---------------------------------------------------------------------------

/**
 * 練習種別レジストリエントリ
 * menuType（DB snake_case）・slug（URL kebab-case）・messageKey（i18n camelCase）・
 * namespace（練習ページの辞書セクション）を束ねる
 *
 * `messageKey` と `namespace` は別物である点に注意:
 * - `messageKey`: 練習名の一覧的な参照に使う共通キー。
 *   練習一覧は `practice.practices.<messageKey>.title`、マイページ・ランキングは
 *   短い名の `practice.practices.<messageKey>.shortTitle` を引く。
 * - `namespace`: その練習専用の辞書セクション。`<namespace>.title` が練習名、
 *   配下に問題文や選択肢のラベルが入る。チャレンジ系は `〜Challenge` で終わる。
 */
interface PracticeMenuEntry {
  readonly menuType: string;
  readonly slug: string;
  readonly messageKey: string;
  readonly namespace: string;
  /**
   * 問題別の回答結果を記録し、結果ページで問題別フィードバック一覧を出すか。
   * true の練習は play 中に sessionStorage へ結果を積み、結果ページ（とその
   * スケルトン）が出題数ぶんの一覧枠を描く。
   */
  readonly hasProblemList: boolean;
  /**
   * 出題設定のバリアント（省略時は設定を持たない）。
   * バリアント
   *
   * 練習の出題設定は、ここに列挙した少数のバリアントから 1 つを選ぶ形に
   * 限る。自由な組み合わせ（チェックボックス等）は作らない — 記録が残る
   * チャレンジは、設定ごとに別のベストスコア・別のマイレコードを持つ必要が
   * あり、列挙できない設定は名前を付けて並べることも比較することも
   * できないため。ランキングに載るのはそのうち `rankedVariants` だけ。
   *
   * 範囲を絞らない完成形のバリアントは {@link ALL_VARIANT} を名乗る
   * （ランキングの既定がこれを引く）。
   *
   * バリアントのキーはそのまま `challenge_results.leaderboard_key` になり、
   * URL の `?variant=` とラベルの辞書キー（`<namespace>.variants.<key>`）
   * にも使う。先頭が既定（URL に指定が無いとき・不正なときに使う）。
   * 設定を持たない練習の leaderboard_key は {@link DEFAULT_VARIANT}。
   */
  readonly variants?: readonly [string, ...string[]];
  /**
   * 設定を持たなかった頃の {@link DEFAULT_VARIANT} を読み替えるバリアント
   * （設定を後から足した練習だけが持つ）。
   * 旧既定バリアントの読み替え先
   *
   * 設定を持たない練習の記録は `leaderboard_key = DEFAULT_VARIANT` で積まれ、
   * ストアに出ているアプリもその値で挑戦を始める。後から `variants` を足すと
   * `DEFAULT_VARIANT` は列挙に無い値になり、古いアプリの開始が入口
   * （{@link isPracticeVariant}）で弾かれる。足す前の出題と同じバリアント
   * （範囲を絞らない {@link ALL_VARIANT}）をここに書き、入口で読み替える
   * （{@link upgradeFormerDefaultVariant}）。積まれた記録の付け替えは
   * マイグレーションが行う（`apps/web/drizzle/`）。
   */
  readonly formerDefaultVariant?: string;
  /**
   * 三麻でも出題できるか（省略時は四麻だけ）。
   * 三麻対応
   *
   * 立てた練習だけが URL・アプリ向け API の三麻の指定を読む。立てていない
   * 練習は指定があっても四麻で出す（`practiceSanmaRuleOf`）。立てるには、
   * サーバーの出題（web の `lib/challenge/generators.ts`）と端末の出題の両方が
   * 三麻の問題を作れること。バリアントとは別の軸で、記録は `leaderboard_key`
   * ではなく対局の形式の列で四麻と分ける。
   */
  readonly supportsSanma?: true;
  /**
   * ランキングに載せるバリアントの上書き（省略時は既定の規則。
   * `resolveDescriptor` 参照）。
   * ランキング対象バリアント
   *
   * `variants` の部分集合で、並びはランキングの一覧の並びになる。ここに
   * 無いバリアントのチャレンジも記録（自己ベスト・マイレコード）は残るが、
   * ランキングの土俵にはならない。
   */
  readonly rankedVariants?: readonly [string, ...string[]];
  /**
   * チャレンジのミス上限の上書き（省略時は共通の `MISTAKE_LIMIT`）。
   * ミス上限
   *
   * セッションの強制終了（`useTimedSession`）・開始導線のヒント文言・
   * マイページの完走判定はすべてここから引く。全体定数 `MISTAKE_LIMIT` を
   * 直接参照すると、上限の異なる練習（昇級試験等）で判定がずれる。
   */
  readonly mistakeLimit?: number;
  /**
   * チャレンジの制限時間（秒）の上書き（省略時は共通の `CHALLENGE_TIME_LIMIT`）。
   * 制限時間
   */
  readonly timeLimit?: number;
  /**
   * ルートのベースパスの上書き（省略時は `/practice/<slug>`）。
   * ベースパス
   *
   * 昇級試験のように `/practice` 以外の URL 名前空間に置く練習が指定する
   * （例: `/exam/mangan`）。説明・play・result の URL、canonical、
   * sitemap はすべてここから導出されるため、`src/app/` の物理配置と
   * 必ず一致させること。
   */
  readonly basePath?: string;
}

/**
 * 練習ルートで使う URL スラッグの正典。
 *
 * Next.js の規約上、各 `page.tsx` / `loading.tsx` は個別ファイルとして残るが、
 * metadata・画面設定・結果保存キーへ渡す識別子はここから参照する。
 */
export const PRACTICE_SLUG = {
  jantouFu: "jantou-fu",
  machiFu: "machi-fu",
  mentsuFu: "mentsu-fu",
  mentsuJantouFu: "mentsu-jantou-fu",
  totalFu: "total-fu",
  yaku: "yaku",
  scoreTable: "score-table",
  scoreCalculation: "score-calculation",
  hanCount: "han-count",
  yakuHan: "yaku-han",
  manganScoreCalculation: "mangan-score-calculation",
  manganExam: "mangan-exam",
  fuExam: "fu-exam",
  chiitoitsuExam: "chiitoitsu-exam",
  pinfuExam: "pinfu-exam",
  fuScoreExam: "fu-score-exam",
  scoreExam: "score-exam",
} as const;

/**
 * 出題設定を持たない練習の `leaderboard_key`
 * 既定バリアント
 *
 * バリアントを持つ練習のキーと同じ列に入るため、バリアント名としても
 * 予約する（`variants` に "default" を含めない）。
 */
export const DEFAULT_VARIANT = "default";

/**
 * 出題範囲を絞らない完成形のバリアントのキー
 * すべてバリアント
 *
 * バリアントを持つ練習がこれを列挙していれば、ランキングの土俵はこれ 1 つに
 * なる（`rankedVariants` の既定）。範囲を絞ったバリアントは練習の足場で、
 * 腕前を並べて比べるのは全範囲 1 つで足りる。絞った範囲ごとに土俵を並べると
 * ランキングの一覧が練習の数より大きく膨らみ、同じ練習の成績が土俵ごとに
 * 散って母集団も薄くなる。
 */
export const ALL_VARIANT = "all";

/**
 * 練習種別レジストリ
 * 練習種別の正典
 *
 * 新しい練習を足すときの手順。ここに 1 件足すのは入口で、続きは 3 群に分かれる。
 *
 * **(a) レジストリから自動で導かれる（追記不要）**
 * - slug / messageKey / namespace の相互変換、`PracticeMenuType` 等の union 型
 * - URL（`basePath` と play / training / result の配下）、
 *   sitemap（`apps/web/src/app/_lib/sitemap-routes.ts` が `PRACTICE_MENU_SLUGS` を回す）
 * - 結果の保存キー（`resultStorageKeyFor`）・バリアントの正規化
 *
 * **(b) 足すまで typecheck かテストが落ちる（忘れても気づける）**
 * - `apps/web/src/lib/challenge/generators.ts` — `Record<PracticeMenuType, …>` の出題表。
 *   生成器が返す問題の型は `packages/features/src/challenge/types.ts` の
 *   `ChallengeQuestion` union に無いと型が合わない
 * - `packages/core/src/exp/constants.ts` の `MODULE_WEIGHT` — キーは string だが
 *   `apps/web/src/lib/db/__tests__/exp-module-weight.test.ts` が全練習の登録を確かめる
 * - `packages/features/src/practice/catalog.ts` の `PRACTICE_CATALOG` — `catalog.test.ts` が
 *   全 slug の掲載を確かめる。`practice/card-visual.ts` の例示も `card-visual.test.ts` が落とす
 * - `packages/features/src/leaderboard/boards.test.ts` — `LEADERBOARD_MENU_TYPES` を
 *   明示の一覧と突き合わせる
 * - `packages/messages/src/ja/practice.json` の `practices.<messageKey>.{title,shortTitle}` と
 *   練習の名前空間のファイル（`ja/<namespace のケバブケース>.json`。`ja.ts` に 1 行足す）—
 *   `apps/web/src/lib/db/__tests__/practice-menu-i18n-integrity.test.ts` が落とす
 * - `apps/web/src/app/loading-boundaries.test.ts` の `DYNAMIC_ROUTES` に
 *   `/practice/<slug>/result` を足す（result は cookie を読む動的ルートで `loading.tsx` を持つ）
 * - `apps/web/src/app/seo-coverage.test.ts` — 全 slug の `page.tsx` と canonical を確かめる
 *
 * **(c) 忘れると黙って既定に落ちる（grep で確かめる）**
 * - `apps/web/src/app/[locale]/(user)/(public)/practice/_lib/board-area-height.ts` —
 *   `BOARD_AREA_HEIGHT` に実測の高さを足し、`BOARD_HEIGHT_BY_SLUG` に slug を足す。
 *   後者は `Partial` で、無い練習は `scoreExam` の高さで待つ（高さを足せば
 *   `_components/play-board-skeleton.tsx` の `SHAPES` は型で追記を求める）
 * - `apps/mobile/src/practice/registry.ts` の `PRACTICE_SCREENS` — `Partial` で、
 *   無い練習はモバイルの一覧に出ない
 * - `apps/web/src/lib/challenge/questions.ts` の `gradeChallengeAnswer` — 問題の形を
 *   フィールドの有無で見分けるため、新しい形は既存の分岐に紛れるか最後の分岐に落ちる
 *
 * **新しく作るファイル**（既存の練習、例えば `machi-fu` を手本にする）:
 * web `apps/web/src/app/[locale]/(user)/(public)/practice/<slug>/{page,play/page,training/page,result/page,result/loading}.tsx`
 * と `_components/`、モバイル `apps/mobile/src/practice/boards/<slug>/index.tsx`、
 * core `packages/core/src/problem/<slug>/`、features `packages/features/src/practice/<slug>/types.ts`、
 * 辞書 `packages/messages/src/ja/<namespace>.json`。
 */
const PRACTICE_MENU_REGISTRY = [
  {
    menuType: "jantou_fu",
    slug: PRACTICE_SLUG.jantouFu,
    messageKey: "jantouFu",
    namespace: "jantouFu",
    hasProblemList: true,
    supportsSanma: true,
  },
  {
    menuType: "machi_fu",
    slug: PRACTICE_SLUG.machiFu,
    messageKey: "machiFu",
    namespace: "machiFu",
    hasProblemList: true,
    supportsSanma: true,
  },
  {
    menuType: "mentsu_fu",
    slug: PRACTICE_SLUG.mentsuFu,
    messageKey: "mentsuFu",
    namespace: "mentsuFu",
    hasProblemList: true,
    supportsSanma: true,
  },
  {
    menuType: "mentsu_jantou_fu",
    slug: PRACTICE_SLUG.mentsuJantouFu,
    messageKey: "mentsuJantouFu",
    namespace: "mentsuJantouFu",
    hasProblemList: true,
    supportsSanma: true,
  },
  {
    menuType: "total_fu",
    slug: PRACTICE_SLUG.totalFu,
    messageKey: "totalFu",
    namespace: "totalFu",
    hasProblemList: true,
    supportsSanma: true,
    // 正解の符の上限で区切る累積の範囲。実戦の大半を占める 40符までから、
    // 50・60符を足し、まれな 70符以上まで広げる（core の `TotalFuRange`）
    variants: ["up_to_40", "up_to_60", "all"],
  },
  {
    menuType: "yaku",
    slug: PRACTICE_SLUG.yaku,
    messageKey: "yaku",
    namespace: "yaku",
    hasProblemList: true,
    supportsSanma: true,
    // 正解の役の門前翻数で区切る（core の `YakuRange`）。1翻の役だけの手は
    // 役牌と断么九の見分けが中心で、2翻以上の役を含む手は対々和・三暗刻・
    // 混一色が中心になる。「すべて」は範囲を持つ前の出題と同じ
    variants: ["one_han", "two_han_plus", "all"],
    formerDefaultVariant: "all",
  },
  {
    menuType: "score_table",
    slug: PRACTICE_SLUG.scoreTable,
    messageKey: "scoreTable",
    namespace: "scoreTableChallenge",
    hasProblemList: true,
    // 難易度が単調に上がる順。満貫以上は覚える量が少なく（親子それぞれ
    // 満貫〜役満の5段階だけ）、満貫未満は符×翻の表を引く。どちらの帯も
    // 子から覚えるのが定石なので子・親の順。「全部」は表の全体を引く完成形。
    // 満貫以上を先に置くのは教本の並びとも揃う — 満貫の章（点数の章より前）が
    // この2つへ送り、点数表の暗記に入る前に満貫以上だけを先に引かせる
    variants: [
      "ko_mangan_plus",
      "oya_mangan_plus",
      "ko_non_mangan",
      "oya_non_mangan",
      "all",
    ],
  },
  {
    menuType: "score_calculation",
    slug: PRACTICE_SLUG.scoreCalculation,
    messageKey: "scoreCalculation",
    namespace: "scoreCalculationChallenge",
    hasProblemList: true,
    supportsSanma: true,
  },
  {
    menuType: "han_count",
    slug: PRACTICE_SLUG.hanCount,
    messageKey: "hanCount",
    namespace: "hanCountChallenge",
    hasProblemList: true,
    supportsSanma: true,
  },
  {
    menuType: "yaku_han",
    slug: PRACTICE_SLUG.yakuHan,
    messageKey: "yakuHan",
    namespace: "yakuHanChallenge",
    hasProblemList: true,
    supportsSanma: true,
    variants: ["no_kuisagari", "kuisagari", "all"],
  },
  {
    menuType: "mangan_score_calculation",
    slug: PRACTICE_SLUG.manganScoreCalculation,
    messageKey: "manganScoreCalculation",
    namespace: "manganScoreCalculationChallenge",
    hasProblemList: true,
    supportsSanma: true,
  },
  {
    menuType: "mangan_exam",
    slug: PRACTICE_SLUG.manganExam,
    messageKey: "manganExam",
    namespace: "manganExamChallenge",
    hasProblemList: true,
    // 昇級試験のためミス1回で強制終了（通常チャレンジは MISTAKE_LIMIT = 3）。
    // 「1ミスでアウト」をセッション側で強制することで、昇級判定は
    // ベストスコア >= 合格点の単純比較で成立する（RANK_REGISTRY 参照）
    mistakeLimit: 1,
    // 試験は /practice ではなく /exam の URL 名前空間に置く
    basePath: "/exam/mangan",
  },
  {
    menuType: "fu_exam",
    slug: PRACTICE_SLUG.fuExam,
    messageKey: "fuExam",
    namespace: "fuExamChallenge",
    hasProblemList: true,
    // 昇級試験のためミス1回で強制終了（mangan_exam と同じ理由。RANK_REGISTRY 参照）
    mistakeLimit: 1,
    basePath: "/exam/fu",
  },
  {
    menuType: "chiitoitsu_exam",
    slug: PRACTICE_SLUG.chiitoitsuExam,
    messageKey: "chiitoitsuExam",
    namespace: "chiitoitsuExamChallenge",
    hasProblemList: true,
    // 昇級試験のためミス1回で強制終了（mangan_exam と同じ理由。RANK_REGISTRY 参照）
    mistakeLimit: 1,
    basePath: "/exam/chiitoitsu",
  },
  {
    menuType: "pinfu_exam",
    slug: PRACTICE_SLUG.pinfuExam,
    messageKey: "pinfuExam",
    namespace: "pinfuExamChallenge",
    hasProblemList: true,
    // 昇級試験のためミス1回で強制終了（mangan_exam と同じ理由。RANK_REGISTRY 参照）
    mistakeLimit: 1,
    basePath: "/exam/pinfu",
  },
  {
    menuType: "fu_score_exam",
    slug: PRACTICE_SLUG.fuScoreExam,
    messageKey: "fuScoreExam",
    namespace: "fuScoreExamChallenge",
    hasProblemList: true,
    // 昇級試験のためミス1回で強制終了（mangan_exam と同じ理由。RANK_REGISTRY 参照）
    mistakeLimit: 1,
    basePath: "/exam/fu-score",
  },
  {
    menuType: "score_exam",
    slug: PRACTICE_SLUG.scoreExam,
    messageKey: "scoreExam",
    namespace: "scoreExamChallenge",
    hasProblemList: true,
    // 昇段試験のためミス1回で強制終了（mangan_exam と同じ理由。RANK_REGISTRY 参照）
    mistakeLimit: 1,
    // 出題範囲を絞らない試験なので、範囲を名乗る他の試験と違って
    // URL も「点数計算の試験」とだけ名乗る
    basePath: "/exam/score",
  },
] as const satisfies readonly PracticeMenuEntry[];

// ---------------------------------------------------------------------------
// Derived types
// ---------------------------------------------------------------------------

/** 練習種別（DB snake_case） */
export type PracticeMenuType =
  (typeof PRACTICE_MENU_REGISTRY)[number]["menuType"];

/** 練習種別スラッグ（URL kebab-case） */
export type PracticeMenuSlug = (typeof PRACTICE_MENU_REGISTRY)[number]["slug"];

/**
 * i18n メッセージキー用の camelCase 識別子。
 * DB の snake_case `PracticeMenuType` を i18n の camelCase キーに変換する際に使用する。
 */
export type PracticeMenuMessageKey =
  (typeof PRACTICE_MENU_REGISTRY)[number]["messageKey"];

/** 練習ページの i18n 名前空間（`<namespace>.title` が練習名） */
export type PracticeMenuNamespace =
  (typeof PRACTICE_MENU_REGISTRY)[number]["namespace"];

/**
 * ある練習のバリアントキーの union
 * バリアント型
 *
 * バリアントを持つ練習は列挙したキー、持たない練習は `DEFAULT_VARIANT`。
 * 練習側の「バリアント → 出題オプション」の表を `Record<PracticeVariantOf<slug>, …>`
 * で型付けすると、レジストリにバリアントを足したときに表の追記漏れが
 * コンパイルエラーになる。
 */
export type PracticeVariantOf<S extends PracticeMenuSlug> =
  Extract<(typeof PRACTICE_MENU_REGISTRY)[number], { slug: S }> extends {
    readonly variants: readonly (infer V extends string)[];
  }
    ? V
    : typeof DEFAULT_VARIANT;

/**
 * 練習種別の全情報
 * 練習種別記述子
 *
 * `mistakeLimit` / `timeLimit` はレジストリの省略値を共通定数で解決済み。
 * 利用側でデフォルトを重ねて適用しないこと。
 */
export interface PracticeMenuDescriptor {
  readonly menuType: PracticeMenuType;
  readonly slug: PracticeMenuSlug;
  readonly messageKey: PracticeMenuMessageKey;
  readonly namespace: PracticeMenuNamespace;
  readonly hasProblemList: boolean;
  /**
   * 出題設定を持つか（= バリアントを列挙しているか）。
   * true の練習は説明ページにバリアントの選択を出し、結果ページに
   * 「設定を変更する」ボタンを出す。
   */
  readonly hasSetup: boolean;
  /**
   * 選べるバリアント（設定を持たない練習は `[DEFAULT_VARIANT]` の 1 件）。
   * 先頭が既定。
   */
  readonly variants: readonly [string, ...string[]];
  /**
   * ランキングに載せるバリアント（レジストリで省略した練習は、
   * {@link ALL_VARIANT} を列挙していればそれだけ、無ければ `variants` と同じ）。
   * 先頭がランキングの既定の土俵。
   */
  readonly rankedVariants: readonly [string, ...string[]];
  /** 設定を持たなかった頃の `DEFAULT_VARIANT` の読み替え先（無ければ undefined） */
  readonly formerDefaultVariant: string | undefined;
  /** 三麻でも出題できるか（`practiceSanmaRuleOf` が見る） */
  readonly supportsSanma: boolean;
  readonly mistakeLimit: number;
  readonly timeLimit: number;
  /** ルートのベースパス（説明ページの URL。play / result はこの配下） */
  readonly basePath: string;
}

// ---------------------------------------------------------------------------
// Derived constants
// ---------------------------------------------------------------------------

/** 全練習種別の配列（DB snake_case） */
export const PRACTICE_MENU_TYPES: readonly PracticeMenuType[] =
  PRACTICE_MENU_REGISTRY.map((e) => e.menuType);

/** 全練習種別スラッグの配列（URL kebab-case） */
export const PRACTICE_MENU_SLUGS: readonly PracticeMenuSlug[] =
  PRACTICE_MENU_REGISTRY.map((e) => e.slug);

const practiceMenuTypeSet: ReadonlySet<string> = new Set(PRACTICE_MENU_TYPES);

/** 値が有効な練習種別かを判定する型ガード */
export function isPracticeMenuType(value: unknown): value is PracticeMenuType {
  return typeof value === "string" && practiceMenuTypeSet.has(value);
}

// ---------------------------------------------------------------------------
// Lookup maps (built from registry)
// ---------------------------------------------------------------------------

const menuTypeToSlugMap = new Map<PracticeMenuType, PracticeMenuSlug>(
  PRACTICE_MENU_REGISTRY.map((e) => [e.menuType, e.slug]),
);

const slugToMenuTypeMap = new Map<PracticeMenuSlug, PracticeMenuType>(
  PRACTICE_MENU_REGISTRY.map((e) => [e.slug, e.menuType]),
);

const menuTypeToMessageKeyMap = new Map<
  PracticeMenuType,
  PracticeMenuMessageKey
>(PRACTICE_MENU_REGISTRY.map((e) => [e.menuType, e.messageKey]));

/**
 * `rankedVariants` を省略した練習のランキング対象（{@link ALL_VARIANT} を
 * 列挙していればそれだけ、無ければ全バリアント）
 */
function defaultRankedVariants(
  variants: readonly [string, ...string[]] | undefined,
): readonly [string, ...string[]] {
  if (variants === undefined) return [DEFAULT_VARIANT];
  return variants.includes(ALL_VARIANT) ? [ALL_VARIANT] : variants;
}

/** レジストリの省略値を共通定数で解決した記述子を組み立てる */
function resolveDescriptor(
  entry: (typeof PRACTICE_MENU_REGISTRY)[number],
): PracticeMenuDescriptor {
  // 上書きフィールドは省略可能なため、authoring 型に広げてから読む
  // （as const の union 型は省略メンバーへのアクセスを許さない）
  const overrides: PracticeMenuEntry = entry;
  return {
    ...entry,
    hasSetup: overrides.variants !== undefined,
    variants: overrides.variants ?? [DEFAULT_VARIANT],
    rankedVariants:
      overrides.rankedVariants ?? defaultRankedVariants(overrides.variants),
    formerDefaultVariant: overrides.formerDefaultVariant,
    supportsSanma: overrides.supportsSanma ?? false,
    mistakeLimit: overrides.mistakeLimit ?? MISTAKE_LIMIT,
    timeLimit: overrides.timeLimit ?? CHALLENGE_TIME_LIMIT,
    basePath: overrides.basePath ?? `/practice/${entry.slug}`,
  };
}

const slugToDescriptorMap = new Map<PracticeMenuSlug, PracticeMenuDescriptor>(
  PRACTICE_MENU_REGISTRY.map((e) => [e.slug, resolveDescriptor(e)]),
);

const menuTypeToDescriptorMap = new Map<
  PracticeMenuType,
  PracticeMenuDescriptor
>(PRACTICE_MENU_REGISTRY.map((e) => [e.menuType, resolveDescriptor(e)]));

// ---------------------------------------------------------------------------
// Conversion functions
// ---------------------------------------------------------------------------

/** DB の snake_case 練習種別を URL スラッグ（kebab-case）に変換する */
export function menuTypeToSlug(menuType: PracticeMenuType): PracticeMenuSlug {
  const slug = menuTypeToSlugMap.get(menuType);
  if (slug === undefined) {
    throw new Error(`Unknown PracticeMenuType: ${menuType}`);
  }
  return slug;
}

const practiceMenuSlugSet: ReadonlySet<string> = new Set(PRACTICE_MENU_SLUGS);

/** 値が有効な練習種別スラッグ（URL kebab-case）かを判定する型ガード */
export function isPracticeMenuSlug(value: string): value is PracticeMenuSlug {
  return practiceMenuSlugSet.has(value);
}

/** URL スラッグ（kebab-case）を DB の snake_case 練習種別に変換する */
export function slugToMenuType(slug: string): PracticeMenuType | undefined {
  if (!isPracticeMenuSlug(slug)) return undefined;
  return slugToMenuTypeMap.get(slug);
}

/** DB の snake_case 練習種別を i18n メッセージキー（camelCase）に変換する */
export function menuTypeToMessageKey(
  menuType: PracticeMenuType,
): PracticeMenuMessageKey {
  const key = menuTypeToMessageKeyMap.get(menuType);
  if (key === undefined) {
    throw new Error(`Unknown PracticeMenuType: ${menuType}`);
  }
  return key;
}

/**
 * URL スラッグから練習種別の全情報を取得する
 * 練習種別記述子取得
 *
 * 練習ページを組み立てるファクトリー（本体・結果・ローディング）は、
 * 各練習から slug だけを受け取り、menuType や i18n 名前空間はここから引く。
 * 同じ組み合わせを練習ごとに何度も書かないための入口。
 */
export function practiceMenuBySlug(
  slug: PracticeMenuSlug,
): PracticeMenuDescriptor {
  const descriptor = slugToDescriptorMap.get(slug);
  if (descriptor === undefined) {
    throw new Error(`Unknown PracticeMenuSlug: ${slug}`);
  }
  return descriptor;
}

/**
 * 練習種別（DB snake_case）から練習種別の全情報を取得する
 * 練習種別記述子取得（種別キー）
 *
 * DB 由来のデータ（チャレンジの記録等）にチャレンジのルールを突き合わせる
 * 場面で使う。ミス上限の異なる練習が混在するため、完走判定などで全体定数
 * `MISTAKE_LIMIT` を直接参照せずここから引くこと。
 */
export function practiceMenuByType(
  menuType: PracticeMenuType,
): PracticeMenuDescriptor {
  const descriptor = menuTypeToDescriptorMap.get(menuType);
  if (descriptor === undefined) {
    throw new Error(`Unknown PracticeMenuType: ${menuType}`);
  }
  return descriptor;
}

/**
 * 練習メニューの種類。通常の練習（`/practice`）か昇級試験（`/exam`）か
 * メニュー種類
 *
 * 種別キーからは {@link isExamMenuType} で導く。画面の殻（チャレンジ・
 * トレーニング・結果）が文言と行き先を切り替えるのに使う。
 */
export type MenuKind = "practice" | "exam";

/**
 * 昇級試験の練習種別か
 * 昇級試験判定（種別キー）
 *
 * 判定はレジストリの `basePath` から導く — どの URL 名前空間に置くかの決定が
 * そのまま所属の決定。昇級試験は記録・結果ページの仕組みを練習と共有するため
 * レジストリには載るが、`/practice` の外（`/exam` 配下）に住む。
 *
 * 「試験を通常の練習と同じ土俵に載せない」判断はすべてこの述語を見る
 * （練習一覧のカード・ランキング・結果ページのランキングプレビュー）。
 */
export function isExamMenuType(menuType: PracticeMenuType): boolean {
  return !practiceMenuByType(menuType).basePath.startsWith("/practice/");
}

/**
 * 練習結果を sessionStorage に保存する際のキーを導出する
 * 結果ストレージキー
 *
 * `<slug>-results` 形式。各練習の _lib/types.ts に手書きすると
 * slug 変更時に追随漏れが起きるため、レジストリの slug から導出する。
 */
export function resultStorageKeyFor(slug: PracticeMenuSlug): string {
  return `${slug}-results`;
}

/**
 * 記録の土俵 — 練習種別と出題設定のバリアントの組
 * 土俵
 *
 * 記録は (menuType, leaderboardKey) 単位に積まれ、ランキング・マイレコード
 * （推移・平均・ベスト）も同じ単位で引く。バリアントを持つ練習は設定ごとに
 * 難易度が違うため、同じ練習でも別の土俵になる（子だけの点数表と全部の
 * 点数表を同じ順位表に並べない・混ぜて平均を取らない）。設定を持たない
 * 練習の `variant` は {@link DEFAULT_VARIANT}。
 *
 * 対局の形式（四麻 / 三麻）は含まない。記録を引く所は形式まで決めた
 * `RecordBoard`（`challenge/record-board.ts`）を使う。
 */
export interface PracticeBoard {
  readonly menuType: PracticeMenuType;
  /** 出題設定のバリアント（= `leaderboard_key`） */
  readonly variant: string;
}

/**
 * 土俵を 1 つの文字列キーにする（Map のキー・React の key・select の value 用）
 * 土俵キー
 */
export function practiceBoardKey(board: PracticeBoard): string {
  return `${board.menuType}:${board.variant}`;
}

/**
 * 値がその練習で選べるバリアントかを判定する
 * バリアント判定
 *
 * 保存の入口（`savePracticeResult`）が `(menuType, leaderboardKey)` の組で
 * 検証するのに使う。menuType と無関係にキーだけを見ると、他の練習の
 * バリアント名を名乗った記録が別の土俵に紛れ込む。
 */
export function isPracticeVariant(
  menuType: PracticeMenuType,
  value: string,
): boolean {
  return practiceMenuByType(menuType).variants.includes(value);
}

/**
 * 設定を持たなかった頃の `DEFAULT_VARIANT` を、今のバリアントに読み替える
 * 旧既定バリアントの読み替え
 *
 * 外から来たバリアント（挑戦の開始・アプリ向け API の要求）を検証する前に
 * 通す。読み替え先を持たない練習・`DEFAULT_VARIANT` 以外の値はそのまま返す
 * （検証は呼び出し側の {@link isPracticeVariant} が行う）。
 */
export function upgradeFormerDefaultVariant(
  menuType: PracticeMenuType,
  value: string,
): string {
  if (value !== DEFAULT_VARIANT) return value;
  return practiceMenuByType(menuType).formerDefaultVariant ?? value;
}

/**
 * 値がその練習のバリアントかを判定する型ガード（slug 版）
 * バリアント型ガード
 *
 * `PracticeVariantOf<S>` へ絞るので、練習側の「バリアント → 出題オプション」の
 * 表をそのまま引ける。
 */
export function isPracticeVariantOf<S extends PracticeMenuSlug>(
  slug: S,
  value: string,
): value is PracticeVariantOf<S> {
  return practiceMenuBySlug(slug).variants.includes(value);
}

/**
 * URL 等から来た値をその練習のバリアントに正規化する
 * バリアント正規化
 *
 * 未指定・不正値は先頭（既定）に落とす。盤面の出題・終了時の保存・
 * 結果ページの表示がすべてここを通ることで、同じ URL から同じ土俵に
 * 着地する（盤面は既定で出題したのに保存は不正なキーで弾かれる、という
 * 食い違いを作らない）。
 */
export function resolvePracticeVariant<S extends PracticeMenuSlug>(
  slug: S,
  raw: string | undefined,
): PracticeVariantOf<S> {
  if (raw !== undefined && isPracticeVariantOf(slug, raw)) return raw;
  const fallback = practiceMenuBySlug(slug).variants[0];
  if (isPracticeVariantOf(slug, fallback)) return fallback;
  // variants[0] は列挙そのものなので必ず通る。型の絞り込みのためだけの残余
  throw new Error(`Unreachable: ${slug} の既定バリアントが列挙に無い`);
}

/**
 * 外から来た三麻の指定を、その練習で出す三麻のルールに正規化する
 * 練習の三麻ルール解決
 *
 * 三麻に対応していない練習（{@link PracticeMenuDescriptor.supportsSanma}）では
 * 指定を捨てて四麻（undefined）にする。盤面の出題・挑戦の開始・結果ページが
 * すべてここを通すことで、同じ URL から同じ土俵に着地する
 * （バリアントの {@link resolvePracticeVariant} と同じ役目）。
 *
 * @param requested - URL やアプリの要求が指した三麻のルール。四麻は undefined
 */
export function practiceSanmaRuleOf(
  slug: PracticeMenuSlug,
  requested: SanmaRuleId | undefined,
): SanmaRuleId | undefined {
  return practiceMenuBySlug(slug).supportsSanma ? requested : undefined;
}

/**
 * 説明ページの出題設定の初期選択を決める
 * 初期バリアント
 *
 * URL の `?variant=`（レッスン・道場・結果ページの「設定を変更する」が
 * 意図して付ける）を最優先し、無い・不正なら前回チャレンジかトレーニングを
 * 始めたときの範囲（端末ローカルの保存値）、それも無い・レジストリから
 * 消えた値なら既定（先頭）に落とす。
 *
 * 保存値は記録の土俵を決めない — 選んだ範囲は開始時に `?variant=` へ載せて
 * play / training へ運ぶので、土俵は従来どおり URL だけで決まる。
 *
 * @param fromUrl - URL の `?variant=` の生の値
 * @param remembered - 前回開始したときの範囲（保存値）
 */
export function resolveInitialPracticeVariant<S extends PracticeMenuSlug>(
  slug: S,
  fromUrl: string | undefined,
  remembered: string | undefined,
): PracticeVariantOf<S> {
  if (fromUrl !== undefined && isPracticeVariantOf(slug, fromUrl)) {
    return fromUrl;
  }
  return resolvePracticeVariant(slug, remembered);
}
