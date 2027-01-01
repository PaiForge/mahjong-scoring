import { AD_KINDS } from "@mahjong-scoring/features/ads/native-ad";
import { MOBILE_APP_PLATFORMS } from "@mahjong-scoring/features/app-version/mobile-api";
import { PurchaseKind } from "@mahjong-scoring/features/billing/plans";
import { PurchaseProvider } from "@mahjong-scoring/features/billing/provider";
import type { ChallengeState } from "@mahjong-scoring/features/challenge/types";
import type {
  DailyAnswerClient,
  SubmittedDailyAnswer,
} from "@mahjong-scoring/features/daily-problem/answer-detail";
import type { DailyAnswerSnapshot } from "@mahjong-scoring/features/daily-problem/answer-snapshot";
import { PROBLEM_PUBLIC_ID_LENGTH } from "@mahjong-scoring/features/practice/problem-permalink";
import { PROBLEM_FACET_ERRORS } from "@mahjong-scoring/features/problem-facets/errors";
import {
  PROBLEM_REPORT_CONTEXTS,
  PROBLEM_REPORT_REASONS,
} from "@mahjong-scoring/features/problem-reports/problem-report";
// index ではなく型と定数だけのモジュールを読む。drizzle-kit はこのファイルを
// CommonJS で読み込み、core の index が引く ESM 専用のライブラリを解決できない
import {
  ARCHIVE_KINDS,
  ARCHIVE_REBUILD_ERRORS,
  type PracticeProblemArchiveRequest,
} from "@mahjong-scoring/core/problem/archive/types";
import type { TableFormat } from "@mahjong-scoring/core/rules/sanma";
import { ScoreLevel } from "@mahjong-scoring/core/core/score-level";
import {
  FIELD_JUDGEMENTS,
  type FieldJudgement,
} from "@mahjong-scoring/core/problem/score/field-judgement";
import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { AMAZON_NETWORK } from "../ads/amazon";
import { AD_PLATFORMS } from "../ads/registry";
import { AppleEnvironment, GoogleEnvironment } from "../billing/environment";
import {
  TERMS_ACCEPTANCE_METHODS,
  TERMS_ACCEPTANCE_PLATFORMS,
} from "../legal/terms";
import {
  PRACTICE_PROBLEM_ROW_SOURCES,
  PRACTICE_PROBLEM_SOURCES,
} from "../practice-problems/source";
import type { ProblemReportSnapshot } from "../problem-reports/snapshot";
import {
  PROBLEM_REPORT_STATUSES,
  ProblemReportStatus,
} from "../problem-reports/status";
import { REPORT_STATUSES, ReportStatus } from "../report-status";

/**
 * CHECK の `IN (...)` に並べる値のリスト
 * CHECK値リスト
 *
 * 値の集合を TS の定数と DB の CHECK で二重に書かないため、定数から組み立てる。
 * 定数に値を足すと `drizzle-kit generate` が CHECK の差し替えを出す。値はコードの
 * 定数（利用者の入力ではない）なので、そのまま SQL に埋め込む。
 */
function sqlInList(values: readonly string[]): SQL {
  return sql.raw(values.map((value) => `'${value}'`).join(", "));
}

/**
 * 行の作成日時の列（`created_at`。挿入時に DB の現在時刻が入る）
 * 作成日時列
 *
 * 同じ定義を表ごとに書かないための組み立て。`updated_at` と違い更新側は触らない。
 */
function createdAtColumn() {
  return timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
}

/**
 * 行の更新日時の列（`updated_at`。挿入時に DB の現在時刻が入る）
 * 更新日時列
 *
 * DB は更新時に自動では書き換えない。行を更新する側が `updatedAt: new Date()` を
 * `set` に含める。
 */
function updatedAtColumn() {
  return timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();
}

/** プロフィール */
export const profiles = pgTable("profiles", {
  /** auth.users(id) への外部キー（Supabase SQL で定義） */
  id: uuid("id").primaryKey(),
  /** ユーザーが決めるID（不変・ユニーク） */
  username: varchar("username", { length: 255 }).unique().notNull(),
  /** 表示名（変更可能） */
  displayName: varchar("display_name", { length: 255 }),
  /** アバターURL（avatars バケットの公開URL。ランキング等で表示） */
  avatarUrl: varchar("avatar_url", { length: 1024 }),
  /** 自己紹介 */
  bio: text("bio"),
  /** X(旧Twitter) ユーザー名（先頭 @ は除いて保存） */
  xUsername: varchar("x_username", { length: 15 }),
  /** Instagram ユーザー名（先頭 @ は除いて保存） */
  instagramUsername: varchar("instagram_username", { length: 30 }),
  /** YouTube ハンドル（先頭 @ は除いて保存） */
  youtubeHandle: varchar("youtube_handle", { length: 30 }),
  /**
   * ランキング非表示（本人によるオプトアウト）
   *
   * @description
   * 設定ページ（`/preferences`）でユーザー自身が切り替える。true の間、
   * ランキングの母集団から外れ、一覧にも自分の順位行にも出なくなる。
   *
   * @design 「これから出ない」スイッチであって記録の削除ではない
   * 成績（`challenge_results` / `challenge_best_scores`）はそのまま残り、
   * オフに戻せば順位も戻る。設定画面の説明文もそう書いてある。
   *
   * @design 絞り込みは母集団を組み立てる層で行う
   * 順位は「並べた結果の何行目か」で決まるため、表示クエリだけで隠すと
   * 順位番号に欠番が出る。`leaderboard-visibility.ts` の述語を
   * ランキングの母集団（一覧・件数・ROW_NUMBER の入力）すべてに通す。
   *
   * インデックスは張らない。選択性の低い boolean で、常に索引済みの
   * menu_type / leaderboard_key の絞り込みと同時に評価されるため。
   */
  hiddenFromLeaderboard: boolean("hidden_from_leaderboard")
    .notNull()
    .default(false),
  /** BAN日時 */
  bannedAt: timestamp("banned_at", { withTimezone: true }),
  /** ソフトデリート日時 */
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  /** 作成日時 */
  createdAt: createdAtColumn(),
  /** 更新日時 */
  updatedAt: updatedAtColumn(),
});

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;

/** アプリ内ロール */
export const appRoleEnum = pgEnum("app_role", ["admin", "user"]);

/** ユーザーロール */
export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** ロール */
    role: appRoleEnum("role").notNull().default("user"),
    /** 作成日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [unique("uq_user_role").on(table.userId, table.role)],
);

export type UserRole = typeof userRoles.$inferSelect;
export type NewUserRole = typeof userRoles.$inferInsert;

/**
 * チャレンジの成績を表す共通カラム
 * 成績カラム
 *
 * `challenge_best_scores` は `challenge_results` から再構築できる関係にあり、
 * 両テーブルは同じ成績タプルを持つ。片方だけ長さや既定値を変えると静かに
 * 壊れるため定義を1箇所にする。呼び出しごとに新しいビルダーを返す。
 */
function scoreTupleColumns() {
  return {
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** 練習種別 */
    menuType: varchar("menu_type", { length: 30 }).notNull(),
    /** ランキングセグメントキー */
    leaderboardKey: varchar("leaderboard_key", { length: 20 }).notNull(),
    /** 対局の形式（四麻 / 三麻）。土俵の一部（`challenge_results` の TSDoc） */
    tableFormat: varchar("table_format", { length: 10 })
      .$type<TableFormat>()
      .notNull()
      .default("yonma"),
    /** 正答数 */
    score: integer("score").notNull(),
    /** 誤答数 */
    incorrectAnswers: integer("incorrect_answers").notNull().default(0),
    /** 経過時間（秒） */
    timeTaken: integer("time_taken").notNull(),
  };
}

/**
 * チャレンジ結果 — チャレンジ1回ごとの全記録
 *
 * @description
 * チャレンジモードの完了時に1行挿入される追記専用テーブル。
 * 週間・月間ランキングは `created_at` でフィルタし `DISTINCT ON` で
 * 各ユーザーの最高スコアを抽出する。全期間ランキングは
 * `challenge_best_scores` を参照する。
 *
 * @design 2テーブル構成（Monkeytype 方式）
 *
 * - `challenge_results`: 全結果の追記ログ（INSERT のみ）。
 *   期間ランキングおよびユーザー履歴に使用。
 * - `challenge_best_scores`: ユーザー/練習/キーごとの
 *   全期間ベストを UPSERT で管理。
 *
 * @design menuType — 練習種別
 *
 * 値は `@mahjong-scoring/features` の `PRACTICE_MENU_REGISTRY` の `menuType`。
 * ここに書き写さない（練習を足すたびに食い違う）。昇級試験の menuType は
 * レジストリにあるが記録を残さないため、このテーブルには入らない。
 * レジストリに載らない無限訓練（`practice/agari-score` / `practice/tenpai-score`）も
 * 記録対象外。
 *
 * @design leaderboardKey — ランキングセグメントキー
 *
 * 練習内でランキングを細分化するためのキー。出題設定のバリアントで、
 * 値はレジストリの `variants`（設定を持たない練習は `DEFAULT_VARIANT`）。
 *
 * @design tableFormat — 対局の形式（四麻 / 三麻）
 *
 * 土俵は (menuType, leaderboardKey, tableFormat) の組。三麻はツモの支払いも
 * ドラの数も違う別の種目なので、四麻と順位・自己ベスト・推移を混ぜない。
 * 記録を読むクエリはこの列で必ず絞る（形式を取り違えると、四麻の画面と段級位の
 * 行程に三麻の記録が混ざる）。例外は管理画面の件数と、退会の削除だけ。
 *
 * `leaderboard_key` の接頭辞（`sanma_all` 等）にせず列にしたのは、キーが
 * レジストリのバリアント・URL・辞書キーと同じ文字列である決まりを崩さないため。
 * 値は形式だけで、三麻のルール（天鳳 / 雀魂）は区別しない — 正解の割れる手を
 * 三麻のチャレンジに出さないので、ルールで難しさが変わらず、練習ごとの土俵は
 * 1 つで足りる（`packages/features/src/challenge/rule-boundary.ts`）。
 *
 * 既定値が四麻なのは、列の無かった頃の記録も、列を知らない古い版のコードが
 * デプロイの途中で入れる記録も、すべて四麻だから。
 *
 * @design ランキング基準: score DESC, incorrectAnswers ASC, timeTaken ASC
 *
 * 3段階の順位決定: スコアが高い順 → ミスが少ない順 → 時間が短い順。
 *
 * @design 管理者が取り除いた記録は論理削除（`deleted_at`）
 *
 * 不正な記録は管理画面（`/admin/challenge-results`）から理由を添えて取り除く。
 * 行は消さずに `deleted_at` を入れ、読む側はすべて `liveChallengeResult()`
 * （`challenge-results-visibility.ts`）を通して取り除いた行を見せない。
 * 消さないのは、取り除いた記録を管理画面で見返せるようにするため（何を
 * 取り除いたかは監査ログにも残る）。退会の削除は従来どおり物理削除。
 */
export const challengeResults = pgTable(
  "challenge_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...scoreTupleColumns(),
    /** 作成日時 */
    createdAt: createdAtColumn(),
    /** 管理者が取り除いた日時。NULL は有効な記録 */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_cr_period_ranking").on(
      table.menuType,
      table.leaderboardKey,
      table.tableFormat,
      table.createdAt,
      table.score,
      table.incorrectAnswers,
      table.timeTaken,
    ),
    index("idx_cr_user").on(table.userId, table.menuType),
  ],
);

export type ChallengeResult = typeof challengeResults.$inferSelect;
export type NewChallengeResult = typeof challengeResults.$inferInsert;

/**
 * チャレンジベストスコア — ユーザー/練習/キーごとの全期間ベスト
 *
 * @description
 * (userId, menuType, leaderboardKey, tableFormat) の組み合わせごとに1行を保持し、
 * 全期間のベストスコアを表す。チャレンジ完了時に UPSERT で更新:
 * 新結果がタプル比較 `(score, -incorrect_answers, -time_taken)` で
 * 既存より良い場合のみ更新する。
 *
 * @design challenge_results から再構築可能
 *
 * このテーブルはマテリアライズドキャッシュ。データ修正が必要な場合、
 * `challenge_results` から `DISTINCT ON` で再計算できる。
 *
 * @design 主キーは 4 列で、張り替えは 2 回のデプロイに分けた
 *
 * 形式の列を足す前の主キーは 3 列だった。本番のマイグレーションはビルド中に走り、
 * その間は古い版のコードが動いているので、列を足すのと同時に主キーを張り替えると、
 * 古い UPSERT の `ON CONFLICT (user_id, menu_type, leaderboard_key)` に合う一意制約が
 * 無くなり、成績の確定がすべて失敗する。そのため先に 4 列の一意索引を足して
 * UPSERT の衝突対象を移した版を出し、それが動いてから主キーを張り替えた。
 * 主キーの列を次に変えるときも同じ順で分ける。
 */
export const challengeBestScores = pgTable(
  "challenge_best_scores",
  {
    ...scoreTupleColumns(),
    /** ベスト達成日時 */
    achievedAt: timestamp("achieved_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    /** 更新日時 */
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    primaryKey({
      // 列名を並べた既定の名前は Postgres の上限（63 字）を超えて切り詰められる
      name: "challenge_best_scores_pk",
      columns: [
        table.userId,
        table.menuType,
        table.leaderboardKey,
        table.tableFormat,
      ],
    }),
    index("idx_cbs_ranking").on(
      table.menuType,
      table.leaderboardKey,
      table.tableFormat,
      table.score,
      table.incorrectAnswers,
      table.timeTaken,
    ),
  ],
);

export type ChallengeBestScore = typeof challengeBestScores.$inferSelect;
export type NewChallengeBestScore = typeof challengeBestScores.$inferInsert;

/**
 * 管理者の操作の記録（管理画面の「監査ログ」）
 * 監査ログ
 *
 * @description
 * 管理画面の Server Action が行った操作を、誰が（`actor_id`）・どこから
 * （`ip_address`）・何に（`target_type` + `target_id` / `target_key`）・何を
 * （`action` + `metadata`）の形で残す。表の名前の「モデレーション」は、
 * 利用者を対象にした操作（BAN・通報への対応・特典の付与と取り消し。
 * `admin/users/_lib/moderation.ts` の `ModerationActionKind`）を指す下位概念で、
 * 広告・お知らせ・トラッキング ID への操作（`admin/_lib/content-action.ts` の
 * `ContentActionKind`）も同じ表に積む。1 つの表にするのは、管理者の操作を
 * 1 本の時系列で読むため。
 *
 * 記録されるのは管理画面の操作だけ。シード（`scripts/seed/`・`scripts/dev-seed/`）と
 * SQL での直接の書き込みは載らない。
 *
 * @design 対象は `target_id` か `target_key` のどちらか 1 つ
 * 利用者が対象なら `target_id`（auth.users への FK。RESTRICT。Supabase SQL で定義）、
 * それ以外は `target_key`（広告の uuid・既定ロケールの題・`amazon_jp:web` 等の
 * 文字列）。どちらを持つかは `target_type` で決まり、CHECK で両立を弾く。
 * `target_key` に FK を張らないのは、お知らせが物理削除される（消した記録を
 * 残すために行を消させない、は本末転倒）ため。広告は消さない（`ad_creatives`
 * の TSDoc）が、同じ規則で扱う。
 *
 * @design 記録は操作と同じトランザクション
 * 記録が書けなければ操作も失敗にする（利用者の行動を fire-and-forget で残す
 * `user_activity_log` とは逆）。復旧の手がかり（消したお知らせの本文・
 * 書き換える前のトラッキング ID）がここにしか残らないため。
 */
export const moderationActions = pgTable(
  "moderation_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 操作を実行した管理者の auth.users(id)（FK は Supabase SQL で定義。RESTRICT） */
    actorId: uuid("actor_id").notNull(),
    /** 操作の種類（`ModerationActionKind` / `ContentActionKind` の値） */
    action: varchar("action", { length: 50 }).notNull(),
    /** 対象の種別（`user` / `ContentActionTargetType` の値） */
    targetType: varchar("target_type", { length: 50 }).notNull(),
    /** 対象が利用者のときの auth.users(id)。それ以外は NULL */
    targetId: uuid("target_id"),
    /** 対象が利用者でないときの鍵。利用者のときは NULL */
    targetKey: text("target_key"),
    /** 操作の理由（利用者への操作では必須。それ以外は無い） */
    reason: text("reason"),
    /** 操作の付随情報（変更前後の値など。形は種類ごとに記録する側が決める） */
    metadata: jsonb("metadata").default({}).$type<Record<string, unknown>>(),
    /** 操作元の IP アドレス */
    ipAddress: varchar("ip_address", { length: 45 }),
    /** 作成日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_ma_actor").on(table.actorId),
    index("idx_ma_target").on(table.targetType, table.targetId),
    index("idx_ma_target_key").on(table.targetType, table.targetKey),
    index("idx_ma_action").on(table.action),
    index("idx_ma_created_at").on(table.createdAt),
    check(
      "moderation_actions_chk_target",
      sql`(${table.targetType} = 'user') = (${table.targetId} IS NOT NULL) AND (${table.targetId} IS NOT NULL) <> (${table.targetKey} IS NOT NULL)`,
    ),
  ],
);

export type ModerationAction = typeof moderationActions.$inferSelect;
export type NewModerationAction = typeof moderationActions.$inferInsert;

/**
 * ユーザーのブロック
 *
 * @description
 * 「この人を自分の画面に出さない」という本人の設定。ブロックした本人が見る
 * ランキングと公開プロフィールからだけ相手を消す一方向の関係で、相手には
 * 知らせず、相手からの見え方も変えない（DM のような双方向のやり取りが
 * 無いため）。他の利用者を見せるのは web だけなので、ブロックも web だけに
 * ある（iOS アプリは他の利用者を見せない。`apps/mobile/CLAUDE.md`）。
 *
 * @design ランキングの順位は詰めない
 * ランキングは全員で共有するキャッシュ（土俵 × 期間 × ページ）から引き、
 * ブロックした人の行は閲覧者ごとに後から取り除く（`lib/blocks/blocks.ts`）。
 * 順位は「1, 2, 4」のように飛ぶが、閲覧者ごとに順位を数え直すとキャッシュが
 * 効かなくなり、自分の順位も他の人が見るものとずれるため。
 *
 * 退会すると、ブロックした側・された側のどちらの行も消す
 * （`lib/users/delete-account.ts`）。
 */
export const userBlocks = pgTable(
  "user_blocks",
  {
    /** ブロックした人の auth.users(id)（Supabase SQL で FK を定義） */
    blockerId: uuid("blocker_id").notNull(),
    /** ブロックされた人の auth.users(id)（Supabase SQL で FK を定義） */
    blockedId: uuid("blocked_id").notNull(),
    /** ブロックした日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    // 退会で「ブロックされた側」の行を消すときに引く
    index("idx_user_blocks_blocked").on(table.blockedId),
    check(
      "user_blocks_not_self",
      sql`${table.blockerId} <> ${table.blockedId}`,
    ),
  ],
);

export type UserBlock = typeof userBlocks.$inferSelect;

/**
 * 通報した時点の相手のプロフィール
 *
 * 通報のあとで本人が書き換えても、管理者が「何が通報されたか」を読めるように
 * 残す。アバターは URL だけで、同じ URL に上書きされた画像は今のものが見える。
 */
export interface ReportedProfileSnapshot {
  readonly username: string;
  readonly displayName: string | null;
  readonly bio: string | null;
  readonly avatarUrl: string | null;
  readonly xUsername: string | null;
  readonly instagramUsername: string | null;
  readonly youtubeHandle: string | null;
}

/**
 * 利用者による通報
 *
 * @description
 * web の公開プロフィールから「この人のプロフィールや振る舞いが不適切」と
 * 運営者に知らせたもの。利用規約で「24 時間以内に確認する」と約束している
 * （iOS アプリは他の利用者を見せないので、通報の入口も web だけ）。届くと運営者へ
 * メールで知らせ（`lib/reports/notify.ts`）、管理画面（`/admin/reports`）で
 * BAN・プロフィールの削除・対応不要のいずれかで閉じる。管理者の操作は
 * `moderation_actions` にも残す。
 *
 * - `status` — `open`（未対応）/ `resolved`（対応した）/ `dismissed`（対応不要）
 * - 同じ人への未対応の通報は 1 人 1 件（部分ユニーク）。重ねて押しても行を
 *   増やさず成功を返す（何度も押させてメールを増やさない）
 * - 退会はソフトデリートで auth.users を残すので、通報した人・された人が
 *   退会しても行は残る（利用規約の「通報の記録は保持する」）
 */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 通報した人の auth.users(id)（Supabase SQL で FK を定義） */
    reporterId: uuid("reporter_id"),
    /** 通報された人の auth.users(id)（Supabase SQL で FK を定義） */
    targetUserId: uuid("target_user_id").notNull(),
    /** 理由（features の `reports/report.ts` の `REPORT_REASONS`） */
    reason: varchar("reason", { length: 30 }).notNull(),
    /** 詳細（任意。「その他」では必須） */
    detail: text("detail"),
    /** 通報した時点の相手のプロフィール */
    snapshot: jsonb("snapshot").notNull().$type<ReportedProfileSnapshot>(),
    /** 対応の状態 */
    status: varchar("status", { length: 20 })
      .notNull()
      .default(ReportStatus.Open),
    /** 閉じた管理者の auth.users(id) */
    resolvedBy: uuid("resolved_by"),
    /** 閉じた日時 */
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    /** 通報した日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_reports_status_created").on(table.status, table.createdAt),
    index("idx_reports_target").on(table.targetUserId),
    uniqueIndex("uq_reports_open_per_reporter")
      .on(table.reporterId, table.targetUserId)
      .where(sql`${table.status} = ${sqlInList([ReportStatus.Open])}`),
    check(
      "reports_status_values",
      sql`${table.status} IN (${sqlInList(REPORT_STATUSES)})`,
    ),
  ],
);

export type Report = typeof reports.$inferSelect;

/**
 * ユーザーアクティビティログ — ユーザー行動の記録
 *
 * @description
 * ログイン・ログアウト・パスワード変更などのユーザー行動を
 * fire-and-forget で記録するテーブル。
 */
export const userActivityLog = pgTable(
  "user_activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 行動したユーザーの auth.users(id) */
    userId: uuid("user_id").notNull(),
    /** 行動の種類（例: login, logout, change_password） */
    action: varchar("action", { length: 50 }).notNull(),
    /** 対象のエンティティ種別（任意） */
    targetType: varchar("target_type", { length: 50 }),
    /** 対象エンティティの ID（任意） */
    targetId: uuid("target_id"),
    /** 追加メタデータ */
    metadata: jsonb("metadata").default({}).$type<Record<string, unknown>>(),
    /** 作成日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_ual_user").on(table.userId),
    index("idx_ual_action").on(table.action),
    index("idx_ual_target").on(table.targetType, table.targetId),
    index("idx_ual_created_at").on(table.createdAt),
  ],
);

export type UserActivityLog = typeof userActivityLog.$inferSelect;
export type NewUserActivityLog = typeof userActivityLog.$inferInsert;

/**
 * EXP イベント — 経験値付与の追記専用ログ
 *
 * @description
 * ユーザーに経験値が付与されるたびに 1 行 INSERT される追記専用テーブル。
 * 冪等性は `(source, source_id)` の partial unique index で担保する
 * （`source_id IS NOT NULL` のみ）。これにより同じチャレンジ結果に対する
 * 重複付与（再送・リロード等）を防ぐ。
 *
 * @design source / source_id — 付与根拠の追跡
 *
 * - `source`: 付与イベントの種類（例: `'challenge_result'`）
 * - `source_id`: 対応する `challenge_results.id` 等の UUID
 * - `menu_type`: 練習種別（`challenge_result` の場合）
 * - `metadata`: 計算内訳（score, incorrectAnswers, baseExp, 倍率 等）
 */
export const expEvents = pgTable(
  "exp_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** 付与イベントの種類（例: 'challenge_result'） */
    source: varchar("source", { length: 50 }).notNull(),
    /** 付与根拠となる行の ID（冪等キーとしても機能する） */
    sourceId: uuid("source_id"),
    /** 練習種別 */
    menuType: varchar("menu_type", { length: 30 }),
    /** 付与された EXP */
    amount: integer("amount").notNull(),
    /** 計算内訳などの補助メタデータ */
    metadata: jsonb("metadata").default({}).$type<Record<string, unknown>>(),
    /** 作成日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_exp_events_user_created").on(table.userId, table.createdAt),
    index("idx_exp_events_source").on(table.source, table.sourceId),
    // 冪等キー: 同じ (source, source_id) ペアでの二重付与を防ぐ partial unique index。
    // source_id は将来の用途（デイリーログインボーナス等）で NULL になりうるため
    // 部分インデックスで「source_id IS NOT NULL」に限定する。
    // この partial predicate は `grantChallengeExp` の `onConflictDoNothing` の
    // `where` 句と必ず一致させる必要がある（Postgres の ON CONFLICT 推論の制約）。
    uniqueIndex("uq_exp_events_source_pair")
      .on(table.source, table.sourceId)
      .where(sql`source_id IS NOT NULL`),
  ],
);

export type ExpEvent = typeof expEvents.$inferSelect;
export type NewExpEvent = typeof expEvents.$inferInsert;

/**
 * ユーザー累計 EXP — マテリアライズドキャッシュ
 *
 * @description
 * `(user_id)` ごとの累計 EXP を保持するキャッシュテーブル。
 * `exp_events` からの `SUM(amount)` で再構築可能。
 * 付与時は INSERT ... ON CONFLICT DO UPDATE で累積加算する。
 */
export const userExp = pgTable(
  "user_exp",
  {
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").primaryKey(),
    /** 累計 EXP */
    totalExp: integer("total_exp").notNull().default(0),
    /** 更新日時 */
    updatedAt: updatedAtColumn(),
  },
  (table) => [index("idx_user_exp_total").on(table.totalExp)],
);

export type UserExp = typeof userExp.$inferSelect;
export type NewUserExp = typeof userExp.$inferInsert;

/**
 * レッスン完了 — ユーザーごとのレッスン完了記録
 * レッスン完了
 *
 * @description
 * レッスン（= 教本の章、`/lessons/<slug>`）を終えると 1 行 INSERT される。
 * 確認問題を持つレッスンは問題を最後まで解いた時点で、持たないレッスンは
 * 章末の完了ボタンで記録され、どちらも同じ行の形。(user_id, lesson_slug) で
 * 1 ユニーク。レッスンの目次の完了の印・黒帯への道（features の `journey/`）の
 * 「学んだ」の印として読む。
 *
 * 正答数や所要時間は持たない。レッスンは記録を競う場ではなく、残すのは
 * 「終えた」という事実だけ。間違えた問題もその場で解説を読んで先へ進める
 * 設計なので、何問正解したかに意味を持たせない。取り消しの操作も無い。
 *
 * @design 以前の「読了」（`learn_chapter_reads`）はここへ畳んだ
 * 本人が押すだけの読了の印を章ごとに別に持っていたが、同じ章に 2 つの印が
 * あると行程がどちらで進むかを画面で断り続けることになるため、読了の行を
 * この表へ移してテーブルを落とした（`drizzle/*_merge_chapter_reads_into_lesson_completions.sql`）。
 *
 * @design lesson_slug を文字列キーとして保持し DB 側で enum 化しない
 * レッスン（章）の追加はコード側（features の `curriculum/registry.ts`）で
 * 完結させ、DB マイグレーションを不要にする。
 */
export const lessonCompletions = pgTable(
  "lesson_completions",
  {
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** レッスン（章）のスラッグ（features の `curriculum/registry.ts` で管理） */
    lessonSlug: varchar("lesson_slug", { length: 64 }).notNull(),
    /** 完了日時 */
    completedAt: timestamp("completed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.lessonSlug] }),
    index("idx_lesson_completions_user").on(table.userId),
    // lesson_slug の形式を制約: 先頭は英小文字、以降は英小文字・数字・ハイフン
    // (最長 64 文字)。features の `curriculum/registry.ts` の slug 命名規則に
    // 合わせ、任意文字列の INSERT を DB 層でも防ぐ二重防御
    check(
      "lesson_completions_lesson_slug_format",
      sql`${table.lessonSlug} ~ '^[a-z][a-z0-9-]{0,63}$'`,
    ),
  ],
);

export type LessonCompletion = typeof lessonCompletions.$inferSelect;
export type NewLessonCompletion = typeof lessonCompletions.$inferInsert;

/**
 * お知らせ — 運営からのアナウンス
 *
 * @description
 * 管理画面で作成・公開する運営アナウンス。公開ページ（/announcements）と
 * 詳細ページ（/announcements/[slug]）で表示する。本文は Markdown。
 *
 * @design slug + locale の多言語構成
 * 同一 slug に対しロケールごとの variant を許容し `uq(slug, locale)` で一意化する。
 * 現状 UI のロケールは ja 固定だが、将来の英語対応を見越してスキーマ側で
 * 多言語を表現できるようにしている。一覧/詳細クエリは要求ロケール →
 * DEFAULT_LOCALE → 任意の順で variant を選ぶ（_lib/queries.ts）。
 *
 * @design status — draft / published
 * 公開ページに出るのは status='published' の行のみ。published には
 * published_at が必須（バリデーションで担保）。pinned_at が新しい行を
 * 一覧の先頭に固定表示する。
 */
export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** URL スラッグ（ロケール間で共有） */
    slug: varchar("slug", { length: 255 }).notNull(),
    /** タイトル */
    title: varchar("title", { length: 255 }).notNull(),
    /** 本文（Markdown） */
    content: text("content").notNull(),
    /** ロケール（BCP 47） */
    locale: varchar("locale", { length: 10 }).notNull(),
    /** 公開状態（draft / published） */
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    /** ピン留め日時（新しいものを一覧先頭に固定） */
    pinnedAt: timestamp("pinned_at", { withTimezone: true }),
    /** 公開日時（published 時は必須） */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** 作成日時 */
    createdAt: createdAtColumn(),
    /** 更新日時 */
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    unique("uq_announcements_slug_locale").on(table.slug, table.locale),
    index("idx_announcements_status_published").on(
      table.status,
      table.publishedAt,
    ),
  ],
);

export type Announcement = typeof announcements.$inferSelect;
export type NewAnnouncement = typeof announcements.$inferInsert;

/**
 * 段級位の付与記録 — ユーザーが達成した段級位
 *
 * @description
 * 昇級判定（`lib/db/rank-evaluation.ts`）が要件達成を検出したときに
 * 1行挿入される追記専用テーブル。ランクの定義そのもの（要件・序列）は
 * DB に持たず、コードの features の `ranks/registry.ts` が正典。
 *
 * @design 主キー (user_id, rank_slug)
 *
 * 付与は `onConflictDoNothing` で冪等にする（判定は結果保存のたびに
 * 走るため、同じランクを二重に付与しない）。剥奪は想定しない。
 */
export const userRanks = pgTable(
  "user_ranks",
  {
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** 段級位スラッグ（features の `ranks/registry.ts` の slug） */
    rankSlug: varchar("rank_slug", { length: 30 }).notNull(),
    /** 付与日時 */
    grantedAt: timestamp("granted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.rankSlug] })],
);

export type UserRank = typeof userRanks.$inferSelect;
export type NewUserRank = typeof userRanks.$inferInsert;

/** サーバー採点用の挑戦。正解と時計を含むためクライアントからは読み書き禁止。 */
export const challengeAttempts = pgTable("challenge_attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  state: jsonb("state").$type<ChallengeState>().notNull(),
  consumed: boolean("consumed").notNull().default(false),
});

/**
 * ネイティブ広告の広告本体
 * 広告クリエイティブ
 *
 * @description
 * 自前で配信するネイティブ広告（Amazon アソシエイトのリンク等）。
 * スロット（掲載枠）と広告の形の対応は `lib/ads/registry.ts` が正典。
 * 文言（タイトル・説明）はロケールごとに {@link adCreativeTranslations} に持つ。
 *
 * @design slot は一意ではない
 * 1 スロットに有効な広告が複数あれば `sort_order` 順に回す。スロットの一覧は
 * コード側で増えるため CHECK を付けない（書き込みは registry で検証する）。
 * `kind` はスロットから導出して書き込む値で、管理者は選ばない。それでも
 * 保存するのは、下の CHECK が kind ごとの必須項目を検査するため
 * （CHECK からは registry を読めない）。
 *
 * @design 削除せず無効化する
 * 行の id は管理画面と各画面の描画をつなぐ唯一の識別子で、掲載の履歴を
 * 追うときにも使う。消すと過去の成果と突き合わせられなくなるため、削除の
 * 操作は持たず `is_active` を落とす。
 *
 * @design リンクは URL か ASIN のどちらか 1 つ
 * Amazon の商品は ASIN だけを持ち、リンクは表示のたびに ASIN と
 * トラッキング ID（{@link adNetworkSettings}）から組み立てる
 * （`lib/ads/amazon.ts`）。トラッキング ID は運用者個人の設定で、公開
 * リポジトリのシードや行に焼き込まないため。Amazon 以外の広告は `href` に
 * URL をそのまま持つ。
 *
 * @design 画像と代替テキストは対
 * `image_alt` は `image_path` と一緒にしか入らない。広告は絵文字（`icon`）・
 * 画像・手牌（`hand`）のどれかを必ず持つ — どれも無いカードは周りの練習
 * カード・行リンクと見た目が揃わず、広告だけが浮く。手牌はカード型だけが
 * 描く（行に帯を置く場所は無い）が、その区別は kind ごとの必須項目として
 * 管理画面の検証が持つ。
 */
export const adCreatives = pgTable(
  "ad_creatives",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 広告の形（`lib/ads/registry.ts` の `AdKind`） */
    kind: varchar("kind", { length: 50 }).notNull(),
    /** 掲載枠（`lib/ads/registry.ts` の `AdSlot`）。一意ではない */
    slot: varchar("slot", { length: 50 }).notNull(),
    /** 遷移先の URL。ASIN で指す広告は持たない */
    href: varchar("href", { length: 2048 }),
    /**
     * Amazon の商品の ASIN（書籍の ISBN-10 / Kindle 本の B0… 等）。リンクは
     * 表示時にトラッキング ID と組み立てる
     */
    asin: varchar("asin", { length: 10 }),
    /** 掲載中か。唯一のオン / オフ */
    isActive: boolean("is_active").notNull().default(false),
    /** スロット内の並び順（小さいほど先） */
    sortOrder: integer("sort_order").notNull().default(0),
    /** 絵文字。画像が無いときの見た目 */
    icon: varchar("icon", { length: 16 }),
    /** 画像の公開 URL（Storage の ad-creatives バケット） */
    imagePath: varchar("image_path", { length: 1024 }),
    /** 画像の代替テキスト */
    imageAlt: varchar("image_alt", { length: 255 }),
    /**
     * カードの帯に並べる手牌（Extended MPSZ 2.0 の純手牌）。練習カードの帯と同じ緑の面に
     * 牌を出す。表記で持つのは管理画面で読み書きできるようにするため
     */
    hand: varchar("hand", { length: 64 }),
    /** 作成日時 */
    createdAt: createdAtColumn(),
    /** 更新日時 */
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    index("idx_ad_creatives_slot_active").on(table.slot, table.isActive),
    check(
      "ad_creatives_chk_kind",
      sql`${table.kind} IN (${sqlInList(AD_KINDS)})`,
    ),
    check(
      "ad_creatives_chk_has_visual",
      sql`(${table.icon} IS NOT NULL AND ${table.icon} <> '') OR ${table.imagePath} IS NOT NULL OR ${table.hand} IS NOT NULL`,
    ),
    check(
      "ad_creatives_chk_image_alt_with_image",
      sql`${table.imageAlt} IS NULL OR ${table.imagePath} IS NOT NULL`,
    ),
    check(
      "ad_creatives_chk_one_link",
      sql`(${table.href} IS NULL) <> (${table.asin} IS NULL)`,
    ),
    check("ad_creatives_chk_asin", sql`${table.asin} ~ '^[A-Z0-9]{10}$'`),
  ],
);

export type AdCreative = typeof adCreatives.$inferSelect;
export type NewAdCreative = typeof adCreatives.$inferInsert;

/**
 * 広告ネットワークごとの設定（アフィリエイトのトラッキング ID）
 * 広告ネットワーク設定
 *
 * ASIN で指す広告（{@link adCreatives}）のリンクは、ここのトラッキング ID と
 * 組み立てる。行が無い（未設定）間は、ASIN の広告を画面に出さない —
 * トラッキング ID の無いリンクは成果に結び付かない。
 *
 * 運用者個人の設定なので、シードもコードも書かない。管理画面
 * （`/admin/ads`）でだけ設定する。
 *
 * @design プラットフォームごとに持つ
 * Amazon アソシエイトで成果を分ける単位はトラッキング ID だけで、サイト・
 * アプリの登録（サイト一覧）は成果を分けない。アプリと web の成果を分けたく
 * なったときに ID を差し替えるだけで済むよう、web とモバイルで別の行にする。
 * 分けない間は両方に同じ ID を入れる。片方が未設定なら、その側の ASIN の
 * 広告だけを出さない — もう片方の ID に落とすと、設定漏れのまま成果が
 * 混ざり、気付く手がかりが無い。
 */
export const adNetworkSettings = pgTable(
  "ad_network_settings",
  {
    /** ネットワーク（`lib/ads/amazon.ts` の `AMAZON_NETWORK`） */
    network: varchar("network", { length: 50 }).notNull(),
    /** 広告を描画する側（`lib/ads/registry.ts` の `AdPlatform`） */
    platform: varchar("platform", { length: 20 }).notNull().default("web"),
    /** トラッキング ID（Amazon アソシエイトの `tag=` の値） */
    trackingId: varchar("tracking_id", { length: 64 }).notNull(),
    /** 更新日時 */
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    primaryKey({ columns: [table.network, table.platform] }),
    check(
      "ad_network_settings_chk_network",
      sql`${table.network} IN (${sqlInList([AMAZON_NETWORK])})`,
    ),
    check(
      "ad_network_settings_chk_platform",
      sql`${table.platform} IN (${sqlInList(AD_PLATFORMS)})`,
    ),
  ],
);

/**
 * ネイティブ広告の文言（ロケールごと）
 * 広告文言
 *
 * @design 子テーブルにする
 * お知らせのように 1 ロケール 1 行にしないのは、1 つの広告のロケール違いは
 * 同じ広告だから。遷移先・掲載状態・並び順・id を共有し、行を分けると
 * 1 つの広告が 2 つに見える。
 *
 * 既定ロケール（ja）の行はタイトルを必ず持つ（他ロケールの穴埋め先のため）。
 * 他ロケールの行はどちらか片方だけを上書きしてよく、空いた項目は ja に落ちる
 * （`lib/ads/copy.ts`）。何も上書きしない行は作らない。
 */
export const adCreativeTranslations = pgTable(
  "ad_creative_translations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    creativeId: uuid("creative_id")
      .notNull()
      .references(() => adCreatives.id, { onDelete: "cascade" }),
    /** ロケール（BCP 47） */
    locale: varchar("locale", { length: 10 }).notNull(),
    /** タイトル */
    title: varchar("title", { length: 255 }),
    /** 説明 */
    description: varchar("description", { length: 1000 }),
  },
  (table) => [
    unique("uq_ad_creative_translations_locale").on(
      table.creativeId,
      table.locale,
    ),
    check(
      "ad_creative_translations_chk_says_something",
      sql`${table.title} IS NOT NULL OR ${table.description} IS NOT NULL`,
    ),
    check(
      "ad_creative_translations_chk_default_locale_title",
      sql`${table.locale} <> 'ja' OR ${table.title} IS NOT NULL`,
    ),
  ],
);

export type AdCreativeTranslation = typeof adCreativeTranslations.$inferSelect;

/**
 * Stripe の顧客とユーザーの対応（1 ユーザー = 1 顧客）
 * Stripe顧客
 *
 * @description
 * Checkout を作るときに `customer` として渡す ID の置き場。初回の購入で
 * Stripe に顧客を作ってここに保存し、以後の購入は同じ顧客に束ねる
 * （領収書メール・購入履歴が Stripe 側でも 1 人にまとまる）。
 *
 * 購入の所有者を決める根拠はこの表だけ。Checkout 完了の着地と Webhook は
 * `session.customer` をこの表で引いてユーザーに変換する。Stripe の
 * metadata の購入手続き ID は所有者の判定には使わない —
 * 根拠を 2 本持つと食い違ったときにどちらを信じるかという問題が生まれる。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 */
export const stripeCustomers = pgTable("stripe_customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** auth.users(id) への外部キー（Supabase SQL で定義） */
  userId: uuid("user_id").unique().notNull(),
  /** Stripe の Customer ID（`cus_...`） */
  stripeCustomerId: varchar("stripe_customer_id", { length: 255 })
    .unique()
    .notNull(),
  /** 作成日時 */
  createdAt: createdAtColumn(),
});

export type StripeCustomer = typeof stripeCustomers.$inferSelect;
export type NewStripeCustomer = typeof stripeCustomers.$inferInsert;

/**
 * Checkout 作成前に確定する販売条件と、再試行に使う購入手続き。
 * 購入手続き
 *
 * Price・特典・期間・戻り先を先に保存し、この ID を Stripe の冪等キーにする。
 * Stripe 作成後に DB が失敗しても同じ条件・同じキーで回復できる。Price の
 * 切り替えやコードの特典追加は、開始済みの手続きに影響しない。
 * 所有者は customer_id → stripe_customers の対応から決め、metadata は
 * この行を探す ID にだけ使う。Stripe の現在の Session と価格・顧客を照合する。
 *
 * 未完了は顧客ごとに 1 件。期限を過ぎても決済済みの可能性があるため、
 * Session の状態を確認するまでは settled_at を埋めない。
 * 顧客行をロックして予約・Session 作成・購入記録を直列化する。
 * 退会時は stripe_customers の明示的な削除に CASCADE する。
 */
export const billingCheckouts = pgTable(
  "billing_checkouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => stripeCustomers.id, { onDelete: "cascade" }),
    plan: varchar("plan", { length: 50 }).notNull(),
    offer: varchar("offer", { length: 20 }).notNull(),
    kind: varchar("kind", { length: 20 }).notNull(),
    benefits: text("benefits").array().notNull(),
    durationDays: integer("duration_days"),
    stripePriceId: varchar("stripe_price_id", { length: 255 }).notNull(),
    origin: text("origin").notNull(),
    /**
     * 予約時の UI の言語（`ja` / `en`）。Checkout の `locale`・`cancel_url`・
     * 完了の着地の言語の元
     *
     * 予約から Session のパラメータを再生成するのが再試行の契約なので、言語も
     * 列に持つ（呼び出し時の値を使わない。使うと同じ冪等キーで別のパラメータを
     * 送り得る）。既存の行は日本語の購入だったので既定は `ja`。CHECK 制約は
     * 足さない — 対応言語は `@mahjong-scoring/features/i18n/locales` の定数で、
     * SQL に写すと二重管理になる。読む側（`checkoutSessionParams`）が
     * `isSupportedLocale` で絞る
     */
    locale: varchar("locale", { length: 5 }).notNull().default("ja"),
    stripeCheckoutSessionId: varchar("stripe_checkout_session_id", {
      length: 255,
    }).unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdAt: createdAtColumn(),
  },
  (table) => [
    uniqueIndex("billing_checkouts_one_pending_customer")
      .on(table.customerId)
      .where(sql`${table.settledAt} IS NULL`),
    check(
      "billing_checkouts_chk_kind",
      sql`${table.kind} IN (${sqlInList(Object.values(PurchaseKind))})`,
    ),
    check(
      "billing_checkouts_chk_duration",
      sql`(${table.kind} = 'pass' AND ${table.durationDays} IS NOT NULL AND ${table.durationDays} > 0) OR (${table.kind} = 'lifetime' AND ${table.durationDays} IS NULL)`,
    ),
    check(
      "billing_checkouts_chk_benefits",
      sql`cardinality(${table.benefits}) > 0`,
    ),
  ],
);

/** Checkout 作成時点の販売条件。更新するのは Session ID と完了日時だけ。 */
export type BillingCheckout = typeof billingCheckouts.$inferSelect;

/**
 * 有料プランの購入記録 — 期間パスと買い切り
 * 購入
 *
 * @description
 * Stripe Checkout（一括払い）・App Store のアプリ内課金・Google Play の
 * アプリ内課金のいずれかが完了するごとに 1 行。特典の判定
 * （`lib/entitlements/has-benefit.ts`）は「取り消されておらず、期限内か
 * 永久の行の `benefits` の和集合」で決まる。契約状態（サブスクリプション）
 * は持たない — 期間パスは `expires_at` が来れば自然に失効し、買い切りは
 * NULL で永久。
 *
 * @design `benefits` は購入手続き開始時点のスナップショット
 *
 * billing_checkouts に開始時点の販売条件を固定し、この列へコピーする。
 * 「買い切りは購入時点の特典に限定する」を実装する列。コードのプラン定義
 * （`lib/billing/plans.ts`）に特典を足しても、過去の購入行には付かない。
 * 期間パスも同じ規則で揃える（数十日の残期間に新特典が付かないだけで、
 * 例外を作るより単純）。
 *
 * @design 冪等キーは Stripe は `stripe_checkout_session_id`、Apple は `apple_transaction_id`、Google は `google_purchase_token`
 *
 * Stripe は Checkout 完了の着地（Route Handler）と Webhook の両方が同じ購入を
 * 記録しようとする。UNIQUE + ON CONFLICT DO NOTHING で、どちらが先でも
 * 1 行になる。`stripe_payment_intent_id` は返金（`charge.refunded`）から
 * 購入行を引くためのキー。Apple はアプリからの署名付き取引の送信・復元・
 * App Store Server Notification が同じ取引を何度でも届けるので、取引 ID
 * （`apple_transaction_id`）の UNIQUE で 1 行にする。Google はアプリからの
 * 送信・送り直しが同じ購入トークンを何度でも届けるので、購入トークン
 * （`google_purchase_token`）の UNIQUE で 1 行にする。購入トークンは数百文字に
 * なるので `text` で持つ。
 *
 * @design 決済元を 1 表に持つ
 *
 * Stripe・Apple・Google の購入を別表にせず、`provider` 列で決済元を区別する。
 * 特典の判定（`has-benefit.ts`）・追加購入の禁止・マイページと管理画面の
 * 購入履歴・退会・期限切れ通知の cron がすべてこの表を読んでいて、表を
 * 分けると読み手のすべてを UNION に書き換えることになるため。特典の判定は
 * 決済元を知らないまま動く。決済元ごとの列の組み合わせ（その決済元の列は
 * NOT NULL、他の決済元の列は NULL）は CHECK `purchases_chk_provider_columns` で
 * 強制する。決済元ごとの列は他の決済元の行で NULL になるので NULL 可にしたが、
 * UNIQUE は残す（Postgres の UNIQUE は NULL を複数許す）。Google の注文 ID
 * （`google_order_id`）だけは Google の行でも NULL を許す — プロモコードでの
 * 引き換え等で Play が注文 ID を返さないことがある。
 *
 * @design Google の購入は専用の列に持ち、JSONB 1 列に畳まない
 *
 * 決済元ごとの値を JSONB 1 列に畳む案は採らなかった。冪等の UNIQUE が式
 * インデックスになり、列の組の CHECK と drizzle の型を失い、環境の列を SQL で
 * 読む既存の条件（`findUnexpiredPurchases` の `apple_environment`）と形が
 * 割れるため。
 *
 * @design 金額と通貨は決済元の値をそのまま保存
 *
 * 価格表をコードに持たない（Stripe の Price・App Store Connect の価格が正）。
 * `amount` は最小通貨単位（JPY は円そのまま、USD はセント）。Apple の値は
 * Apple 自身が収益計算に使わないよう明記しているので表示専用。表示は `currency` に応じて
 * `Intl.NumberFormat` に任せる。Google の行は `0` / `jpy` で入れる —
 * Play Developer API の購入の取得（`purchases.products.get`）は価格を返さない
 * （API の文書からの理解で、実物では未確認）。金額は表示専用の値なので、
 * マイページと管理画面は Google の行の金額を出さない（「—」）。
 *
 * @design 取り消し（`revoked_at`）は論理削除
 *
 * 返金や不正で特典を止めるときは行を消さず `revoked_at` を立てる。
 * 購入履歴には「返金済み」として残る。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 *
 * 退会処理が明示的に行を消す（Auth のソフトデリートでは CASCADE しない）。
 * 返金はしない（規約に明記）。Stripe 側の顧客と決済記録
 * は会計のため残る。
 */
export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** プラン（`lib/billing/plans.ts` の `PlanKey`） */
    plan: varchar("plan", { length: 50 }).notNull(),
    /** 売り方（`PurchaseKind`）。`pass` = 期間パス、`lifetime` = 買い切り */
    kind: varchar("kind", { length: 20 }).notNull(),
    /** 購入時点で付与した特典（`PlanBenefit` の値）。空にしない */
    benefits: text("benefits").array().notNull(),
    /**
     * 決済元（`PurchaseProvider`）。`stripe` = web、`apple` = App Store、
     * `google` = Google Play
     */
    provider: varchar("provider", { length: 20 }).notNull().default("stripe"),
    /** Checkout Session ID（`cs_...`）。Stripe の冪等キー。Stripe 以外の行は NULL */
    stripeCheckoutSessionId: varchar("stripe_checkout_session_id", {
      length: 255,
    }).unique(),
    /** PaymentIntent ID（`pi_...`）。返金イベントから引くキー。Stripe 以外の行は NULL */
    stripePaymentIntentId: varchar("stripe_payment_intent_id", {
      length: 255,
    }).unique(),
    /** App Store の取引 ID（`transactionId`）。Apple の冪等キー。Apple 以外の行は NULL */
    appleTransactionId: varchar("apple_transaction_id", {
      length: 64,
    }).unique(),
    /** App Store の元の取引 ID（`originalTransactionId`）。Apple 以外の行は NULL */
    appleOriginalTransactionId: varchar("apple_original_transaction_id", {
      length: 64,
    }),
    /** App Store Connect の Product ID。Apple 以外の行は NULL */
    appleProductId: varchar("apple_product_id", { length: 255 }),
    /**
     * 取引の課金環境（`Sandbox` / `Production`）。Apple 以外の行は NULL。
     * Sandbox の行は追加購入の禁止から外す（テスターが買い直して試せるように）
     */
    appleEnvironment: varchar("apple_environment", { length: 20 }),
    /**
     * Google Play の購入トークン（`purchaseToken`）。Google の冪等キー。
     * Google 以外の行は NULL。数百文字になるので長さを決めずに `text` で持つ
     */
    googlePurchaseToken: text("google_purchase_token").unique(),
    /**
     * Google Play の注文 ID（`orderId`）。Google 以外の行は NULL。Google の行でも
     * プロモコードでの引き換え等で欠けうるので NULL を許す
     */
    googleOrderId: varchar("google_order_id", { length: 64 }),
    /** Play Console の Product ID。Google 以外の行は NULL */
    googleProductId: varchar("google_product_id", { length: 255 }),
    /**
     * 購入の課金環境（`Test` / `Production`）。Google 以外の行は NULL。
     * `Test` はライセンステスターの購入と開発用のモック購入で、Apple の Sandbox と
     * 同じく追加購入の禁止から外す
     */
    googleEnvironment: varchar("google_environment", { length: 20 }),
    /** 通貨（ISO 4217 小文字。Stripe の表記に合わせる） */
    currency: varchar("currency", { length: 3 }).notNull(),
    /** 支払額（最小通貨単位） */
    amount: integer("amount").notNull(),
    /**
     * 特典の開始。Stripe は支払いの Charge 作成日時、Apple・Google は購入日時
     * （有効なパスがあるときに届いたパスは、その期限から始まる開始待ち）
     */
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    /** 特典の終了。買い切りは NULL（永久） */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** 取り消し日時（返金・不正・App Store の REVOKE）。NULL なら有効 */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    /** 取り消し理由（`PurchaseRevokeReason`）。`revoked_at` と対で入る */
    revokeReason: varchar("revoke_reason", { length: 50 }),
    /** 作成日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_purchases_user_expires").on(table.userId, table.expiresAt),
    check(
      "purchases_chk_kind",
      sql`${table.kind} IN (${sqlInList(Object.values(PurchaseKind))})`,
    ),
    check(
      "purchases_chk_lifetime_has_no_expiry",
      sql`(${table.kind} = 'lifetime') = (${table.expiresAt} IS NULL)`,
    ),
    check(
      "purchases_chk_revoke_reason_pairs_with_revoked_at",
      sql`(${table.revokedAt} IS NULL) = (${table.revokeReason} IS NULL)`,
    ),
    check(
      "purchases_chk_benefits_not_empty",
      sql`cardinality(${table.benefits}) > 0`,
    ),
    check("purchases_chk_amount_non_negative", sql`${table.amount} >= 0`),
    check("purchases_chk_currency", sql`${table.currency} ~ '^[a-z]{3}$'`),
    check(
      "purchases_chk_provider",
      sql`${table.provider} IN (${sqlInList(Object.values(PurchaseProvider))})`,
    ),
    check(
      "purchases_chk_provider_columns",
      sql`(${table.provider} = 'stripe' AND ${table.stripeCheckoutSessionId} IS NOT NULL AND ${table.stripePaymentIntentId} IS NOT NULL AND ${table.appleTransactionId} IS NULL AND ${table.appleOriginalTransactionId} IS NULL AND ${table.appleProductId} IS NULL AND ${table.appleEnvironment} IS NULL AND ${table.googlePurchaseToken} IS NULL AND ${table.googleOrderId} IS NULL AND ${table.googleProductId} IS NULL AND ${table.googleEnvironment} IS NULL) OR (${table.provider} = 'apple' AND ${table.appleTransactionId} IS NOT NULL AND ${table.appleOriginalTransactionId} IS NOT NULL AND ${table.appleProductId} IS NOT NULL AND ${table.appleEnvironment} IS NOT NULL AND ${table.stripeCheckoutSessionId} IS NULL AND ${table.stripePaymentIntentId} IS NULL AND ${table.googlePurchaseToken} IS NULL AND ${table.googleOrderId} IS NULL AND ${table.googleProductId} IS NULL AND ${table.googleEnvironment} IS NULL) OR (${table.provider} = 'google' AND ${table.googlePurchaseToken} IS NOT NULL AND ${table.googleProductId} IS NOT NULL AND ${table.googleEnvironment} IS NOT NULL AND ${table.stripeCheckoutSessionId} IS NULL AND ${table.stripePaymentIntentId} IS NULL AND ${table.appleTransactionId} IS NULL AND ${table.appleOriginalTransactionId} IS NULL AND ${table.appleProductId} IS NULL AND ${table.appleEnvironment} IS NULL)`,
    ),
    check(
      "purchases_chk_apple_environment",
      sql`${table.appleEnvironment} IS NULL OR ${table.appleEnvironment} IN (${sqlInList(Object.values(AppleEnvironment))})`,
    ),
    check(
      "purchases_chk_google_environment",
      sql`${table.googleEnvironment} IS NULL OR ${table.googleEnvironment} IN (${sqlInList(Object.values(GoogleEnvironment))})`,
    ),
  ],
);

export type Purchase = typeof purchases.$inferSelect;
export type NewPurchase = typeof purchases.$inferInsert;

/**
 * 特典の手動付与 — 支援・補償・キャンペーン
 * 特典付与
 *
 * @description
 * Stripe の決済を伴わずに特典を付ける記録。問い合わせ対応での補償、モニター、
 * キャンペーンなど、運営者が管理画面から付与する。特典の判定
 * （`lib/entitlements/has-benefit.ts`）は `purchases` とこの表を同じ条件
 * （未取消・開始済み・期限内か永久）で読んで和集合にする。機能側は特典の
 * 出どころ（購入か付与か）を知らない。
 *
 * @design `benefits` は付与時点のスナップショット
 *
 * 購入と同じ規則（`purchases.benefits` 参照）。プラン定義に特典を足しても
 * 過去の付与には付かない。
 *
 * @design `reason` は必須
 *
 * 後から「なぜ付いているか」が追えるように、空文字も DB で弾く。理由は
 * 運営の内部メモになり得るので、マイページには出さない。付与と取り消しは
 * `moderation_actions` にも残す（誰が・どこから）。
 *
 * @design `category` は付与の種別（運営の内部の分類）
 *
 * 「なぜ付与したか」を集計・絞り込みできる形で持つ。値は
 * `lib/entitlements/benefit-grant-categories.ts` のキー。列を足す前の行は NULL で、
 * 新しい付与は Server Action が必須にする（過去の行を推測で埋めない）。利用者には
 * 出さない — 利用者に見えるラベルは種別に依らず VIP の 1 つ。
 *
 * @design 取り消し（`revoked_at`）は論理削除
 *
 * 購入と同じ。マイページの「付与された特典」に「取り消し済み」として残る。
 *
 * @design FK は Supabase SQL で定義
 *
 * `user_id` → auth.users（CASCADE。退会で消える）、`granted_by` → auth.users
 * （RESTRICT。`moderation_actions.actor_id` と同じく、付与した管理者の
 * 記録を辿れなくしない）。
 */
export const benefitGrants = pgTable(
  "benefit_grants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 付与先の auth.users(id)（FK は Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** プラン（`lib/billing/plans.ts` の `PlanKey`）。マイページの表示名に使う */
    plan: varchar("plan", { length: 50 }).notNull(),
    /** 付与時点の特典（`PlanBenefit` の値）。空にしない */
    benefits: text("benefits").array().notNull(),
    /**
     * 付与の理由（運営の内部メモ）。任意で、空なら NULL
     *
     * 「なぜ付与したか」は必須の `category` が持つので、理由は補足だけになる。
     * 定型の付与（テンプレート）では書くことが無いため必須にしない。
     * BAN と付与の取り消しの理由は必須のまま（`normalizeModerationReason`）
     */
    reason: text("reason"),
    /** 付与の種別（`BenefitGrantCategory`）。列を足す前の行は NULL */
    category: varchar("category", { length: 50 }),
    /** 付与した管理者の auth.users(id)（FK は Supabase SQL で定義） */
    grantedBy: uuid("granted_by").notNull(),
    /** 特典の開始 */
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    /** 特典の終了。NULL なら無期限 */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** 取り消し日時。NULL なら有効 */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    /** 取り消しの理由。`revoked_at` と対で入る */
    revokeReason: text("revoke_reason"),
    /** 作成日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_benefit_grants_user_expires").on(table.userId, table.expiresAt),
    check(
      "benefit_grants_chk_benefits_not_empty",
      sql`cardinality(${table.benefits}) > 0`,
    ),
    // 空の理由は NULL で持つ（空文字と NULL の 2 通りにしない）
    check(
      "benefit_grants_chk_reason_null_or_not_blank",
      sql`${table.reason} IS NULL OR length(trim(${table.reason})) > 0`,
    ),
    check(
      "benefit_grants_chk_revoke_reason_pairs_with_revoked_at",
      sql`(${table.revokedAt} IS NULL) = (${table.revokeReason} IS NULL)`,
    ),
  ],
);

export type BenefitGrant = typeof benefitGrants.$inferSelect;
export type NewBenefitGrant = typeof benefitGrants.$inferInsert;

/**
 * 処理済みの Stripe Webhook イベント
 * Webhookイベント
 *
 * @description
 * Stripe は同じイベントを複数回届けることがある（再送・並行配信）。
 * 処理成功後に `event.id` を INSERT し、再送時は処理済みなら 200 を返す。
 * 並行配信では両方処理されうるため、購入記録と取消自身も冪等にする。
 * 先に記録すると失敗後の再送を捨ててしまう。行は 1 購入あたり数件なので、
 * 掃除は必要になってから考える。
 */
export const stripeWebhookEvents = pgTable("stripe_webhook_events", {
  /** Stripe の Event ID（`evt_...`） */
  eventId: varchar("event_id", { length: 255 }).primaryKey(),
  /** イベント種別（`checkout.session.completed` 等） */
  eventType: varchar("event_type", { length: 100 }).notNull(),
  /** 受信日時 */
  receivedAt: timestamp("received_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type StripeWebhookEvent = typeof stripeWebhookEvents.$inferSelect;

/**
 * 処理済みの App Store Server Notification
 * 通知イベント
 *
 * @description
 * Apple は同じ通知を複数回届けることがある（応答が 2xx でなければ再送）。
 * 処理成功後に `notificationUUID` を INSERT し、再送時は処理済みなら 200 を
 * 返す。先に記録すると失敗後の再送を捨ててしまうので、`stripe_webhook_events`
 * と同じく **処理の後に** 記録する。並行配信では両方処理されうるため、
 * 購入の記録と取り消し自身も冪等にする。
 *
 * @design `apple_transaction_id` を持つ — 取引の現在値の代わり
 *
 * REFUND / REVOKE が購入の記録より先に届くことがある（アプリが署名付き取引を
 * 送る前に返金された等）。そのとき取り消す行はまだ無いが、通知はこの表に
 * 取引 ID 付きで処理済みとして記録する（取り消しが取引のロックの下で書く）。
 * 後から来た購入の記録はこの表を見て、REFUND / REVOKE が REFUND_REVERSED より
 * 後に署名されていれば取り消し済みで入れる。App Store Server API（Get Transaction Info）を持たないので、
 * この表が「その取引の現在の状態」の代わりになる。取引を伴わない通知
 * （TEST 等）は NULL。
 *
 * 行は 1 購入あたり数件なので、掃除は必要になってから考える。
 */
export const appleNotificationEvents = pgTable(
  "apple_notification_events",
  {
    /** 通知の一意な ID（`notificationUUID`） */
    notificationUuid: varchar("notification_uuid", { length: 64 }).primaryKey(),
    /** 通知の種別（`REFUND` 等の `notificationType`） */
    notificationType: varchar("notification_type", { length: 50 }).notNull(),
    /** 通知の副種別（`subtype`）。無い種別は NULL */
    subtype: varchar("subtype", { length: 50 }),
    /** 通知が指す取引 ID（`transactionId`）。取引を伴わない通知は NULL */
    appleTransactionId: varchar("apple_transaction_id", { length: 64 }),
    /**
     * Apple が通知に署名した日時（`signedDate`）
     *
     * 同じ取引の REFUND / REVOKE / REFUND_REVERSED の前後関係はこれで決める
     * （受信順は再送で入れ替わる）。DEFAULT は列を NOT NULL で足すためだけの
     * もので、書き手は必ず値を渡す。
     */
    signedDate: timestamp("signed_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** 受信日時 */
    receivedAt: timestamp("received_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_apple_notification_events_transaction").on(
      table.appleTransactionId,
      table.signedDate,
    ),
  ],
);

export type AppleNotificationEvent =
  typeof appleNotificationEvents.$inferSelect;

/**
 * 練習の無料枠の消費記録 — ユーザー × 練習 × 日
 * 練習回数記録
 *
 * @description
 * `practice/agari-score` と `practice/tenpai-score` は無料ユーザーに 1 日の回数制限が
 * ある（上限は `lib/practice-quota/limits.ts`）。問題を 1 つ生成する直前に
 * Server Action がこの表の `count` を 1 増やし、上限を超えるなら問題を出さない。
 * Pro（`unlimited_practice` 特典）は消費しないので行が増えない。
 *
 * @design 「先に増やして上限で弾く」単文の UPSERT
 *
 * `INSERT ... ON CONFLICT DO UPDATE SET count = count + 1 WHERE count < 上限
 * RETURNING count` の 1 文で判定する。SELECT してから UPDATE する 2 手にすると、
 * 並行したリクエストが両方「まだ余裕がある」と読んで上限を超える。
 *
 * @design `day` は JST の日付
 *
 * 日付境界はサーバーの TZ ではなく `Asia/Tokyo` で切る（`@mahjong-scoring/features/jst`）。
 * 利用者は日本在住が前提で、「今日の分」が深夜 0 時に戻るのが自然。
 *
 * 未ログインの消費はこの表ではなく署名付き cookie で数える（弱い制限で可、
 * という決定）。行は日付とともに増えるので、掃除は必要になってから。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 */
export const practiceQuotaUsage = pgTable(
  "practice_quota_usage",
  {
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** 練習（`lib/practice-quota/limits.ts` の `QuotaMenu`） */
    menu: varchar("menu", { length: 50 }).notNull(),
    /** JST の日付 */
    day: date("day").notNull(),
    /** その日に生成した問題数 */
    count: integer("count").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.menu, table.day] }),
    check("practice_quota_usage_chk_count", sql`${table.count} >= 0`),
  ],
);

export type PracticeQuotaUsage = typeof practiceQuotaUsage.$inferSelect;

/**
 * サイト内通知 — ユーザーに届く出来事の記録
 * 通知
 *
 * @description
 * 有料プランの出来事（購入完了・Pro の期限切れ・運営からの付与・取り消し）を
 * ヘッダーのベルとマイページの通知一覧（アプリは iOS のマイページ）で本人に
 * 知らせる。種別は features の `notifications/types.ts` の `NotificationType` に
 * 列挙し、文面と遷移先は読み取り側（通知一覧）が種別から組み立てる。行は「何が起きたか」だけを持つ。
 *
 * @design `(user_id, type, target_type, target_id)` の一意インデックスで重複を防ぐ
 *
 * 購入は Checkout 完了の着地と Stripe Webhook の 2 経路から記録され、期限切れは
 * 日次バッチが繰り返し走る。「同じ事実には 1 通知」を時間窓の判定ではなく
 * 制約で保証し、書き込みは `ON CONFLICT DO NOTHING` にする。Postgres の一意
 * 制約は NULL 同士を衝突させないため、対象を持たない種別（将来のフォロー・
 * いいねのような繰り返し起きる行為）はこの制約に掛からず、その種別だけ別の
 * 重複排除（時間窓）を足せる。
 *
 * @design `type` / `target_type` は varchar
 *
 * enum だと種別を足すたびに `ALTER TYPE` が要る。値の集合はコード側の
 * 閉じた union が守る。保存済みの値なので種別名は改名しない。
 *
 * @design 行為者（`actor_id`）の列はいま持たない
 *
 * 初版の通知はすべて運営・システム発で、人が起こすものが無い。フォロー等の
 * 「誰かがした」通知が来たときに nullable で足す。そのとき触るのは列・書き込みの
 * 入力型・一覧の SELECT と返却型・行頭のアバター表示で、既存の呼び出し元
 * （購入・付与・cron）は変えずに済む。一覧の行の構造（先頭の視覚要素 + 本文 +
 * 時刻）はそのためにアバターを差し込めるスロットにしてある。
 *
 * @design `read_at` は既読の時刻（NULL なら未読）
 *
 * boolean より情報が多く、取り消し（`revoked_at`）と同じ「NULL なら未」の読み方で
 * 揃う。未読件数は部分インデックスで数える。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）。退会で消える
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 受け取る人の auth.users(id)（FK は Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** 種別（features の `notifications/types.ts` の `NotificationType`） */
    type: varchar("type", { length: 50 }).notNull(),
    /** 対象の表（`NotificationTargetType`）。対象を持たない種別は NULL */
    targetType: varchar("target_type", { length: 50 }),
    /** 対象の行の id。`target_type` と対で入る */
    targetId: uuid("target_id"),
    /** 文面に差し込む値（`lib/notifications/metadata.ts` の形）。読む側は検証して使う */
    metadata: jsonb("metadata").notNull().default({}),
    /** 既読にした日時。NULL なら未読 */
    readAt: timestamp("read_at", { withTimezone: true }),
    /** 作成日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_notifications_user_created").on(table.userId, table.createdAt),
    index("idx_notifications_user_unread")
      .on(table.userId)
      .where(sql`${table.readAt} IS NULL`),
    uniqueIndex("uq_notifications_fact").on(
      table.userId,
      table.type,
      table.targetType,
      table.targetId,
    ),
    check(
      "notifications_chk_target_pairs",
      sql`(${table.targetType} IS NULL) = (${table.targetId} IS NULL)`,
    ),
  ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

/**
 * 退会の要求と進み具合
 * 退会要求
 *
 * @description
 * 本人が退会を求めた時点で 1 行作り、工程（データ削除・Storage 削除・Auth の
 * 無効化・Apple の連携の取り消し）ごとに終えた時刻を記録する。全工程を終えたら `completed_at` を入れる。
 * 処理は受付の直後にその場で進め、終わらなかった分は cron
 * （`/api/cron/process-account-deletions`）が拾って再開する。本人のログインに
 * 頼らないので、Auth を無効化した後でも、アプリを閉じた後でも完了する。
 *
 * @design 行があること自体が「退会処理中」の印
 * プロフィール（`profiles.deleted_at`）だけでは、ユーザー名を決める前の
 * ユーザーに印を付けられない。書き込みの入口（認証ゲート）と、書き込みの
 * トランザクションの中（`lockAccountForWrite`）の両方がこの行を見て、
 * 退会を受け付けた後の書き込みを止める。
 *
 * @design auth.users への FK を張らない
 * Auth の無効化（ソフトデリート）の後も、いつ受け付けていつ終えたかを
 * 監査のために残す。行はユーザー ID だけを持ち、個人情報を持たない。
 *
 * @design 処理の重複は `last_attempt_at` の貸し出しで防ぐ
 * その場の処理と cron が同時に同じ要求を進めないよう、処理を始める側が
 * 一定時間（`lib/users/account-deletion.ts`）の貸し出しを取る。工程は
 * どれも冪等なので、貸し出しが切れて二重に走っても結果は変わらない。
 */
export const accountDeletions = pgTable(
  "account_deletions",
  {
    /** 退会する auth.users(id)（FK は張らない。上の TSDoc） */
    userId: uuid("user_id").primaryKey(),
    /** 受け付けた日時 */
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    /** DB の行動データを消し、プロフィールを匿名化した日時 */
    dataDeletedAt: timestamp("data_deleted_at", { withTimezone: true }),
    /** アバター画像を Storage から消した日時 */
    storageDeletedAt: timestamp("storage_deleted_at", { withTimezone: true }),
    /** Auth をソフトデリートした（ログインできなくした）日時 */
    authDeletedAt: timestamp("auth_deleted_at", { withTimezone: true }),
    /**
     * Apple の連携を取り消した日時（取り消すトークンが無かったときも入れる。
     * `apple_refresh_tokens` の TSDoc）
     */
    appleRevokedAt: timestamp("apple_revoked_at", { withTimezone: true }),
    /** 全工程を終えた日時。NULL なら処理中 */
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** 処理を試みた回数 */
    attempts: integer("attempts").notNull().default(0),
    /** 最後に処理を始めた日時（処理の貸し出し） */
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    /** 最後に失敗した工程と理由（調査用。個人情報を入れない） */
    lastError: text("last_error"),
  },
  (table) => [
    index("idx_account_deletions_pending")
      .on(table.requestedAt)
      .where(sql`${table.completedAt} IS NULL`),
  ],
);

export type AccountDeletion = typeof accountDeletions.$inferSelect;

/**
 * Apple の refresh token（退会時の連携の取り消し用）
 *
 * @description
 * Apple でログインしたユーザーが退会したら、Apple 側の連携も取り消す
 * （App Store の審査の条件。Apple の TN3194）。取り消しには Apple が
 * 発行した refresh token が要り、Supabase のトークンでは代わりにならない。
 * アプリが Apple でログインした直後に、Apple から受け取った認可コードを
 * サーバーが Apple と交換して得たものを 1 ユーザー 1 行で持つ（ログインし
 * 直すたびに新しいものへ置き換える）。
 *
 * 退会の工程（`lib/users/delete-account.ts`）が取り消しに使い、取り消したら
 * 行を消す。行が無い（交換に失敗した・web で登録した）ユーザーの退会は
 * 取り消しを飛ばして進める — 取り消しのためにデータの削除を止めない。
 *
 * @design トークンは暗号化して持つ
 * DB が漏れても Apple のトークンとして使えないよう、サーバーだけが持つ鍵
 * （`APPLE_TOKEN_ENCRYPTION_KEY`）で AES-256-GCM で暗号化する
 * （`lib/apple/token-cipher.ts`）。
 *
 * @design auth.users への FK を張らない
 * `account_deletions` と同じく、Auth のソフトデリートの後も取り消しの工程が
 * 読めるようにする。
 */
export const appleRefreshTokens = pgTable("apple_refresh_tokens", {
  /** auth.users(id) */
  userId: uuid("user_id").primaryKey(),
  /** Apple のユーザー ID（ID トークンの sub）。交換の結果がこのユーザーの Apple の連携と一致することを確かめて保存する */
  appleSubject: text("apple_subject").notNull(),
  /** 交換に使った client_id（アプリの Bundle ID）。取り消しも同じ client_id で行う */
  clientId: text("client_id").notNull(),
  /** 暗号化した refresh token */
  encryptedRefreshToken: text("encrypted_refresh_token").notNull(),
  createdAt: createdAtColumn(),
  updatedAt: updatedAtColumn(),
});

/**
 * 出題した問題の保存（無限訓練型の練習の盤面）
 * 保存問題
 *
 * @description
 * 和了形・聴牌形の点数計算（`agari-score` / `tenpai-score`）で、ログイン済みの
 * 利用者に出した問題を、同じ盤面は 1 行にまとめて貯める。web とアプリの入口
 * （`lib/practice-problems/archive.ts`）が検証してから書く。クライアントからは
 * 読み書きさせない（作成マイグレーション内で RLS を有効にしてポリシーを置かない。権限は
 * `foreign_keys_and_grants.sql` 冒頭の一括 REVOKE が閉じる）。
 *
 * @design 盤面だけの構造化 JSON を持ち、正解・役・符・待ちは持たない
 * `payload` は保存専用の形（`@mahjong-scoring/core` の `PracticeProblemArchiveRequest`
 * の `payload`。版は `schema_version`）。正解と内訳は盤面から導ける派生値なので、
 * 読み戻すときに現行の採点ロジックで組み立て直し、採点ロジックの改修に追随させる。
 * MPSZ 文字列で持たないのは、現行のパーサーが旧表記を拒否し、表記の改訂で保存済みの
 * 行が読めなくなるため（互換をパーサーに任せられない）。代わりに、過去に表示した
 * 正解の監査はできない。
 *
 * @design ルール設定を保存せず、同一性にも含めない
 * ルール（連風牌4符・切り上げ満貫・役満ルール）は端末ローカルの設定で、練習は
 * 閲覧者の設定どおりに出題する。含めると同じ盤面がルールの組み合わせ（最大 128）の
 * 数だけ別の行に分かれる。読み戻すときは閲覧者のルールで組み立て直す。
 *
 * @design 同一性（`identity_version` 1）は盤面の条件だけ。鳴き元は外す
 * `content_hash` はサーバーが同一性の入力（`archiveIdentityInput`）に掛けた
 * SHA-256。鳴き元（`from`）は生成器が乱数で決め、点数に効かないので同一性から
 * 外す（含めると同じ問題が 3 行に分かれる）。盤面の見た目には要るので `payload` には
 * 残す。一意制約 `(kind, identity_version, content_hash)` が再送・並行保存を 1 行に
 * まとめる。同一性の規約を変えるときは版を上げ、旧行の移行を別に設計する。
 *
 * @design 由来は `source`（`web` / `ios` / `android` / `admin`）だけ。保存者のユーザー ID は持たない
 * 想定外の盤面が混ざったとき、経路と時期（`created_at`）で切り分けられる最小の情報。
 * `admin` は管理画面で盤面を手で作った行（`curated_problems`）。
 * ユーザー ID を持つと退会の工程で消す・匿名化する連動が要る。アプリの値は要求の
 * 申告（`X-App-Platform`）で偽れるので、権利や制限の判断には使わない。
 *
 * @design 公開 ID（`public_id`）は `content_hash` の先頭 16 桁の生成列
 * 問題の公開 URL（`/problems/<公開 ID>`）に載せる値。`content_hash` から DB が作る
 * STORED の生成列なので、既存の行にも自動で付き、保存の経路（出題時の保存・報告・
 * 開発用シード・テスト）を 1 つも変えずに済む。同じ盤面はどの環境でも同じ URL になり、
 * 小文字の 16 進だけなので大文字小文字の揺れも無い。
 *
 * 16 桁（64 ビット）なら、1,000 万行でもどこかで衝突する確率は約 3×10⁻⁶。衝突したら
 * 一意制約 `uq_practice_problems_public_id` で後から来た行の保存が失敗する（その
 * 1 盤面が保存できないだけで、配った URL の指す先は変わらない）。
 *
 * 推測されて困る情報は無い（盤面は URL を開けば見える）。それでも連番にしないのは、
 * 全件を順にたどれるため。ほかに採らなかった案:
 * - 行の `id`（UUID）: 移行は要らないが、36 文字で URL が長い
 * - ランダムな 10 文字: 生成関数か、保存の経路の変更が要る
 * - 先頭 12 桁: 100 万行で衝突の確率が 0.2% になる
 *
 * `content_hash` を計算し直すとこの値も変わり、配った URL が切れる。同一性の規約を
 * 変えるときの扱いは `archiveIdentityInput` のモジュール（core の
 * `problem/archive/identity.ts`）の説明にある。
 */
export const practiceProblems = pgTable(
  "practice_problems",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 練習の種別（`ARCHIVE_KINDS`。練習の slug と同じ文字列） */
    kind: text("kind").notNull(),
    /** `payload` の形の版（`ARCHIVE_SCHEMA_VERSIONS`。四麻が 1、三麻の和了形が 2） */
    schemaVersion: integer("schema_version").notNull(),
    /** 同一性の規約の版（`ARCHIVE_IDENTITY_VERSION`） */
    identityVersion: integer("identity_version").notNull(),
    /** 同一性の入力の SHA-256（16 進 64 文字）。サーバーが計算する */
    contentHash: text("content_hash").notNull(),
    /** 公開 URL に載せる ID（`content_hash` の先頭 16 桁）。DB が作るので INSERT に含めない */
    publicId: text("public_id")
      .notNull()
      .generatedAlwaysAs(
        sql`substr(content_hash, 1, ${sql.raw(String(PROBLEM_PUBLIC_ID_LENGTH))})`,
      ),
    /** 検証済みの盤面（鳴き元を含む） */
    payload: jsonb("payload")
      .$type<PracticeProblemArchiveRequest["payload"]>()
      .notNull(),
    /** 届いた入口か、管理画面での作成（`PRACTICE_PROBLEM_ROW_SOURCES`） */
    source: text("source").notNull(),
    /** 最初に保存した日時（同じ盤面の再保存では変わらない） */
    createdAt: createdAtColumn(),
  },
  (table) => [
    unique("uq_practice_problems_identity").on(
      table.kind,
      table.identityVersion,
      table.contentHash,
    ),
    unique("uq_practice_problems_public_id").on(table.publicId),
    check(
      "practice_problems_chk_kind",
      sql`${table.kind} IN (${sqlInList(ARCHIVE_KINDS)})`,
    ),
    check(
      "practice_problems_chk_source",
      sql`${table.source} IN (${sqlInList(PRACTICE_PROBLEM_ROW_SOURCES)})`,
    ),
    check(
      "practice_problems_chk_content_hash",
      sql`${table.contentHash} ~ '^[0-9a-f]{64}$'`,
    ),
  ],
).enableRLS();

export type PracticeProblem = typeof practiceProblems.$inferSelect;
export type NewPracticeProblem = typeof practiceProblems.$inferInsert;

/** 作成した問題のメモの長さの上限（文字数。CHECK とフォームの両方が使う） */
export const CURATED_PROBLEM_NOTE_MAX_LENGTH = 2000;

/**
 * 管理画面で作成した問題 — 管理者が盤面を手で入力して保存した問題の一覧とメモ
 * 作成した問題
 *
 * @description
 * ネットで見かけた難問のように、練習の生成器からは出にくい盤面を管理者が手で入力して
 * 保存したもの。盤面は `practice_problems` の行を指すだけで、ここには持たない（公開 URL・
 * 属性の計算・報告は保存問題の仕組みをそのまま使う）。ここが持つのは「管理者が選んで
 * 残した」という事実とメモ（出典・難しい点）だけ。書くのも読むのも管理画面のサーバー
 * （直 DB 接続。`lib/curated-problems/`）だけで、クライアントからは読み書きさせない
 * （作成マイグレーション内で RLS を有効にしてポリシーを置かない）。
 *
 * @design 盤面を複製せず、保存問題の行を指す
 * 同じ盤面が練習から先に保存されていれば、その行を指す（`practice_problems` の同一性の
 * 一意制約で 1 盤面 = 1 行 = 1 URL のまま）。盤面をここに複製すると、公開 URL と
 * 同一性の仕組みをもう 1 つ持つことになる。
 *
 * @design 1 つの問題に 1 行（`problem_id` の一意制約）
 * 同じ盤面をもう一度作ろうとしたら、新しい行を作らずに既にある行を示す。
 *
 * @design `problem_id` は `practice_problems` を RESTRICT で参照する
 * 一覧から外す（この表の行を消す）ことはできるが、盤面の行は消さない。公開 URL を
 * 配った後かもしれず、本日の問題や報告が同じ行を指していることもある。
 *
 * @design 作成者のユーザー ID を持たない
 * 誰が作った・外した・メモを直したかは監査ログ（`moderation_actions`）に残る。ここに
 * 持つと、退会の工程で消す・匿名化する連動が要る。利用者が問題を作れるようにするときは、
 * 作者と公開範囲の扱いを決めてから列を足す。
 */
export const curatedProblems = pgTable(
  "curated_problems",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 作成した問題の盤面（`practice_problems.id`） */
    problemId: uuid("problem_id")
      .notNull()
      .references(() => practiceProblems.id, { onDelete: "restrict" }),
    /** 管理者のメモ（出典・難しい点など。空でもよい） */
    note: text("note").notNull().default(""),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    unique("uq_curated_problems_problem_id").on(table.problemId),
    check(
      "curated_problems_chk_note_length",
      sql`char_length(${table.note}) <= ${sql.raw(String(CURATED_PROBLEM_NOTE_MAX_LENGTH))}`,
    ),
  ],
).enableRLS();

export type CuratedProblem = typeof curatedProblems.$inferSelect;

/**
 * 保存問題の属性（問題 × 採点の版で 1 行）— 計算の状態と、盤面に共通の属性
 * 問題属性セット
 *
 * @description
 * 保存問題の盤面を標準ルールで組み立て直して取り出した派生値のうち、和了に依らない
 * もの（親か・門前か・リーチ・槓の数・風・聴牌形の待ちの数）と、計算の成否を持つ。
 * 行が無い = 未計算、`failed` = この版では計算できない（理由は `error`）。和了ごとの
 * 値は子の表 `practice_problem_facets`。計算は features の `problem-facets/compute.ts`、
 * 書き込みと埋める経路は `lib/practice-problems/facets.ts`（方針の全文はそれぞれの TSDoc）。
 *
 * - `ok` の親と、その和了すべての子は 1 つのトランザクションで書く
 * - 読む側は、自分のコードの採点の版（`SCORING_VERSION`）の行だけを読む。古い版の行は
 *   自動では消さない（稼働中の版とロールバック先の版を確かめて、版を指定して手で消す）
 * - ユーザー ID を持たない。クライアントからは読み書きさせない（作成マイグレーション内で
 *   RLS を有効にしてポリシーを置かない）
 * - 盤面（`practice_problems`）を消すと属性も一緒に消える（CASCADE）。盤面の側は
 *   `daily_problems` / `problem_reports` から RESTRICT で参照されたままなので、属性の
 *   表があっても、出題・報告に使われた盤面が消せるようにはならない
 * - インデックスは主キーだけ。行数とクエリを測ってから足す
 */
export const practiceProblemFacetSets = pgTable(
  "practice_problem_facet_sets",
  {
    problemId: uuid("problem_id")
      .notNull()
      .references(() => practiceProblems.id, { onDelete: "cascade" }),
    scoringVersion: smallint("scoring_version").notNull(),
    status: text("status").$type<"ok" | "failed">().notNull(),
    /** 失敗の理由（`PROBLEM_FACET_ERRORS`）。`ok` は NULL */
    error: text("error").$type<(typeof PROBLEM_FACET_ERRORS)[number]>(),
    isOya: boolean("is_oya"),
    isMenzen: boolean("is_menzen"),
    isRiichi: boolean("is_riichi"),
    kanCount: smallint("kan_count"),
    jikaze: smallint("jikaze"),
    bakaze: smallint("bakaze"),
    waitCount: smallint("wait_count"),
    revision: text("revision"),
    computedAt: timestamp("computed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.problemId, table.scoringVersion] }),
    check(
      "practice_problem_facet_sets_chk_state",
      sql`(
      ${table.scoringVersion} > 0 AND (
        (${table.status} = 'ok' AND ${table.error} IS NULL
          AND ${table.isOya} IS NOT NULL AND ${table.isMenzen} IS NOT NULL AND ${table.isRiichi} IS NOT NULL
          AND ${table.kanCount} BETWEEN 0 AND 4
          AND ${table.jikaze} IN (27, 28, 29, 30) AND ${table.bakaze} IN (27, 28, 29, 30)
          AND ${table.isOya} = (${table.jikaze} = 27)
          AND (${table.waitCount} IS NULL OR ${table.waitCount} BETWEEN 2 AND 34))
        OR (${table.status} = 'failed' AND ${table.error} IN (${sqlInList(PROBLEM_FACET_ERRORS)})
          AND ${table.isOya} IS NULL AND ${table.isMenzen} IS NULL AND ${table.isRiichi} IS NULL
          AND ${table.kanCount} IS NULL AND ${table.jikaze} IS NULL AND ${table.bakaze} IS NULL
          AND ${table.waitCount} IS NULL)
      )) IS TRUE`,
    ),
  ],
).enableRLS();

/**
 * 保存問題の和了 1 つの属性（問題 × 採点の版 × 和了牌 × ツモ/ロンで 1 行）
 * 和了属性
 *
 * @description
 * 標準ルールで採点に採用された解釈の、翻・符・点数の区分・和了者の収入の合計・役・
 * ドラの翻・待ちの形。和了形は 1 行、聴牌形は待ち × ツモ/ロンの行。役・符・待ちは同じ
 * 1 行の中でだけ組にできるので、待ちやツモ/ロンをまたいで配列にまとめた列は作らない。
 *
 * - `noYaku` は聴牌形のロンで役が無い和了（回答では「役なし」が正解）。未計算・失敗とは
 *   別の状態で、採点の値と印は NULL
 * - `yaku` は内訳に出る役 ID（`SCORE_YAKU_NAME_MAP` のキー。ドラ・裏ドラを含まない）
 * - `varies_by_*` は、そのルール設定を切り替えるとこの和了の正解か属性が変わる印。
 *   属性は標準ルールの値だけを持ち、ルールごとの行は持たない（比べ方は `compute.ts`）
 * - 問題・解答を数える側は EXISTS で見て、和了の数だけ水増ししない
 *   （`lib/practice-problems/facet-condition-sql.ts`）
 */
export const practiceProblemFacets = pgTable(
  "practice_problem_facets",
  {
    problemId: uuid("problem_id").notNull(),
    scoringVersion: smallint("scoring_version").notNull(),
    agariHai: smallint("agari_hai").notNull(),
    isTsumo: boolean("is_tsumo").notNull(),
    result: text("result").$type<"scored" | "noYaku">().notNull(),
    han: smallint("han"),
    fu: smallint("fu"),
    scoreLevel: text("score_level"),
    yakumanMultiplier: smallint("yakuman_multiplier"),
    points: integer("points"),
    yaku: text("yaku")
      .array()
      .$type<DailyAnswerSnapshot["answer"]["yaku"][number]["id"][]>(),
    doraHan: smallint("dora_han"),
    uraDoraHan: smallint("ura_dora_han"),
    machi: text("machi").$type<DailyAnswerSnapshot["facets"]["machi"]>(),
    variesByRenfonpai: boolean("varies_by_renfonpai"),
    variesByKiriage: boolean("varies_by_kiriage"),
    variesByYakumanRules: boolean("varies_by_yakuman_rules"),
  },
  (table) => [
    primaryKey({
      columns: [
        table.problemId,
        table.scoringVersion,
        table.agariHai,
        table.isTsumo,
      ],
    }),
    foreignKey({
      columns: [table.problemId, table.scoringVersion],
      foreignColumns: [
        practiceProblemFacetSets.problemId,
        practiceProblemFacetSets.scoringVersion,
      ],
    }).onDelete("cascade"),
    // machi の値は core の `MACHI_TYPES` と同じ集合。並びが違うので導出しない
    // （導出すると CHECK の文面が変わりマイグレーションが出る）
    check(
      "practice_problem_facets_chk_state",
      sql`(
      ${table.scoringVersion} > 0 AND ${table.agariHai} BETWEEN 0 AND 33 AND (
        (${table.result} = 'scored' AND ${table.han} > 0 AND ${table.fu} >= 0
          AND ${table.scoreLevel} IN (${sqlInList(Object.values(ScoreLevel))})
          AND ${table.yakumanMultiplier} >= 0 AND ${table.points} > 0
          AND ${table.yaku} IS NOT NULL AND cardinality(${table.yaku}) > 0
          AND array_position(${table.yaku}, NULL) IS NULL
          AND ${table.doraHan} >= 0 AND ${table.uraDoraHan} >= 0
          AND (${table.machi} IS NULL OR ${table.machi} IN ('Tanki', 'Shanpon', 'Ryanmen', 'Kanchan', 'Penchan'))
          AND ${table.variesByRenfonpai} IS NOT NULL AND ${table.variesByKiriage} IS NOT NULL
          AND ${table.variesByYakumanRules} IS NOT NULL)
        OR (${table.result} = 'noYaku' AND ${table.isTsumo} IS FALSE
          AND ${table.han} IS NULL AND ${table.fu} IS NULL AND ${table.scoreLevel} IS NULL
          AND ${table.yakumanMultiplier} IS NULL AND ${table.points} IS NULL AND ${table.yaku} IS NULL
          AND ${table.doraHan} IS NULL AND ${table.uraDoraHan} IS NULL AND ${table.machi} IS NULL
          AND ${table.variesByRenfonpai} IS NULL AND ${table.variesByKiriage} IS NULL
          AND ${table.variesByYakumanRules} IS NULL)
      )) IS TRUE`,
    ),
  ],
).enableRLS();

/**
 * 本日の問題 — 日付（JST）× 対局の形式ごとに全員へ出す 1 問
 * 本日の問題
 *
 * @description
 * 和了形の点数計算の盤面を、四麻と三麻で別々に 1 日 1 問、全員に同じものを出す。盤面は
 * `practice_problems` の行を指すだけで、ここには持たない。その日の最初の
 * 読み取りがサーバー（直 DB 接続）で行を選んで入れる（`lib/daily-problem/today.ts`）。
 * クライアントからは読み書きさせない（作成マイグレーション内で RLS を有効にして
 * ポリシーを置かない。権限は `foreign_keys_and_grants.sql` 冒頭の一括 REVOKE が閉じる）。
 *
 * @design 日付と問題を結ぶ表に固定し、その日の最初の読み取りで遅延して選ぶ
 * 選ぶのは `INSERT ... ON CONFLICT DO NOTHING` の後に読み直す形で、並行した
 * 要求が別の行を選んでも、先に入った行に全員が揃う。採らなかった案:
 * - cron で前もって選ぶ: cron が落ちた日に問題が出ない
 * - 日付から決まる乱数で毎回選ぶ: 保存行の増減で同じ日の問題が変わる
 *
 * 表に固定すれば全員が同じ盤面を見て、既出の除外（`problem_id` の一意制約と
 * 候補の `NOT IN`）も引ける。
 *
 * @design `problem_id` は `practice_problems` を RESTRICT で参照する
 * 出した問題の盤面を消すと、その日の問題と解答の記録が宙に浮く。保存問題の
 * 掃除をするときは、本日の問題に使った行を残す。
 *
 * @design 四麻と三麻は `table_format` で分け、主キーを (日付, 形式) にする
 * 盤面の形式は `practice_problems.schema_version` からも分かるが、「その形式のその日の
 * 1 問」を主キーで決めるために列で持つ（並行した選出を主キーの衝突で揃える）。
 * 列を足す前の行と、列を知らない版が入れる行は既定値で四麻になる。
 *
 * 列を知らない版は日付だけで行を引くので、三麻の行がある日を読ませると、どちらが返るか
 * 決まらない。三麻の行を入れ始めた後は、この列より前のデプロイへ戻さない。
 *
 * `day` は JST の日付（`@mahjong-scoring/features/jst` の `jstDayKey`）。
 * `practice_quota_usage` と同じく、文字列 `YYYY-MM-DD` のまま読み書きする。
 */
export const dailyProblems = pgTable(
  "daily_problems",
  {
    /** JST の日付 */
    day: date("day").notNull(),
    /** どの形式の問題か（`TABLE_FORMATS`） */
    tableFormat: varchar("table_format", { length: 10 })
      .$type<TableFormat>()
      .notNull()
      .default("yonma"),
    /** その日の問題（`practice_problems.id`。同じ問題は 2 度出さない） */
    problemId: uuid("problem_id")
      .notNull()
      .references(() => practiceProblems.id, { onDelete: "restrict" }),
    /** 非公開の理由。NULL は公開。盤面と解答は消さず、差し替えもしない */
    withheldReason: text("withheld_reason"),
    /** 選出時の正解と属性。旧デプロイが選出した日はNULLのまま保持する。 */
    answerSnapshot: jsonb("answer_snapshot").$type<DailyAnswerSnapshot>(),
    /** その日の問題を選んだ日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    primaryKey({
      name: "daily_problems_pk",
      columns: [table.day, table.tableFormat],
    }),
    unique("uq_daily_problems_problem_id").on(table.problemId),
    check(
      "daily_problems_chk_snapshot",
      sql`${table.answerSnapshot} IS NULL OR (jsonb_typeof(${table.answerSnapshot}) = 'object' AND ${table.answerSnapshot}->'v' = '1'::jsonb) IS TRUE`,
    ),
  ],
).enableRLS();

export type DailyProblemRow = typeof dailyProblems.$inferSelect;

/**
 * 本日の問題の解答の記録 — ユーザー × 日（JST）× 対局の形式
 * 本日の問題解答
 *
 * @description
 * ログイン済みの利用者が本日の問題に解答したかと、その正誤。ホームの
 * 「解答済み」の表示に使う。記録は本人にしか見せない。書くのはサーバー
 * （直 DB 接続）だけで、クライアントからは読み書きさせない（RLS を有効にして
 * ポリシーを置かない）。
 *
 * @design 最初の解答だけを残す（`ON CONFLICT DO NOTHING`）
 * 再挑戦で上書きすると、答えを見てから正解に書き換えられる。解答済みでも同じ
 * 盤面をもう一度解けるが、記録は変わらない。「わからない」は不正解として記録する。
 *
 * @design 端末の正誤と受付時の判定は別に保持する
 * is_correct は端末の正誤。詳細を送らない入口は詳細列がすべてNULLの旧記録になる。
 * 詳細対応の入口は回答・モード・解答時の端末条件を検証し、受付時の適格性を
 * 確かめてから判定する。わからないでも適格性と選出時正解との一致を確認する。
 * 採点不能はjudge_errorを残して統計から除く。一時的なDB障害は採点不能にしない。
 * 行は最初の1件で固定し、後日の再評価で受付時の判定を書き換えない。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 * 退会の工程（`lib/users/delete-account.ts`）は auth.users をソフトデリートするので
 * CASCADE は発火しない。行は退会の工程が明示的に消す。
 */
export const dailyProblemAnswers = pgTable(
  "daily_problem_answers",
  {
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** 解答した本日の問題の日付（JST） */
    day: date("day").notNull(),
    /** どの形式の本日の問題への解答か（`dailyProblems.tableFormat`） */
    tableFormat: varchar("table_format", { length: 10 })
      .$type<TableFormat>()
      .notNull()
      .default("yonma"),
    /** 正解したか（クライアントが採点した結果） */
    isCorrect: boolean("is_correct").notNull(),
    /** NULLは旧記録。以下の詳細列を既定値で埋めない。 */
    detailVersion: smallint("detail_version"),
    outcome: text("outcome").$type<"answered" | "gaveUp">(),
    requireYaku: boolean("require_yaku"),
    requireHanFu: boolean("require_han_fu"),
    exactHan: boolean("exact_han"),
    requireFuForMangan: boolean("require_fu_for_mangan"),
    submitted: jsonb("submitted").$type<SubmittedDailyAnswer>(),
    scoreResult:
      text("score_result").$type<Exclude<FieldJudgement, "notJudged">>(),
    hanResult: text("han_result").$type<FieldJudgement>(),
    fuResult: text("fu_result").$type<FieldJudgement>(),
    yakuResult: text("yaku_result").$type<FieldJudgement>(),
    /** 統計はこの判定を使う。isCorrectは端末が表示した正誤のまま。 */
    judgedCorrect: boolean("judged_correct"),
    judgeError: text("judge_error").$type<
      "ineligible" | (typeof ARCHIVE_REBUILD_ERRORS)[number]
    >(),
    /** 正解だけを比較する。gaveUpでも適格なら比較し、選出時情報なしはNULL。 */
    snapshotConsistent: boolean("snapshot_consistent"),
    scoringVersion: smallint("scoring_version"),
    source: text("source"),
    client: jsonb("client").$type<DailyAnswerClient>(),
    revision: text("revision"),
    /** 最初に解答した日時 */
    answeredAt: timestamp("answered_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "daily_problem_answers_pk",
      columns: [table.userId, table.day, table.tableFormat],
    }),
    foreignKey({
      name: "daily_problem_answers_problem_fk",
      columns: [table.day, table.tableFormat],
      foreignColumns: [dailyProblems.day, dailyProblems.tableFormat],
    }),
    // 外側のIS TRUEで、NULLを含む中途半端な状態も拒否する。
    // スナップショット有無との整合性とJSON内部は、書き込み側の検証が担う。
    check(
      "daily_problem_answers_chk_detail",
      sql`(
      (${table.detailVersion} IS NULL AND ${table.outcome} IS NULL
        AND ${table.requireYaku} IS NULL AND ${table.requireHanFu} IS NULL
        AND ${table.exactHan} IS NULL AND ${table.requireFuForMangan} IS NULL
        AND ${table.submitted} IS NULL AND ${table.scoreResult} IS NULL
        AND ${table.hanResult} IS NULL AND ${table.fuResult} IS NULL AND ${table.yakuResult} IS NULL
        AND ${table.judgedCorrect} IS NULL AND ${table.judgeError} IS NULL
        AND ${table.snapshotConsistent} IS NULL AND ${table.scoringVersion} IS NULL
        AND ${table.source} IS NULL AND ${table.client} IS NULL AND ${table.revision} IS NULL)
      OR
      (${table.detailVersion} = 1
        AND ${table.requireYaku} IS NOT NULL AND ${table.requireHanFu} IS NOT NULL
        AND ${table.exactHan} IS NOT NULL AND ${table.requireFuForMangan} IS NOT NULL
        AND ${table.scoringVersion} > 0
        AND ${table.source} IN (${sqlInList(PRACTICE_PROBLEM_SOURCES)})
        AND jsonb_typeof(${table.client}) = 'object'
        AND ((${table.outcome} = 'answered' AND jsonb_typeof(${table.submitted}) = 'object')
          OR (${table.outcome} = 'gaveUp' AND ${table.submitted} IS NULL))
        AND (
          (${table.judgeError} IN ('ineligible', ${sqlInList(ARCHIVE_REBUILD_ERRORS)})
            AND ${table.scoreResult} IS NULL AND ${table.hanResult} IS NULL
            AND ${table.fuResult} IS NULL AND ${table.yakuResult} IS NULL
            AND ${table.judgedCorrect} IS NULL AND ${table.snapshotConsistent} IS NULL)
          OR
          (${table.judgeError} IS NULL AND ${table.outcome} = 'gaveUp'
            AND ${table.scoreResult} IS NULL AND ${table.hanResult} IS NULL
            AND ${table.fuResult} IS NULL AND ${table.yakuResult} IS NULL
            AND ${table.judgedCorrect} IS FALSE)
          OR
          (${table.judgeError} IS NULL AND ${table.outcome} = 'answered'
            AND ${table.scoreResult} IN ('correct', 'incorrect')
            AND ${table.hanResult} IN (${sqlInList(FIELD_JUDGEMENTS)})
            AND ${table.fuResult} IN (${sqlInList(FIELD_JUDGEMENTS)})
            AND ${table.yakuResult} IN (${sqlInList(FIELD_JUDGEMENTS)})
            AND (${table.hanResult} = 'notJudged') = (NOT ${table.requireHanFu})
            AND (${table.yakuResult} = 'notJudged') = (NOT ${table.requireYaku})
            AND (${table.requireHanFu} OR ${table.fuResult} = 'notJudged')
            AND (NOT (${table.requireHanFu} AND ${table.requireFuForMangan}) OR ${table.fuResult} <> 'notJudged')
            AND ${table.judgedCorrect} = (${table.scoreResult} = 'correct'
              AND ${table.hanResult} <> 'incorrect' AND ${table.fuResult} <> 'incorrect'
              AND ${table.yakuResult} <> 'incorrect'))
        ))
    ) IS TRUE`,
    ),
  ],
).enableRLS();

export type DailyProblemAnswer = typeof dailyProblemAnswers.$inferSelect;

/**
 * 出題した問題の誤りの報告 — 利用者 × 保存した問題
 * 問題報告
 *
 * @description
 * ログイン済みの利用者が、出題された問題（和了形・聴牌形の点数計算、本日の問題）の
 * 正解や盤面の誤りを運営へ知らせたもの。利用者の通報（`reports`）とは別物で、
 * 他の利用者ではなく `practice_problems` の行に結び付く。受付は
 * `lib/problem-reports/create-problem-report.ts`、届くと運営者へメールで知らせ
 * （`lib/problem-reports/notify.ts`）、管理画面で対応済み・対応不要のどちらかで閉じる。
 * 書くのも読むのもサーバー（直 DB 接続）だけで、クライアントからは読み書きさせない
 * （作成マイグレーションで RLS を有効にし、`rls_policies.sql` で deny all）。
 *
 * - `status` — `open`（未対応）/ `resolved`（対応した）/ `dismissed`（対応不要）
 * - 同じ人 × 同じ問題の未対応は 1 件（部分ユニーク `uq_problem_reports_open_per_reporter`）
 * - 退会はソフトデリートで auth.users を残すので、報告した人が退会しても行は残る
 *
 * @design `problem_id` は `practice_problems` を RESTRICT で参照する
 * 報告された問題の盤面を消すと、報告が何を指していたか分からなくなる。保存問題の
 * 掃除をするときは、報告に使った行を残す（`daily_problems` と同じ理由）。
 */
export const problemReports = pgTable(
  "problem_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 報告された問題（`practice_problems.id`） */
    problemId: uuid("problem_id")
      .notNull()
      .references(() => practiceProblems.id, { onDelete: "restrict" }),
    /** 報告した人の auth.users(id)（Supabase SQL で FK を定義。物理削除で NULL） */
    reporterId: uuid("reporter_id"),
    /** 理由（features の `problem-reports/problem-report.ts` の `PROBLEM_REPORT_REASONS`） */
    reason: varchar("reason", { length: 30 }).notNull(),
    /** 詳細（任意。「その他」では必須） */
    detail: text("detail"),
    /** 報告した画面（`PROBLEM_REPORT_CONTEXTS`） */
    context: text("context").notNull(),
    /** 正解をどこまで見せた時点の報告か（`ProblemReportStage`） */
    stage: text("stage").notNull(),
    /**
     * 受付の時点で利用者に出していた正解とルール設定
     *
     * @design 正解はサーバーが受付時に組み立て直して残し、クライアントからは受け取らない
     * `practice_problems` は盤面だけを持ち、正解は読み戻すたびに現行の採点で
     * 組み立て直す（採点の修正に追随させるため）。そのままでは、採点を直した後に
     * 「何が誤って出ていたか」が残らないので、報告の受付時に報告者のルール設定で
     * 組み立てた正解をここに写す。サーバーの採点は同じデプロイのクライアントと同じ
     * コードなので、受付時に組み立てれば画面に出ていたものと同じになる（どのデプロイかは
     * `revision`）。クライアントが正解を送る形は、検証しきれない自由な JSON を
     * 受け取ることになるので採らない。組み立てに失敗しても報告は受け付け、理由を残す
     * （`lib/problem-reports/snapshot.ts`）。
     */
    snapshot: jsonb("snapshot").notNull().$type<ProblemReportSnapshot>(),
    /** 届いた入口（`PRACTICE_PROBLEM_SOURCES`。web の Server Action は `web`） */
    source: text("source").notNull(),
    /** 対応の状態 */
    status: varchar("status", { length: 20 })
      .notNull()
      .default(ProblemReportStatus.Open),
    /** 閉じたときの管理者のメモ */
    resolutionNote: text("resolution_note"),
    /** 閉じた管理者の auth.users(id)（Supabase SQL で FK を定義。物理削除で NULL） */
    resolvedBy: uuid("resolved_by"),
    /** 閉じた日時 */
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    /** 報告した日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("idx_problem_reports_status_created").on(
      table.status,
      table.createdAt,
    ),
    index("idx_problem_reports_problem").on(table.problemId),
    // アカウントごとの 1 日の上限（直近 24 時間の件数）を数える
    index("idx_problem_reports_reporter_created").on(
      table.reporterId,
      table.createdAt,
    ),
    // 同じ人 × 同じ問題の未対応は 1 件。重ねて送っても ON CONFLICT DO NOTHING で
    // 行を増やさず、メールも増えない（スパム対策の最後の段。他の段は
    // create-problem-report.ts のモジュール TSDoc）
    uniqueIndex("uq_problem_reports_open_per_reporter")
      .on(table.reporterId, table.problemId)
      .where(sql`${table.status} = ${sqlInList([ProblemReportStatus.Open])}`),
    check(
      "problem_reports_chk_reason",
      sql`${table.reason} IN (${sqlInList(PROBLEM_REPORT_REASONS)})`,
    ),
    check(
      "problem_reports_chk_context",
      sql`${table.context} IN (${sqlInList(PROBLEM_REPORT_CONTEXTS)})`,
    ),
    check(
      "problem_reports_chk_source",
      sql`${table.source} IN (${sqlInList(PRACTICE_PROBLEM_SOURCES)})`,
    ),
    check(
      "problem_reports_chk_status",
      sql`${table.status} IN (${sqlInList(PROBLEM_REPORT_STATUSES)})`,
    ),
  ],
).enableRLS();

export type ProblemReport = typeof problemReports.$inferSelect;
export type NewProblemReport = typeof problemReports.$inferInsert;

/**
 * アプリの利用の記録（管理画面でアプリを使っている人を見分ける）
 * アプリ利用記録
 *
 * @description
 * アプリ向け API（`/api/mobile/v1/*`）の認証を通った要求から、ユーザーごとに
 * 「初めてアプリで使った日時」「最後にアプリで使った日時」と、最後に使った OS・版を
 * 1 人 1 行で持つ。書くのは `lib/mobile-api/app-usage.ts` だけで、読むのは管理画面だけ。
 * 「使った」はサーバーと通信したことで、認証の付いた API を呼ばない使い方は数えない。
 * 記録を始める前の利用は無く、推定でも埋めない（行が無い = 未記録）。
 *
 * @design OS と版は要求の申告（偽れる）
 * ヘッダ `X-App-Platform` / `X-App-Version` の値をそのまま持つ。管理画面に出す
 * だけで、回数制限・特典・記録の可否には使わない（`lib/mobile-api/platform.ts`
 * の TSDoc と同じ方針）。ヘッダの無い要求（画面確認用の web 版）は記録しない。
 *
 * @design `profiles` に列を足さず別の表にする
 * `profiles` は更新のたびに `updated_at` を書き換えるトリガを持ち、退会の工程が
 * 行をロックする。利用のたびに書くとプロフィールの更新日時が動き、ロックも
 * 取り合う。ユーザー名を決める前の人（`profiles` の行が無い）も記録したい。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 * 退会の工程（`lib/users/delete-account.ts`）は auth.users をソフトデリートするので
 * CASCADE は発火しない。行は退会の工程が明示的に消し、退会を受け付けた後の書き込みは
 * `writeAsAccount` が止める（`lib/mobile-api/app-usage.ts`）。
 */
export const appUsage = pgTable(
  "app_usage",
  {
    /** auth.users(id) */
    userId: uuid("user_id").primaryKey(),
    /** 最後に使った OS（`ios` / `android`） */
    platform: varchar("platform", { length: 20 }).notNull(),
    /** 最後に使った版（`1.1.0` の形。読めない値なら NULL） */
    appVersion: varchar("app_version", { length: 32 }),
    /** 初めてアプリで使った日時（記録を始めてから） */
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    /** 最後にアプリで使った日時（1 日に 1 回程度に間引いて書く） */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "app_usage_chk_platform",
      sql`${table.platform} IN (${sqlInList(MOBILE_APP_PLATFORMS)})`,
    ),
  ],
).enableRLS();

export type AppUsage = typeof appUsage.$inferSelect;

/**
 * 利用規約への同意の記録（1 行 = 1 会員 × 1 つの版）
 * 利用規約同意記録
 *
 * @description
 * ユーザー名の登録（web とアプリ）が、表示した版への同意を `explicit` で書く。
 * 現行版（`lib/legal/terms.ts` の `CURRENT_TERMS_VERSION`）の行が無い会員は、
 * 他の利用者に見える文字や画像を書く経路で止まる（`lib/legal/terms-acceptance.ts`
 * の `requireCurrentTermsAcceptance`）。判定と記録はそのファイルだけが行う。
 *
 * @design `profiles` の列にせず専用の表にする
 * 列だと最新の版しか残らず、いつどの版に同意したかの履歴が消える。
 *
 * @design 主キーは `(user_id, terms_version)` の複合
 * 行を id で指す用途が無いので、`id` + 一意制約の代わりに複合主キーにして
 * 列を 1 つ減らす（一意性は同じ）。同じ版の 2 度目の記録は何もしない
 * （`ON CONFLICT DO NOTHING`）ので、最初に記録した日時が残る。
 *
 * @design `method` で `explicit` と `deemed` を分ける
 * `explicit` は利用者が同意の表示を見てチェックした、`deemed` は聞かれていない
 * （規約の「利用をもって同意とみなす」による）。チェックしていない人を
 * チェックしたことにしない。「明示的に同意した人は誰か」に `explicit` の行だけで
 * 答えられる。記録を始める前からの会員は、表を作ったマイグレーションが
 * `deemed` で入れた。
 *
 * @design `platform` は申告で、分からなければ NULL
 * web は `web`、アプリは要求のヘッダ `X-App-Platform` の値（`ios` / `android`）。
 * ヘッダが無ければ NULL にし、`ios` に倒さない — 画面確認用の web 版
 * （react-native-web）はヘッダを付けない。推定で埋めない（`app_usage` と同じ方針）。
 * 申告なので権利の判定には使わない。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 * 退会の工程（`lib/users/delete-account.ts`）は auth.users をソフトデリートするので
 * CASCADE は発火しない。行は退会の工程が明示的に消す。
 */
export const termsAcceptances = pgTable(
  "terms_acceptances",
  {
    /** auth.users(id) */
    userId: uuid("user_id").notNull(),
    /** 同意した規約の版（改定日 `YYYY-MM-DD`） */
    termsVersion: varchar("terms_version", { length: 10 }).notNull(),
    /** 記録した場所（`web` / `ios` / `android`。分からなければ NULL） */
    platform: varchar("platform", { length: 20 }),
    /** 同意の取り方（`explicit` / `deemed`） */
    method: varchar("method", { length: 10 }).notNull(),
    /** 同意またはみなしを記録した日時 */
    createdAt: createdAtColumn(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.termsVersion] }),
    check(
      "terms_acceptances_chk_method",
      sql`${table.method} IN (${sqlInList(TERMS_ACCEPTANCE_METHODS)})`,
    ),
    check(
      "terms_acceptances_chk_platform",
      sql`${table.platform} IS NULL OR ${table.platform} IN (${sqlInList(TERMS_ACCEPTANCE_PLATFORMS)})`,
    ),
    check(
      "terms_acceptances_chk_version_format",
      sql`${table.termsVersion} ~ '^\\d{4}-\\d{2}-\\d{2}$'`,
    ),
  ],
).enableRLS();

export type TermsAcceptance = typeof termsAcceptances.$inferSelect;
export type NewTermsAcceptance = typeof termsAcceptances.$inferInsert;

/**
 * 役の解答の記録 — 役を選んで答えた 1 回の解答 × 利用者
 * 役の解答記録
 *
 * @description
 * ログイン済みの利用者が、役を選んで答える練習（和了形の点数計算の役を答える設定・
 * 役別の練習・役の練習）で解答するたびに 1 行。持つのは役ごとの結果だけ:
 * 選べた役（`correct`）・見落とした役（`missed`）・誤って選んだ役（`wrong`）。
 * マイページの「苦手な役」の分析（features の `yaku-weakness/analysis.ts`）だけが読む。
 * 記録は本人にしか見せない（管理画面にも出さない）。書くのも読むのもサーバー
 * （直 DB 接続）だけで、クライアントからは読み書きさせない（RLS を有効にして
 * ポリシーを置かない）。受付は `lib/yaku-answers/`。
 *
 * @design 盤面・点数の回答・正誤の総合を持たない
 * 分析に要るのは役ごとの結果だけ。盤面を結び付けると、保存問題の掃除と退会の工程に
 * 連動が増え、利用者に「何を保存しているか」を説明する範囲も広がる。判定は端末が
 * 行ったものをそのまま受ける — 見るのは本人だけで、偽って得をする相手がいない
 * （サーバーは役 ID の形だけを検証する）。
 *
 * @design 利用者ごとに新しい 200 件だけ残す（`YAKU_ANSWER_RECORD_LIMIT`）
 * 保存のたびに、その利用者の古い行を消す。苦手の判定を最近の解答に限り、行数を
 * 利用者数 × 200 で頭打ちにする。本人はマイページから全件を消せる。
 *
 * @design 役 ID は文字列の配列で、DB 側で enum 化しない
 * 役の追加はコード側（core の `SCORE_YAKU_NAME_MAP`。キーは追加だけ）で完結させる。
 * 形（英字で始まる英数字）と件数だけを CHECK で制約する。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 * 退会の工程（`lib/users/delete-account.ts`）は auth.users をソフトデリートするので
 * CASCADE は発火しない。行は退会の工程が明示的に消す。
 */
export const yakuAnswerRecords = pgTable(
  "yaku_answer_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** 成立していて、選べた役の ID */
    correct: text("correct").array().notNull(),
    /** 成立していたが、選ばなかった役の ID（見落とし） */
    missed: text("missed").array().notNull(),
    /** 成立していないのに選んだ役の ID（誤選択） */
    wrong: text("wrong").array().notNull(),
    /** 届いた入口（`PRACTICE_PROBLEM_SOURCES`） */
    source: text("source").notNull(),
    /** 解答を受け付けた日時 */
    answeredAt: timestamp("answered_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // 利用者ごとの新しい順の読み出しと、古い行の削除に使う
    index("idx_yaku_answer_records_user_answered").on(
      table.userId,
      table.answeredAt,
    ),
    check(
      "yaku_answer_records_chk_source",
      sql`${table.source} IN (${sqlInList(PRACTICE_PROBLEM_SOURCES)})`,
    ),
    // 1 回の解答に並ぶ役は 3 つの列を合わせて 1 つ以上・各列 20 以下。
    // 役 ID の形は英字で始まる英数字（中身の妥当性は受付の検証が見る）
    check(
      "yaku_answer_records_chk_yaku",
      sql`cardinality(${table.correct}) <= 20
        AND cardinality(${table.missed}) <= 20
        AND cardinality(${table.wrong}) <= 20
        AND cardinality(${table.correct}) + cardinality(${table.missed}) + cardinality(${table.wrong}) >= 1
        AND array_to_string(${table.correct} || ${table.missed} || ${table.wrong}, ',') ~ '^[A-Za-z][A-Za-z0-9]*(,[A-Za-z][A-Za-z0-9]*)*$'`,
    ),
  ],
).enableRLS();

export type YakuAnswerRecordRow = typeof yakuAnswerRecords.$inferSelect;

/**
 * 利用した日の記録 — 1 行 = 1 人が何かの機能を使った 1 日（JST）
 * 利用日記録
 *
 * @description
 * ログイン済みの利用者が、練習・チャレンジ・レッスン・本日の問題のどれかを使った日を
 * 1 人 1 日 1 行で持つ。管理画面のアクティブユーザー（日ごとの人数・期間内の人数）だけが
 * 読む。書くのは `lib/activity-days/record.ts` だけで、どの操作を「使った」と数えるかの
 * 一覧もそこにある。
 *
 * @design 既存の表から数えず、専用の表に書く
 * 利用の大半を占める和了形・聴牌形の点数計算は、利用者ごとの行をどこにも残さない:
 * 保存問題（`practice_problems`）は保存者の ID を持たず、回数の表
 * （`practice_quota_usage`）は回数無制限の人では増えない。チャレンジの成績・レッスンの
 * 完了・本日の問題の解答だけを数えると、練習だけを使う人が全員「使っていない」になる。
 *
 * @design 持つのは「誰が・どの日に」だけ。何を何回使ったかは持たない
 * 人数を数えるのに要るのはこの 2 つだけ。機能ごとの内訳や回数を持つと、1 問ごとの
 * 書き込みが要り（今は 1 人 1 日 1 回）、利用者に「何を保存しているか」を説明する
 * 範囲も広がる。
 *
 * @design 記録を始める前の日は埋めない（行が無い = 未記録）
 * チャレンジの成績などから過去の日を埋めると、練習だけの人を数えない日と数える日が
 * 同じグラフに並び、記録の開始が利用の増加に見える。読む側は最初の行の日より前を
 * 「0 人」ではなく「不明」として扱う。
 *
 * @design `day` は JST の日付
 * 回数制限・本日の問題と同じ境界（`@mahjong-scoring/features/jst`）。
 *
 * @design `user_id` → auth.users の FK は Supabase SQL で定義（CASCADE）
 * 退会の工程（`lib/users/delete-account.ts`）は auth.users をソフトデリートするので
 * CASCADE は発火しない。行は退会の工程が明示的に消す — 退会した人は過去の日の人数からも
 * 抜ける。
 */
export const userActivityDays = pgTable(
  "user_activity_days",
  {
    /** auth.users(id) への外部キー（Supabase SQL で定義） */
    userId: uuid("user_id").notNull(),
    /** JST の日付 */
    day: date("day").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.day] }),
    // 期間（日付の範囲）での読み出しに使う。主キーは user_id が先頭で効かない
    index("idx_user_activity_days_day").on(table.day),
  ],
).enableRLS();

export type UserActivityDay = typeof userActivityDays.$inferSelect;
