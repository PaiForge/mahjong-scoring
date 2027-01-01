/**
 * 専用スキーマの統合テスト（`createIsolatedSchemaTestDb`）に流す、表ごとの
 * マイグレーションの組
 * テスト用マイグレーションの組
 *
 * 複数のテストが使う表だけを置く。その表を変えるマイグレーションを足したら
 * ここへ足す（テストごとに並べると、足し忘れたテストだけが古い表で走る）。
 * 1 か所でしか使わない表は、そのテストに直接書く。
 *
 * このモジュールはテスト専用。
 */

/** 退会の受付（`account_deletions`。`writeAsAccount` が読む） */
export const ACCOUNT_DELETIONS_MIGRATIONS = [
  "20261008085348_create_account_deletions.sql",
  "20261008222040_add_apple_refresh_tokens.sql",
] as const;

/** 保存問題（`practice_problems`） */
export const PRACTICE_PROBLEMS_MIGRATIONS = [
  "20261115230546_create_practice_problems.sql",
  "20261231031230_add_practice_problems_public_id.sql",
  "20270101015846_allow_admin_practice_problem_source.sql",
] as const;

/** 管理画面で作成した問題（{@link PRACTICE_PROBLEMS_MIGRATIONS} の後に流す） */
export const CURATED_PROBLEMS_MIGRATIONS = [
  "20270101015848_create_curated_problems.sql",
] as const;

/** 本日の問題（{@link PRACTICE_PROBLEMS_MIGRATIONS} の後に流す） */
export const DAILY_PROBLEMS_MIGRATIONS = [
  "20261117104232_create_daily_problems.sql",
  "20261117223813_add_daily_problem_visibility.sql",
  "20261122001626_add_daily_answer_statistics.sql",
  "20261231111957_add_table_format_to_daily_problems.sql",
] as const;
