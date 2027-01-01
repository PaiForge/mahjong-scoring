-- RLS Policies and Triggers
-- Applied by scripts/migrate.ts on Supabase environments.
-- All statements are convergent-idempotent (safe to run multiple times).

ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;

-- ポリシーは 1 つも置かない。読み書きはサーバ（Drizzle の直 DB 接続）だけが行う
-- （理由は foreign_keys_and_grants.sql の profiles の節を参照）。GRANT が無くても
-- 全行を読むポリシーを残すと、GRANT を戻した瞬間に全利用者が列挙できる状態へ戻る。
-- 下の DROP は既存環境から旧ポリシーを取り除くために残す（冪等）。
DROP POLICY IF EXISTS "profiles_select_policy" ON "profiles";
DROP POLICY IF EXISTS "profiles_insert_policy" ON "profiles";
DROP POLICY IF EXISTS "profiles_update_policy" ON "profiles";

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS profiles_updated_at ON "profiles";
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON "profiles"
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================================
-- challenge_results
-- =============================================================================
ALTER TABLE "challenge_results" ENABLE ROW LEVEL SECURITY;

-- 読み取りのポリシーも持たない。読み書きはサーバー（直 DB 接続）だけで、
-- クライアントロールには GRANT も無い（foreign_keys_and_grants.sql 冒頭）。
-- ポリシーを残すと、GRANT を戻した瞬間に開く状態になる。以前は本人の行を読む
-- ポリシーがあったが、どのクライアントも使っていなかった。下の DROP は既存環境から
-- 旧ポリシーを取り除くために残す（冪等）。以下の own-row の読み取りも同じ。
DROP POLICY IF EXISTS "challenge_results_select" ON "challenge_results";

-- INSERT ポリシーは意図的に持たない。書き込みは savePracticeResult
-- （サーバーの直 DB 接続、RLS バイパス）のみ。own-row の WITH CHECK は
-- 「誰の行か」しか見ず「スコアが正しいか」は見ないため、クライアントに
-- INSERT を許すと満点行をいくらでも積める。GRANT と二重に閉じる
-- （既に付与済みの DB からポリシーを取り除くため DROP は残す）。
DROP POLICY IF EXISTS "challenge_results_insert" ON "challenge_results";

-- =============================================================================
-- challenge_best_scores
-- =============================================================================
ALTER TABLE "challenge_best_scores" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "challenge_best_scores_select" ON "challenge_best_scores";

-- 読み取りも含め、ポリシーは意図的に持たない（challenge_results と同じ理由）。
-- この表はリーダーボードの表示元であり昇級判定が読むスコアの正典なので、
-- 値を書けるのはサーバーだけにする。
DROP POLICY IF EXISTS "challenge_best_scores_insert" ON "challenge_best_scores";
DROP POLICY IF EXISTS "challenge_best_scores_update" ON "challenge_best_scores";

-- =============================================================================
-- moderation_actions
-- =============================================================================
ALTER TABLE "moderation_actions" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "moderation_actions_deny_all" ON "moderation_actions";
CREATE POLICY "moderation_actions_deny_all" ON "moderation_actions"
  USING (false);

-- =============================================================================
-- user_activity_log
-- =============================================================================
ALTER TABLE "user_activity_log" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_activity_log_deny_all" ON "user_activity_log";
CREATE POLICY "user_activity_log_deny_all" ON "user_activity_log"
  USING (false);

-- =============================================================================
-- exp_events
-- =============================================================================
-- 読み書きともサーバーだけ。ポリシーは持たない（challenge_results と同じ理由）。
ALTER TABLE "exp_events" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exp_events_select" ON "exp_events";

-- =============================================================================
-- user_exp
-- =============================================================================
-- 読み書きともサーバーだけ。ポリシーは持たない（challenge_results と同じ理由）。
-- EXP のランキングを作るときも、他の利用者に見せる値はサーバーのクエリが選んで
-- 返す（全行を読むポリシーは、列を絞れないので全員分の全列を見せてしまう）。
ALTER TABLE "user_exp" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_exp_select" ON "user_exp";

-- =============================================================================
-- lesson_completions
-- =============================================================================
-- 読み書きとも Server Action（サーバーの直 DB 接続）だけが行うので、ポリシーは
-- 持たない（完了を取り消す操作も無い。退会時の削除もサーバー）。
ALTER TABLE "lesson_completions" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lesson_completions_select" ON "lesson_completions";

-- =============================================================================
-- announcements
-- =============================================================================
-- 公開コンテンツだが、読むのもサーバー（published の行だけを選ぶ）で、
-- 作成・更新・削除も管理画面のサーバーアクションが直 DB 接続で行う。
-- クライアントは表を直接読まないので、ポリシーは持たない。
ALTER TABLE "announcements" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "announcements_select_published" ON "announcements";

DROP TRIGGER IF EXISTS announcements_updated_at ON "announcements";
CREATE TRIGGER announcements_updated_at
  BEFORE UPDATE ON "announcements"
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================================
-- user_ranks
-- =============================================================================
-- 読み書きともサーバー（昇級判定と各画面の表示、直 DB 接続）だけ。ポリシーは持たない。
ALTER TABLE "user_ranks" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_ranks_select" ON "user_ranks";

-- =============================================================================
-- user_roles
-- =============================================================================
-- 管理者判定（`requireAdmin()`）の唯一の根拠となる表。クライアントからは
-- 読み書きとも一切許可しない。ロールの付与は DB へ直接 INSERT する運用
-- （README / CLAUDE.md 参照）で、アプリは直 DB 接続で読むため RLS を通らない。
--
-- `USING (false)` は WITH CHECK を省略しているため INSERT にも適用される
-- （Postgres は WITH CHECK 省略時に USING 式を新規行の検査にも使う）。
-- GRANT を剥がすだけでは不十分 — Supabase の `ALTER DEFAULT PRIVILEGES` が
-- 新規テーブルに anon / authenticated への全権限を自動付与するため、
-- 表を作り直しただけで再び開く。RLS 側にも拒否を宣言して二重に閉じる。
ALTER TABLE "user_roles" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_roles_deny_all" ON "user_roles";
CREATE POLICY "user_roles_deny_all" ON "user_roles"
  USING (false);

ALTER TABLE "challenge_attempts" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- ad_creatives / ad_creative_translations
-- =============================================================================
-- ネイティブ広告。読み込み（各画面の描画）も書き込み（管理画面）もサーバーが
-- 直 DB 接続で行うため、クライアントには読み書きとも許可しない。未掲載の広告
-- （is_active = false の下書き）や遷移先をクライアントから覗かせない。
ALTER TABLE "ad_creatives" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ad_creatives_deny_all" ON "ad_creatives";
CREATE POLICY "ad_creatives_deny_all" ON "ad_creatives"
  USING (false);

ALTER TABLE "ad_creative_translations" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ad_creative_translations_deny_all" ON "ad_creative_translations";
CREATE POLICY "ad_creative_translations_deny_all" ON "ad_creative_translations"
  USING (false);

-- トラッキング ID も同じくサーバーだけが読む
ALTER TABLE "ad_network_settings" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ad_network_settings_deny_all" ON "ad_network_settings";
CREATE POLICY "ad_network_settings_deny_all" ON "ad_network_settings"
  USING (false);

-- =============================================================================
-- stripe_customers / purchases / stripe_webhook_events / apple_notification_events
-- =============================================================================
-- 有料プラン。Stripe の顧客対応・購入記録・Webhook と App Store Server
-- Notification の重複排除は、読み込み（特典の判定・マイページの購入履歴）も
-- 書き込み（Checkout 完了・Webhook・アプリ内課金の記録・通知）もサーバーが
-- 直 DB 接続で行う。クライアントに Stripe や Apple の ID を読ませる理由がなく、
-- 購入行を書き換えられれば特典を自分で付けられるため、読み書きとも許可しない。
ALTER TABLE "stripe_customers" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "stripe_customers_deny_all" ON "stripe_customers";
CREATE POLICY "stripe_customers_deny_all" ON "stripe_customers"
  USING (false);

ALTER TABLE "purchases" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "purchases_deny_all" ON "purchases";
CREATE POLICY "purchases_deny_all" ON "purchases"
  USING (false);

ALTER TABLE "stripe_webhook_events" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "stripe_webhook_events_deny_all" ON "stripe_webhook_events";
CREATE POLICY "stripe_webhook_events_deny_all" ON "stripe_webhook_events"
  USING (false);

ALTER TABLE "apple_notification_events" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "apple_notification_events_deny_all" ON "apple_notification_events";
CREATE POLICY "apple_notification_events_deny_all" ON "apple_notification_events"
  USING (false);

-- =============================================================================
-- practice_quota_usage
-- =============================================================================
-- 練習の無料枠の消費記録。増やすのは Server Action（直 DB 接続）だけで、
-- クライアントが読み書きできると自分の消費を消せるため、読み書きとも許可しない。
ALTER TABLE "practice_quota_usage" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "practice_quota_usage_deny_all" ON "practice_quota_usage";
CREATE POLICY "practice_quota_usage_deny_all" ON "practice_quota_usage"
  USING (false);

-- =============================================================================
-- benefit_grants
-- =============================================================================
-- 特典の手動付与。読み込み（特典の判定・マイページ）も書き込み（管理画面）も
-- サーバーが直 DB 接続で行う。付与行を書ければ特典を自分で付けられるため、
-- 読み書きとも許可しない。
ALTER TABLE "benefit_grants" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "benefit_grants_deny_all" ON "benefit_grants";
CREATE POLICY "benefit_grants_deny_all" ON "benefit_grants"
  USING (false);

-- Checkout の予約と販売条件はサーバー専用。クライアントは読み書きできない。
ALTER TABLE "billing_checkouts" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "billing_checkouts_deny_all" ON "billing_checkouts";
CREATE POLICY "billing_checkouts_deny_all" ON "billing_checkouts" USING (false);

-- =============================================================================
-- notifications
-- =============================================================================
-- サイト内通知。一覧・未読数・既読化はサーバー（Server Action / Route Handler）が
-- 直 DB 接続で本人の行だけを扱う。クライアントに直接読ませる経路が無く、
-- 書き込みを許すと他人宛ての通知を作れるため、読み書きとも許可しない。
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_deny_all" ON "notifications";
CREATE POLICY "notifications_deny_all" ON "notifications"
  USING (false);

-- =============================================================================
-- account_deletions
-- =============================================================================
-- 退会の要求と進み具合。受付・処理・状態の確認はすべてサーバーが直 DB 接続で
-- 行う。書ければ他人を退会処理中にできるため、読み書きとも許可しない。
ALTER TABLE "account_deletions" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "account_deletions_deny_all" ON "account_deletions";
CREATE POLICY "account_deletions_deny_all" ON "account_deletions"
  USING (false);

-- =============================================================================
-- apple_refresh_tokens
-- =============================================================================
-- 退会時に Apple の連携を取り消すためのトークン（暗号化済み）。保存も取り消しも
-- サーバーが直 DB 接続で行う。読み書きとも許可しない。
ALTER TABLE "apple_refresh_tokens" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "apple_refresh_tokens_deny_all" ON "apple_refresh_tokens";
CREATE POLICY "apple_refresh_tokens_deny_all" ON "apple_refresh_tokens"
  USING (false);

-- =============================================================================
-- user_blocks
-- =============================================================================
-- 誰が誰をブロックしたか。相手に知らせない約束なので、クライアントからは
-- 読ませない。読み書きはサーバーが直 DB 接続で行う。
ALTER TABLE "user_blocks" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_blocks_deny_all" ON "user_blocks";
CREATE POLICY "user_blocks_deny_all" ON "user_blocks"
  USING (false);

-- =============================================================================
-- reports
-- =============================================================================
-- 誰が誰を通報したか。通報した人を相手に知らせない約束なので、クライアントからは
-- 読ませない。受付も管理画面もサーバーが直 DB 接続で行う。
ALTER TABLE "reports" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reports_deny_all" ON "reports";
CREATE POLICY "reports_deny_all" ON "reports"
  USING (false);

-- =============================================================================
-- problem_reports
-- =============================================================================
-- 出題した問題の誤りの報告。誰がどの問題を報告したかは運営だけが見るもので、
-- クライアントからは読ませない。受付も管理画面もサーバーが直 DB 接続で行う。
-- 作成マイグレーションでも有効化する。既定権限を剥がす前に表が公開される隙間を作らない。
ALTER TABLE "problem_reports" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "problem_reports_deny_all" ON "problem_reports";
CREATE POLICY "problem_reports_deny_all" ON "problem_reports"
  USING (false);

-- =============================================================================
-- practice_problems
-- =============================================================================
-- 出題した問題の保存。書くのはサーバー（直 DB 接続）だけで、クライアントには
-- 読み書きさせない。ポリシーを置かずに RLS だけ有効にする（ポリシーが無ければ
-- クライアントロールの行は 0 件）。権限は foreign_keys_and_grants.sql 冒頭の
-- 一括 REVOKE が閉じるので GRANT も足さない。
-- 作成マイグレーションでも有効化する。既定権限を剥がす前に表が公開される隙間を作らない。
ALTER TABLE "practice_problems" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- daily_problems
-- =============================================================================
-- 日付ごとの本日の問題。選ぶのも読むのもサーバー（直 DB 接続）だけで、
-- クライアントには読み書きさせない（書ければその日の問題を差し替えられる）。
-- practice_problems と同じく、ポリシーを置かずに RLS だけ有効にし、GRANT も足さない。
-- 作成マイグレーションでも有効化する。
ALTER TABLE "daily_problems" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- curated_problems
-- =============================================================================
-- 管理画面で作成した問題の一覧とメモ。書くのも読むのも管理画面のサーバー
-- （直 DB 接続）だけで、クライアントには読み書きさせない（メモは運営の内部の記録）。
-- practice_problems と同じく、ポリシーを置かずに RLS だけ有効にし、GRANT も足さない。
-- 作成マイグレーションでも有効化する。
ALTER TABLE "curated_problems" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- daily_problem_answers
-- =============================================================================
-- 本日の問題の解答の記録。書くのも読むのもサーバー（直 DB 接続）だけで、
-- クライアントには読み書きさせない（書ければ最初の解答を書き換えられる）。
-- practice_problems と同じく、ポリシーを置かずに RLS だけ有効にし、GRANT も足さない。
-- 作成マイグレーションでも有効化する。
ALTER TABLE "daily_problem_answers" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- practice_problem_facet_sets / practice_problem_facets
-- =============================================================================
-- 保存問題から計算した分類用の属性。書くのも読むのもサーバー（直 DB 接続）だけで、
-- クライアントには読み書きさせない（利用者の情報は持たないが、書ければ分類と
-- 統計の入力を書き換えられる）。practice_problems と同じく、ポリシーを置かずに
-- RLS だけ有効にし、GRANT も足さない。作成マイグレーションでも有効化する。
ALTER TABLE "practice_problem_facet_sets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "practice_problem_facets" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- app_usage
-- =============================================================================
-- アプリの利用の記録（最後に使った日時・OS・版）。書くのはアプリ向け API の認証、
-- 読むのは管理画面で、どちらもサーバー（直 DB 接続）だけ。クライアントには
-- 読み書きさせない。practice_problems と同じく、ポリシーを置かずに RLS だけ
-- 有効にし、GRANT も足さない。作成マイグレーションでも有効化する。
ALTER TABLE "app_usage" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- terms_acceptances
-- =============================================================================
-- 利用規約への同意の記録。書くのはユーザー名の登録、読むのは書き込み経路の
-- 安全網、消すのは退会の工程で、どれもサーバー（直 DB 接続）だけ。同意の有無は
-- 公開情報ではないので、クライアントには読み書きさせない。practice_problems と
-- 同じく、ポリシーを置かずに RLS だけ有効にし、GRANT も足さない。作成
-- マイグレーションでも有効化する。
ALTER TABLE "terms_acceptances" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- yaku_answer_records
-- =============================================================================
-- 役の解答の記録。書くのは解答の受付、読むのはマイページの「苦手な役」、消すのは
-- 本人の操作と退会の工程で、どれもサーバー（直 DB 接続）だけ。記録は本人にしか
-- 見せないので、クライアントには読み書きさせない。practice_problems と同じく、
-- ポリシーを置かずに RLS だけ有効にし、GRANT も足さない。作成マイグレーションでも
-- 有効化する。
ALTER TABLE "yaku_answer_records" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- user_activity_days
-- =============================================================================
-- 利用した日の記録。書くのは各機能の入口、読むのは管理画面のアクティブユーザー、
-- 消すのは退会の工程で、どれもサーバー（直 DB 接続）だけ。クライアントには
-- 読み書きさせない。practice_problems と同じく、ポリシーを置かずに RLS だけ有効にし、
-- GRANT も足さない。作成マイグレーションでも有効化する。
ALTER TABLE "user_activity_days" ENABLE ROW LEVEL SECURITY;
