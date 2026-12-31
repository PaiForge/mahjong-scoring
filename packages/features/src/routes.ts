import type { DatePeriod } from "./my-record/types";
import type { RankSlug } from "./ranks/registry";
import type { CurriculumChapterSlug } from "./curriculum/registry";
import type { RankJourney } from "./journey/journey";
import type { JourneyStage } from "./journey/journey-progress";
import type { SanmaRuleId, TableFormat } from "@mahjong-scoring/core";
import { TABLE_PARAM, tableTokenOf } from "./practice/score/table-param";
import {
  DEFAULT_VARIANT,
  practiceMenuBySlug,
  practiceSanmaRuleOf,
  resolvePracticeVariant,
  type PracticeBoard,
  type PracticeMenuSlug,
  type PracticeMenuType,
} from "./practice-menu-types";

/**
 * 画面のパス — web とモバイルで共有する遷移先
 * 画面パス
 *
 * @description
 * 練習・昇級試験・教本の章のパスを slug から組み立てる。web（Next の
 * App Router）とモバイル（expo-router）は同じパス体系を持つ前提で、
 * どちらもここを通してリンクを作る。パスの形を変えるときはこの 1 か所を
 * 直せば両方が追随する。
 *
 * @design 置くのは両方にある遷移先だけ
 * 練習一覧の分野の絞り込みクエリや説明ページ内のアンカーのように、web の
 * 画面構成に結び付いたパスは web 側に置く。ここに置くのは、どちらの
 * プラットフォームでも同じ画面を指すパスだけ。級で絞った一覧
 * （`?rank=<級>`）は道場・ホーム・試験から両方で開くのでここに置く。
 *
 * @design バリアントの URL パラメータ
 * バリアントを持つ練習（レジストリの `variants`）は、説明ページで選んだ
 * バリアントを `?variant=<key>` で play / training / result へ運ぶ。語彙は
 * レジストリのキーそのもので、URL・`leaderboard_key`・辞書キーで同じ文字列を
 * 使う（変換の表を持たない）。読む側は必ず `resolvePracticeVariant` で
 * 正規化する — 未指定・不正値はその練習の既定（先頭）に落ちるので、
 * 盤面・保存・結果ページが同じ土俵に着地する。
 *
 * @design 対局の形式の URL パラメータ
 * 三麻に対応した練習（レジストリの `supportsSanma`）は、三麻のルールを
 * `?table=<トークン>`（`practice/score/table-param.ts`）で play / training /
 * result へ運ぶ。四麻は載せない — 形式の無い既存の URL は四麻のまま開く。
 * 説明ページ（`practiceHref`）には載せない。説明ページの開始ボタンは、利用者が
 * 選んでいるモード（`sanma/table-mode.ts`）の形式を play / training の URL に
 * 付ける。説明ページの URL にも形式を持たせると、URL とモードのどちらに従うかを
 * 決める所が増え、練習 1 つに同じ内容の URL が形式の数だけできる。
 *
 * @design パスの単数・複数
 * 同じ種類の文書が並ぶ一覧（1 件 = 1 ページ）は複数形にする（`/lessons`,
 * `/announcements`, `/dojo/ranks`）。活動の場・コーナーの名前は単数形にする
 * （`/practice`, `/exam`, `/dojo`, `/reference`, `/leaderboard`）。練習は
 * 複数の練習を一覧にしているが、`/practices` にはしない — 数えない名詞の
 * "practice"（練習すること）を複数形にすると「慣行」（best practices）の
 * 意味に寄るため。
 */

/** バリアントを指定するクエリパラメータ名 */
export const VARIANT_PARAM = "variant";

/**
 * バリアント付きのクエリ文字列（先頭の `?` を含む。設定を持たない練習は空）
 * バリアントクエリ
 *
 * 設定を持たない練習では常に空文字を返すので、呼び出し側が練習ごとに
 * 分岐しなくてよい。
 */
export function variantQuery(slug: PracticeMenuSlug, variant: string): string {
  if (!practiceMenuBySlug(slug).hasSetup) return "";
  return `?${VARIANT_PARAM}=${encodeURIComponent(resolvePracticeVariant(slug, variant))}`;
}

/**
 * 出題条件（バリアントと対局の形式）のクエリ文字列（先頭の `?` を含む。
 * 既定のままなら空）
 * 出題条件クエリ
 *
 * play / training / result の URL が共通で使う。三麻に対応していない練習では
 * 三麻の指定を載せない（{@link practiceSanmaRuleOf}）。
 *
 * @param sanmaRule - 三麻のルール。四麻は undefined
 */
export function practiceConditionQuery(
  slug: PracticeMenuSlug,
  variant: string,
  sanmaRule: SanmaRuleId | undefined,
): string {
  const byVariant = variantQuery(slug, variant);
  const token = tableTokenOf(practiceSanmaRuleOf(slug, sanmaRule));
  if (token === undefined) return byVariant;
  const separator = byVariant === "" ? "?" : "&";
  return `${byVariant}${separator}${TABLE_PARAM}=${encodeURIComponent(token)}`;
}

/**
 * 章ページのパスを返す。
 * 章パス
 *
 * レッスン（= 章）のページ。`/lessons/<slug>` の組み立てをこの 1 箇所に閉じる。
 * 目次・前後のナビ・練習からの導線・ダッシュボードの「次にやること」・道場の
 * 行程がそれぞれ文字列を組み立てると、ルートを変えたときに追随漏れが出る。
 *
 * @param slug 対象章のスラッグ
 */
export function chapterHref(slug: CurriculumChapterSlug): string {
  return `/lessons/${slug}`;
}

/**
 * 練習ページのパス
 *
 * 原則 `/practice/<slug>` だが、昇級試験のように別の URL 名前空間に置く
 * 練習はレジストリの `basePath` が上書きする。パスを直に組み立てず
 * 必ずここを通すこと（play / result は `practicePlayHref` 等を使う）。
 */
export function practiceHref(slug: PracticeMenuSlug, variant?: string): string {
  const { basePath } = practiceMenuBySlug(slug);
  // バリアントを渡されたときだけ付ける（説明ページはバリアント無しでも開ける。
  // 選択パネルが URL のバリアントを初期選択にする）
  return variant === undefined
    ? basePath
    : `${basePath}${variantQuery(slug, variant)}`;
}

/** 練習一覧のパス */
export const PRACTICE_PATH = "/practice";

/** レッスン一覧（教本の目次）のパス */
export const LESSONS_PATH = "/lessons";

/**
 * 練習一覧・レッスンの目次を級で絞るクエリパラメータ名
 * 級絞り込みパラメータ
 *
 * 値は級の slug。練習一覧（web は `PracticeFilter`、モバイルは練習タブ）と
 * レッスンの目次（web は `lessons/(index)/page.tsx`、モバイルはレッスンタブ）が
 * 同じ名前・同じ値で読む。web の練習一覧はサーバーでは読まない
 * （`searchParams` を読むとルートが動的になり、初回表示が `loading.tsx` の
 * スケルトンを経由する）。
 */
export const RANK_PARAM = "rank";

/**
 * その級で絞った練習一覧のパス
 * 級別練習一覧パス
 *
 * 道場の行程・ホームの「次にやること」・昇級試験の説明の「この級の練習」が開く。
 * web の分野の絞り込みを含む形は `practiceListHref`（web 固有）。
 */
export function practiceListHrefForRank(slug: RankSlug): string {
  return `${PRACTICE_PATH}?${RANK_PARAM}=${slug}`;
}

/**
 * レッスンの目次のパス。級を渡すとその級の前提レッスンだけに絞った目次を開く
 * レッスン目次パス
 *
 * @param rank 絞る級。省略すると全レッスン
 */
export function lessonsListHref(rank?: RankSlug): string {
  if (rank === undefined) return LESSONS_PATH;
  return `${LESSONS_PATH}?${RANK_PARAM}=${rank}`;
}

/**
 * 級の進み具合の段から、その段の一覧へのパスを返す
 * 段の行き先パス
 *
 * 学ぶはその級で絞ったレッスンの目次、練習するはその級で絞った練習一覧、
 * 試験は試験の説明ページ。web の道場・ホームとモバイルの同じ画面が、同じ段から
 * 同じ一覧を開くためにここに置く。
 *
 * 学ぶは以前、全レッスンの目次のその級の最初のレッスンの位置へ着地させて
 * いたが、「3 / 5」を押して開いた先に他の級のレッスンまで同じ重さで並び、
 * どれが 5 件なのかが分からなかった。練習するとそろえて級で絞り、全体へは
 * 絞った目次の下のリンクから抜ける。
 *
 * 行程の型は `journey/` から型だけを読む（`journey/journey-step.ts` がこの
 * ファイルを読むので、値の import にすると読み込みが循環する）。
 *
 * @param stage - 行き先を引く段
 * @param journey - その段を持つ級の行程
 */
export function journeyStageHref(
  stage: JourneyStage,
  journey: RankJourney,
): string {
  switch (stage) {
    case "learn":
      return lessonsListHref(journey.rank.slug);
    case "practice":
      return practiceListHrefForRank(journey.rank.slug);
    case "exam":
      return practiceHref(journey.exam.slug);
  }
}

/** お知らせ一覧のパス */
export const ANNOUNCEMENTS_PATH = "/announcements";

/**
 * お知らせ 1 件のパス
 * お知らせパス
 *
 * @param slug - お知らせの slug
 */
export function announcementHref(slug: string): string {
  return `${ANNOUNCEMENTS_PATH}/${encodeURIComponent(slug)}`;
}

/** 設定のパス */
export const PREFERENCES_PATH = "/preferences";

/**
 * 役の並び順のパス（設定の子ページ）
 *
 * 項目が多く設定ページ本体には収まらないため、別ページにしている。
 */
export const YAKU_ORDER_PATH = "/preferences/yaku-order";

/** 早見表（点数表・役一覧・用語集の入口）のパス */
export const REFERENCE_PATH = "/reference";

/** 役一覧（早見表）のパス */
export const REFERENCE_YAKU_PATH = "/reference/yaku";

/** 道場（黒帯への道の全行程）のパス */
export const DOJO_PATH = "/dojo";

/**
 * 段級位の詳細ページの親パス
 *
 * この URL 自体にページは無い（以前あった段級位一覧は道場（{@link DOJO_PATH}）
 * に吸収され、`/dojo/ranks` は `/dojo` へリダイレクトする）。詳細ページの
 * パスを組み立てる土台としてだけ残している。
 */
export const RANKS_PATH = "/dojo/ranks";

/**
 * 段級位の詳細ページのパス
 * 段級位詳細パス
 *
 * 道場・練習カードの段級位ピル・sitemap がそれぞれ文字列を組み立てると、
 * ルートを変えたときに追随漏れが出るため、組み立てをここに閉じる。
 *
 * @param slug 段級位スラッグ
 */
export function rankHref(slug: RankSlug): string {
  return `${RANKS_PATH}/${slug}`;
}

/**
 * 練習のプレイページのパス
 * プレイページパス
 *
 * バリアントを持つ練習は `?variant=` を付ける（省略時はその練習の既定）。
 * 持たない練習では `variant` を渡しても付かない。三麻のルールを渡すと
 * `?table=` を付ける（{@link practiceConditionQuery}）。省略は四麻。
 */
export function practicePlayHref(
  slug: PracticeMenuSlug,
  variant?: string,
  sanmaRule?: SanmaRuleId,
): string {
  return `${practiceHref(slug)}/play${practiceConditionQuery(slug, variant ?? DEFAULT_VARIANT, sanmaRule)}`;
}

/** 練習のトレーニングページのパス（出題条件の扱いは {@link practicePlayHref} と同じ） */
export function practiceTrainingHref(
  slug: PracticeMenuSlug,
  variant?: string,
  sanmaRule?: SanmaRuleId,
): string {
  return `${practiceHref(slug)}/training${practiceConditionQuery(slug, variant ?? DEFAULT_VARIANT, sanmaRule)}`;
}

/** マイレコード（チャレンジの成績）のパス */
export const MY_RECORD_PATH = "/mypage/challenges";

/**
 * マイレコードを、ある土俵（練習 × バリアント）を選んだ状態で開くパス
 * マイレコード土俵パス
 *
 * 練習の結果画面の「マイレコードで推移を見る」が使う。クエリの語彙は
 * `menu`（menuType）と `variant`（`my-record/requested-board.ts` が読む）。
 * マイレコードは四麻の土俵だけを並べるので、三麻の結果からは張らない。
 */
export function myRecordHref(board: PracticeBoard): string {
  const params = new URLSearchParams({
    menu: board.menuType,
    variant: board.variant,
  });
  return `${MY_RECORD_PATH}?${params.toString()}`;
}

/**
 * マイレコードを、ある練習と期間を選んだ状態で開くパス
 * マイレコード練習パス
 *
 * マイページのアクティビティの内訳の行が使う。経験値は練習ごとにしか集計しない
 * のでバリアントを持たず、土俵は練習の記録のある最初のものになる
 * （`selectRecordBoard`）。`period` を省くとマイレコードの既定（今週）で開く。
 */
export function myRecordPracticeHref(
  menuType: PracticeMenuType,
  period?: DatePeriod,
): string {
  const params = new URLSearchParams({ menu: menuType });
  if (period !== undefined) params.set("period", period);
  return `${MY_RECORD_PATH}?${params.toString()}`;
}

/** ランキング（土俵の一覧）のパス */
export const LEADERBOARD_PATH = "/leaderboard";

/** 練習の結果ページのパス */
export function practiceResultHref(slug: PracticeMenuSlug): string {
  return `${practiceHref(slug)}/result`;
}

/**
 * 記録を取らない和了形の点数計算（`/practice/agari-score`）のパス。
 *
 * チャレンジではなく無限に解ける訓練なので `PRACTICE_MENU_REGISTRY` にも
 * カタログにも載らない。練習一覧のバナーとダッシュボードのフォールバックが参照する。
 */
export const AGARI_SCORE_PRACTICE_HREF = "/practice/agari-score";

/**
 * 記録を取らない聴牌形の点数計算（`/practice/tenpai-score`）のパス。
 *
 * 和了形の点数計算と同じく無限に解ける訓練で、レジストリにもカタログにも載らない。
 * 練習一覧のバナーが参照する。
 */
export const TENPAI_SCORE_PRACTICE_HREF = "/practice/tenpai-score";

/**
 * 本日の問題（`/daily-problem`）のパス
 *
 * 全員に同じ和了形の点数計算 1 問を 1 日（JST）1 問出す画面。チャレンジでも
 * トレーニングでもレッスンでもないので、練習（`/practice`）の下に置かない。
 */
export const DAILY_PROBLEM_HREF = "/daily-problem";

/**
 * 三麻の本日の問題（`/daily-problem/sanma`）のパス
 *
 * 四麻と三麻は別々の 1 問なので、URL も分ける。利用者の四麻 / 三麻のモードでは
 * どちらを開くかを決めない（同じ URL が人によって別の問題を指さない）。クエリでは
 * なくパスにするのは、アプリのルートとディープリンク、web の公開状態の表
 * （どちらもパスで決まる）にそのまま載せるため。
 */
export const SANMA_DAILY_PROBLEM_HREF = `${DAILY_PROBLEM_HREF}/sanma`;

/** その形式の本日の問題のパス */
export function dailyProblemHref(tableFormat: TableFormat): string {
  return tableFormat === "sanma"
    ? SANMA_DAILY_PROBLEM_HREF
    : DAILY_PROBLEM_HREF;
}

/**
 * 購入状況（プランの状態と購入履歴）のパス
 *
 * web は購入状況のページ、アプリはプラン画面（状態・購入・復元・購入履歴）。
 */
export const MYPAGE_PLAN_PATH = "/mypage/plan";

/**
 * 通知の一覧のパス
 * 通知一覧パス
 *
 * web はヘッダーのベルとマイページの「通知」から、アプリはホームの
 * ヘッダーのベルから開く。
 */
export const MYPAGE_NOTIFICATIONS_PATH = "/mypage/notifications";

/**
 * 苦手な役（役の解答の記録から、見落としや誤選択の多い役を挙げるページ）のパス
 * 苦手な役パス
 *
 * web もアプリもマイページの「苦手な役」の行から開く。
 */
export const MYPAGE_WEAK_YAKU_PATH = "/mypage/weak-yaku";

/**
 * マイページ（設定・アカウントの入口）のパス
 * マイページパス
 */
export const MYPAGE_PATH = "/mypage";

/**
 * アカウント（メール・パスワード・退会の入口）のパス
 * アカウント画面パス
 */
export const MYPAGE_ACCOUNT_PATH = "/mypage/account";

/**
 * アカウント削除（退会）のパス
 * アカウント削除パス
 */
export const MYPAGE_ACCOUNT_DELETE_PATH = "/mypage/account/delete";

/**
 * ユーザー名の設定のパス
 * ユーザー名設定パス
 *
 * 登録直後でユーザー名が未設定の利用者（仮登録）を送り込む先。
 */
export const SETUP_USERNAME_PATH = "/mypage/setup-username";
