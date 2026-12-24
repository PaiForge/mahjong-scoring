-- Foreign Keys and Grants
-- Applied by scripts/migrate.ts on Supabase environments.

-- =============================================================================
-- クライアントロールの既定権限を落とす（以降の GRANT だけを有効にするため）
-- =============================================================================
-- Supabase は `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES
-- TO anon, authenticated, service_role` を既定で持つ。public に作った表は
-- 何も書かなくても anon / authenticated に全権限が付いた状態で生まれ、
-- publishable key だけで PostgREST（/rest/v1/<table>）越しに読み書きできる。
--
-- つまりこのファイルの GRANT 文は「権限を与えている」のではなく、既定で全部
-- 付いているものに註釈を書いていただけだった。GRANT 行を消しても権限は減らない。
-- 実際に効かせるには、先に全部剥がしてから必要な分だけ付け直す必要がある。
--
-- 新しい表が増えても閉じたままになるよう、表を列挙せず public スキーマ全体を
-- 走査する。いまクライアントロールに権限を付けている表は 1 つも無い。web も
-- アプリも表を直接読み書きせず（supabase-js は認証と Storage だけ）、読み書きは
-- すべてサーバーの直 DB 接続が行う。本番の Data API（PostgREST）も無効にしてある
-- が、設定は戻せるので権限の側でも閉じておく。クライアントに読ませる表を作るなら、
-- ここに GRANT を足し、rls-coverage.test.ts の許可リストにも足す。
DO $$
DECLARE
  target regclass;
BEGIN
  FOR target IN
    SELECT c.oid::regclass
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm')
  LOOP
    EXECUTE format('REVOKE ALL ON %s FROM anon, authenticated', target);
  END LOOP;
END;
$$;

-- 上の一括 REVOKE は、いま在る表にしか効かない。新しい表はマイグレーションで
-- 作られてからこのファイルが流れるまでの間、既定の権限を持ったまま公開される。
-- 既定の権限そのものからクライアントロールを外し、これから作るものも閉じて生まれる
-- ようにする（どこまで付くかはプロジェクトの作成時期で違い、2026-12 の本番は
-- 表・シーケンスに全権限、関数に EXECUTE が付く状態だった）。
--
-- 関数は表と違い、スキーマ単位の既定に加えて全スキーマ共通の既定で PUBLIC に
-- EXECUTE が付く。スキーマ単位の REVOKE は全スキーマ共通の分を打ち消せないので、
-- PUBLIC からは全スキーマ共通の既定で外す（このアプリのマイグレーションが関数を
-- 作るのは public だけ）。トリガー関数は発火時に EXECUTE を確かめないので影響しない。
-- クライアントから呼ばせたい関数を作るときは、その関数に明示的に GRANT する。
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- profiles.id → auth.users(id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_id_fkey'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_id_fkey
      FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT;
  END IF;
END;
$$;

-- profiles はクライアントロールに何も付与しない（冒頭の一括 REVOKE のまま閉じる）。
-- 読み書きはすべてサーバが Drizzle の直 DB 接続で行い、クライアント（web・アプリ）は
-- PostgREST 越しに profiles を読まない。
--
-- 書き込み: 行には banned_at / deleted_at / username のようにサーバだけが決めてよい
-- 列が同居しており、own-row の RLS では列を区別できない（以前は INSERT / UPDATE を
-- 付けていたため、BAN の印を自分で消す・予約語や形式の検証を通らない username を
-- 名乗る、といった書き換えが PostgREST 越しにできた）。
--
-- 読み取り: 以前は anon / authenticated に SELECT を付けていた。RLS は行
-- （deleted_at IS NULL）しか絞れず列を絞れないため、publishable key だけで全利用者の
-- id・SNS・banned_at・hidden_from_leaderboard を列挙でき、公開プロフィール
-- （getPublicProfileByUsername）が隠す BAN 中の利用者も見えた（2026-11 の監査）。
-- 他の利用者に見せる列はサーバのクエリが選んで返す。

-- =============================================================================
-- challenge_results
-- =============================================================================

-- FK constraint: challenge_results.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'challenge_results_user_id_fkey'
  ) THEN
    ALTER TABLE public.challenge_results
      ADD CONSTRAINT challenge_results_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- 読み書きともサーバー（savePracticeResult ほか、直 DB 接続）だけが行う。
-- クライアントロールには何も付与しない（冒頭の一括 REVOKE のまま閉じる）。
-- INSERT を許すと、リーダーボードと昇級判定の入力を publishable key だけで
-- 捏造できてしまう。

-- =============================================================================
-- challenge_best_scores
-- =============================================================================

-- FK constraint: challenge_best_scores.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'challenge_best_scores_user_id_fkey'
  ) THEN
    ALTER TABLE public.challenge_best_scores
      ADD CONSTRAINT challenge_best_scores_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- 同上。この表はリーダーボードの表示元（leaderboard-queries.ts）であり、
-- 昇級判定（rank-evaluation.ts）が参照するスコアの正典でもある。

-- =============================================================================
-- moderation_actions
-- =============================================================================

-- FK constraint: moderation_actions.actor_id → auth.users(id) ON DELETE RESTRICT
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'moderation_actions_actor_id_fkey'
  ) THEN
    ALTER TABLE public.moderation_actions
      ADD CONSTRAINT moderation_actions_actor_id_fkey
      FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
  END IF;
END;
$$;

-- FK constraint: moderation_actions.target_id → auth.users(id) ON DELETE RESTRICT
-- 対象が利用者でない行（広告・お知らせ・トラッキング ID）は target_id が NULL で、
-- 対象は target_key に持つ。FK は NULL を検査しないので、この制約は利用者の行にだけ効く。
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'moderation_actions_target_id_fkey'
  ) THEN
    ALTER TABLE public.moderation_actions
      ADD CONSTRAINT moderation_actions_target_id_fkey
      FOREIGN KEY (target_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
  END IF;
END;
$$;

-- =============================================================================
-- user_activity_log
-- =============================================================================

-- FK constraint: user_activity_log.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_activity_log_user_id_fkey'
  ) THEN
    ALTER TABLE public.user_activity_log
      ADD CONSTRAINT user_activity_log_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- =============================================================================
-- exp_events
-- =============================================================================

-- FK constraint: exp_events.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'exp_events_user_id_fkey'
  ) THEN
    ALTER TABLE public.exp_events
      ADD CONSTRAINT exp_events_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- Note: the partial unique index `uq_exp_events_source_pair ON exp_events
-- (source, source_id) WHERE source_id IS NOT NULL` is declared in schema.ts
-- and created by the generated Drizzle migration. Keeping it there (rather
-- than here) prevents schema/DB drift across regenerations.

-- 読み書きともサーバーだけが行う。クライアントロールには何も付与しない。

-- =============================================================================
-- user_exp
-- =============================================================================

-- FK constraint: user_exp.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_exp_user_id_fkey'
  ) THEN
    ALTER TABLE public.user_exp
      ADD CONSTRAINT user_exp_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- 読み書きともサーバーだけが行う。クライアントロールには何も付与しない。

-- =============================================================================
-- lesson_completions
-- =============================================================================

-- FK constraint: lesson_completions.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'lesson_completions_user_id_fkey'
  ) THEN
    ALTER TABLE public.lesson_completions
      ADD CONSTRAINT lesson_completions_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- 読み書きとも Server Action の直 DB 接続だけ（rls_policies.sql 参照）。
-- クライアントロールには何も付与しない。

-- =============================================================================
-- announcements
-- =============================================================================
-- 公開コンテンツだが、読むのもサーバー（お知らせの画面・sitemap・アプリ向け API）
-- だけで、クライアントは表を直接読まない。クライアントロールには何も付与しない。
-- auth.users への FK は無し。書き込みは管理画面の直 DB 接続のみ。

-- =============================================================================
-- user_ranks
-- =============================================================================

-- FK constraint: user_ranks.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_ranks_user_id_fkey'
  ) THEN
    ALTER TABLE public.user_ranks
      ADD CONSTRAINT user_ranks_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- 読み書きともサーバーだけ（昇級判定と各画面の表示）。クライアントロールには
-- 何も付与しない。

-- =============================================================================
-- user_roles
-- =============================================================================
-- 管理者判定の根拠となる表。クライアントロールには一切の権限を持たせない。
-- Supabase は `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES
-- TO anon, authenticated, service_role` を既定で持つため、GRANT を書かなかった
-- 表にも全権限が自動で付く。明示的に REVOKE しない限り閉じない。
REVOKE ALL ON TABLE public.user_roles FROM anon, authenticated;

-- =============================================================================
-- ad_creatives / ad_creative_translations / ad_network_settings
-- =============================================================================
-- ネイティブ広告はサーバーだけが読み書きする（rls_policies.sql 参照）。
REVOKE ALL ON TABLE public.ad_creatives FROM anon, authenticated;
REVOKE ALL ON TABLE public.ad_creative_translations FROM anon, authenticated;
REVOKE ALL ON TABLE public.ad_network_settings FROM anon, authenticated;

-- =============================================================================
-- stripe_customers / purchases / stripe_webhook_events / apple_notification_events
-- =============================================================================
-- 有料プラン。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会（auth.users の削除）で顧客対応と購入記録は一緒に消える。返金はしない
-- （規約に明記）。Stripe 側の顧客・決済記録は会計のため残る。

-- FK constraint: stripe_customers.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'stripe_customers_user_id_fkey'
  ) THEN
    ALTER TABLE public.stripe_customers
      ADD CONSTRAINT stripe_customers_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- FK constraint: purchases.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'purchases_user_id_fkey'
  ) THEN
    ALTER TABLE public.purchases
      ADD CONSTRAINT purchases_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.stripe_customers FROM anon, authenticated;
REVOKE ALL ON TABLE public.purchases FROM anon, authenticated;
REVOKE ALL ON TABLE public.stripe_webhook_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.apple_notification_events FROM anon, authenticated;

-- =============================================================================
-- practice_quota_usage
-- =============================================================================
-- 練習の無料枠の消費記録。サーバーだけが読み書きする（rls_policies.sql 参照）。

-- FK constraint: practice_quota_usage.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'practice_quota_usage_user_id_fkey'
  ) THEN
    ALTER TABLE public.practice_quota_usage
      ADD CONSTRAINT practice_quota_usage_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.practice_quota_usage FROM anon, authenticated;

-- =============================================================================
-- benefit_grants
-- =============================================================================
-- 特典の手動付与。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会で付与は消える。付与した管理者は moderation_actions.actor_id と同じく
-- RESTRICT（付与の記録から管理者を辿れなくしない）。

-- FK constraint: benefit_grants.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'benefit_grants_user_id_fkey'
  ) THEN
    ALTER TABLE public.benefit_grants
      ADD CONSTRAINT benefit_grants_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- FK constraint: benefit_grants.granted_by → auth.users(id) ON DELETE RESTRICT
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'benefit_grants_granted_by_fkey'
  ) THEN
    ALTER TABLE public.benefit_grants
      ADD CONSTRAINT benefit_grants_granted_by_fkey
      FOREIGN KEY (granted_by) REFERENCES auth.users(id) ON DELETE RESTRICT;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.benefit_grants FROM anon, authenticated;

-- 顧客への CASCADE FK は Drizzle が作成。予約・販売条件を公開しない。
REVOKE ALL ON TABLE public.billing_checkouts FROM anon, authenticated;

-- =============================================================================
-- notifications
-- =============================================================================
-- サイト内通知。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会で本人宛ての通知は消える。

-- FK constraint: notifications.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'notifications_user_id_fkey'
  ) THEN
    ALTER TABLE public.notifications
      ADD CONSTRAINT notifications_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.notifications FROM anon, authenticated;

-- =============================================================================
-- user_blocks
-- =============================================================================
-- 本人のブロックの設定。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会はソフトデリートで auth.users を残すので、行は退会の処理が明示的に消す。

-- FK constraint: user_blocks.blocker_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_blocks_blocker_id_fkey'
  ) THEN
    ALTER TABLE public.user_blocks
      ADD CONSTRAINT user_blocks_blocker_id_fkey
      FOREIGN KEY (blocker_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- FK constraint: user_blocks.blocked_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_blocks_blocked_id_fkey'
  ) THEN
    ALTER TABLE public.user_blocks
      ADD CONSTRAINT user_blocks_blocked_id_fkey
      FOREIGN KEY (blocked_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.user_blocks FROM anon, authenticated;

-- =============================================================================
-- reports
-- =============================================================================
-- 利用者による通報。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会はソフトデリートで auth.users を残すので、通常はどの FK も発火しない。
-- auth.users を物理削除したときだけ、通報者・対応者は NULL に、通報された人の
-- 行は消える（相手のいない通報は対応のしようがない）。

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reports_reporter_id_fkey'
  ) THEN
    ALTER TABLE public.reports
      ADD CONSTRAINT reports_reporter_id_fkey
      FOREIGN KEY (reporter_id) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reports_target_user_id_fkey'
  ) THEN
    ALTER TABLE public.reports
      ADD CONSTRAINT reports_target_user_id_fkey
      FOREIGN KEY (target_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reports_resolved_by_fkey'
  ) THEN
    ALTER TABLE public.reports
      ADD CONSTRAINT reports_resolved_by_fkey
      FOREIGN KEY (resolved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.reports FROM anon, authenticated;

-- =============================================================================
-- problem_reports
-- =============================================================================
-- 出題した問題の誤りの報告。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会はソフトデリートで auth.users を残すので、通常はどの FK も発火しない。
-- auth.users を物理削除したときだけ、報告者・対応者は NULL になる（報告は問題に
-- 結び付くもので、報告者が消えても調べる価値は残る）。問題（practice_problems）への
-- FK は Drizzle のマイグレーションが RESTRICT で定義する。

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'problem_reports_reporter_id_fkey'
  ) THEN
    ALTER TABLE public.problem_reports
      ADD CONSTRAINT problem_reports_reporter_id_fkey
      FOREIGN KEY (reporter_id) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'problem_reports_resolved_by_fkey'
  ) THEN
    ALTER TABLE public.problem_reports
      ADD CONSTRAINT problem_reports_resolved_by_fkey
      FOREIGN KEY (resolved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.problem_reports FROM anon, authenticated;

-- =============================================================================
-- daily_problem_answers
-- =============================================================================
-- 本日の問題の解答の記録。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会はソフトデリートで CASCADE しないので、退会の工程（delete-account.ts）が
-- 明示的に消す。auth.users を物理削除したときだけ CASCADE で消える。
-- daily_problems はユーザーに紐づかないので FK も GRANT も持たない。

-- FK constraint: daily_problem_answers.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'daily_problem_answers_user_id_fkey'
  ) THEN
    ALTER TABLE public.daily_problem_answers
      ADD CONSTRAINT daily_problem_answers_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.daily_problem_answers FROM anon, authenticated;

-- =============================================================================
-- app_usage
-- =============================================================================
-- アプリの利用の記録。サーバーだけが読み書きする（rls_policies.sql 参照）。
-- 退会はソフトデリートで CASCADE しないので、退会の工程（delete-account.ts）が
-- 明示的に消す。auth.users を物理削除したときだけ CASCADE で消える。

-- FK constraint: app_usage.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'app_usage_user_id_fkey'
  ) THEN
    ALTER TABLE public.app_usage
      ADD CONSTRAINT app_usage_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.app_usage FROM anon, authenticated;

-- =============================================================================
-- terms_acceptances
-- =============================================================================
-- 利用規約への同意の記録（1 行 = 1 会員 × 1 つの版）。サーバーだけが読み書きする
-- （rls_policies.sql 参照）。退会はソフトデリートで CASCADE しないので、退会の工程
-- （delete-account.ts）が明示的に消す。auth.users を物理削除したときだけ CASCADE で消える。

-- FK constraint: terms_acceptances.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'terms_acceptances_user_id_fkey'
  ) THEN
    ALTER TABLE public.terms_acceptances
      ADD CONSTRAINT terms_acceptances_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.terms_acceptances FROM anon, authenticated;

-- =============================================================================
-- yaku_answer_records
-- =============================================================================
-- 役の解答の記録（1 行 = 役を選んで答えた 1 回の解答）。サーバーだけが読み書きする
-- （rls_policies.sql 参照）。退会はソフトデリートで CASCADE しないので、退会の工程
-- （delete-account.ts）が明示的に消す。auth.users を物理削除したときだけ CASCADE で消える。

-- FK constraint: yaku_answer_records.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'yaku_answer_records_user_id_fkey'
  ) THEN
    ALTER TABLE public.yaku_answer_records
      ADD CONSTRAINT yaku_answer_records_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.yaku_answer_records FROM anon, authenticated;

-- =============================================================================
-- user_activity_days
-- =============================================================================
-- 利用した日の記録（1 行 = 1 人が何かの機能を使った 1 日）。サーバーだけが読み書きする
-- （rls_policies.sql 参照）。退会はソフトデリートで CASCADE しないので、退会の工程
-- （delete-account.ts）が明示的に消す。auth.users を物理削除したときだけ CASCADE で消える。

-- FK constraint: user_activity_days.user_id → auth.users(id) ON DELETE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_activity_days_user_id_fkey'
  ) THEN
    ALTER TABLE public.user_activity_days
      ADD CONSTRAINT user_activity_days_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

REVOKE ALL ON TABLE public.user_activity_days FROM anon, authenticated;
