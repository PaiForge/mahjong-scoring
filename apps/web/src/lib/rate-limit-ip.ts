/**
 * IP ベースのインメモリレートリミッター。
 * Server Action（未認証エンドポイント）向けの固定ウィンドウ方式。
 * IPレートリミッター
 *
 * 制限事項:
 * - インメモリ（Map）ベースのため、マルチインスタンス環境ではインスタンス間で
 *   レートリミットの状態が共有されない。
 * - Serverless 環境（Vercel Functions 等）ではコールドスタートごとにストアが
 *   リセットされるため、制限の精度が低下する。
 * - Supabase サーバーサイドのレートリミットとの二重防御により、上記制限の
 *   影響を緩和している。
 *
 * TODO: 本番環境のスケール時には Redis（Upstash 等）ベースの実装に移行し、
 * インスタンス間で状態を共有できるようにする。
 */

export interface IpRateLimitConfig {
  readonly maxRequests: number;
  readonly windowMs: number;
}

interface Entry {
  count: number;
  resetAt: number;
}

const store = new Map<string, Entry>();

/**
 * 期限切れの記録を捨てる。
 *
 * 時刻を引数で受けるのは、呼び出し元の判定と同じ瞬間を見るため。ここで
 * 時計を読み直すと、掃除と許可判定がミリ秒単位でずれた時刻を見ることになり、
 * ちょうど境界に当たった記録を「掃除では期限切れ、判定では有効」と
 * 食い違って扱いうる。
 */
function cleanup(now: number) {
  for (const [key, entry] of store) {
    if (now >= entry.resetAt) {
      store.delete(key);
    }
  }
}

/** テスト用: ストアをリセットする */
export function _resetStore() {
  store.clear();
}

/**
 * 指定 IP・アクションの組み合わせがレートリミット内かを判定する。
 * IPレートリミットチェック
 *
 * @param ip - クライアント IP
 * @param action - アクションキー（例: `'signIn'`）
 * @param config - レートリミット設定
 * @param now - 判定に使う現在時刻（ミリ秒）。既定は `Date.now()`
 *
 * `now` を引数に出しているのは、ウィンドウの境界（`resetAt` ちょうど）で
 * 許可するか拒むかという、この関数の一番きわどい分岐をテストが直接
 * 指定できるようにするため。時計を関数の中だけで読んでいると、境界の検証に
 * タイマーの差し替えが要る上、掃除と判定で別々の時刻を見る余地が残る。
 */
export function checkIpRateLimit(
  ip: string,
  action: string,
  config: Readonly<IpRateLimitConfig>,
  now: number = Date.now(),
): { allowed: boolean } {
  cleanup(now);

  const key = `${ip}:${action}`;
  const entry = store.get(key);

  if (!entry || now >= entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + config.windowMs });
    return { allowed: true };
  }

  if (entry.count < config.maxRequests) {
    entry.count++;
    return { allowed: true };
  }

  return { allowed: false };
}

/** 各アクションのレートリミット設定 */
export const IP_RATE_LIMITS = {
  yakuPractice: { maxRequests: 60, windowMs: 60_000 },
  signIn: { maxRequests: 10, windowMs: 300_000 },
  signUp: { maxRequests: 5, windowMs: 300_000 },
  // メールでの登録の、アドレス単位の回数（`enforceEmailRateLimit`）。登録のたびに
  // 未確認の古い登録を作り直すので、認証サーバーの「同じユーザーへの確認メールは
  // 60 秒に 1 回」が効かない。その代わりの上限（lib/users/email-sign-up.ts）。
  // 打ち間違いの直しと再送を合わせても 1 時間に 5 回は届かない
  signUpPerAddress: { maxRequests: 5, windowMs: 3_600_000 },
  forgotPassword: { maxRequests: 3, windowMs: 300_000 },
  resendEmail: { maxRequests: 3, windowMs: 300_000 },
  resetPassword: { maxRequests: 5, windowMs: 300_000 },
  username: { maxRequests: 5, windowMs: 300_000 },
  deleteAccount: { maxRequests: 5, windowMs: 300_000 },
  // アカウントのページのログイン方法。外すのは本人の操作 1 回ずつで、
  // 付け替えでも 2〜3 回。メールを送る 2 つは認証サーバーの送信間隔
  // （60 秒）とも二重に掛かる
  unlinkLoginIdentity: { maxRequests: 10, windowMs: 600_000 },
  requestEmailChange: { maxRequests: 5, windowMs: 600_000 },
  requestPasswordSetup: { maxRequests: 3, windowMs: 300_000 },
  uploadAvatar: { maxRequests: 5, windowMs: 600_000 },
  deleteAvatar: { maxRequests: 5, windowMs: 600_000 },
  // 管理画面の広告画像。管理者しか通らないが、差し替えを続けて試す運用を
  // 妨げない程度に緩めにする
  uploadAdImage: { maxRequests: 30, windowMs: 600_000 },
  updateProfile: { maxRequests: 10, windowMs: 600_000 },
  updateLeaderboardVisibility: { maxRequests: 20, windowMs: 600_000 },
  updateBlocks: { maxRequests: 30, windowMs: 600_000 },
  // 1 件ごとに運営者へメールが飛ぶので、ブロックより絞る
  reportUser: { maxRequests: 10, windowMs: 600_000 },
  // 出題した問題の誤りの報告。1 問を解いて気付いたときに押す操作で、人の手では
  // 10 分に数回も届かない。IP とアカウントの両方で数える（Server Action が両方を
  // 掛ける）。インメモリの枠はインスタンスごとで厳密でないので、DB で数える
  // アカウントごとの上限（20 件 / 24 時間）と、同じ問題への未対応 1 件の制約を
  // 重ねる（lib/problem-reports/create-problem-report.ts のモジュール TSDoc）
  reportProblem: { maxRequests: 5, windowMs: 600_000 },
  // 未ログインで叩けるメール送信。Resend の送信枠（アカウント単位）を
  // 1 つの IP に食い潰されないよう短い窓で絞る
  contact: { maxRequests: 3, windowMs: 60_000 },
  // エンドレス練習の 1 問ごとの消費。本来の上限は無料枠（1 日 3〜5 問）と
  // Pro の無制限で決まるので、ここは連打や自動化を止める網だけ。1 問に
  // 数秒は掛かるため、10 分で 120 回なら人の操作は引っ掛からない
  beginPracticeQuestion: { maxRequests: 120, windowMs: 600_000 },
  // 盤面に戻ってきたときの残数の取り直し（消費しない）。戻る操作の回数
  // だけ増えるので、出題の網とは別に数えて互いの枠を食い合わせない
  peekPracticeQuota: { maxRequests: 120, windowMs: 600_000 },
  // Stripe Checkout の作成と完了の着地。Stripe 側に顧客・Session を作る操作
  // なので、連打や自動化で Stripe の API を叩かせない
  createCheckoutSession: { maxRequests: 5, windowMs: 600_000 },
  completeCheckout: { maxRequests: 10, windowMs: 600_000 },
  // 通知の既読化。一覧を順に開くと 1 件ずつ飛ぶので、人の操作が
  // 引っ掛からない程度に取る
  markNotificationsRead: { maxRequests: 60, windowMs: 600_000 },
  // チャレンジの開始。呼ぶたびに challenge_attempts へ 1 行作るので、連打や
  // 自動化で行を増やし続けさせない。1 回は最短でも数十秒掛かり、すぐ
  // やり直しても 10 分で 60 回には届かない
  beginChallenge: { maxRequests: 60, windowMs: 600_000 },
  // アプリが起動・復帰・ログインのたびに読むアカウント状態。書き込みは
  // しないので、認証サーバーへの問い合わせを連打させない程度に取る
  readMobileAccount: { maxRequests: 60, windowMs: 600_000 },
  // アプリの自分の順位の閲覧。期間の切り替えと画面へ戻るたびに続けて飛ぶので、
  // 人の操作が届かない程度に広く取る
  readLeaderboard: { maxRequests: 300, windowMs: 600_000 },
  // 記録付きチャレンジの回答（アプリの回答 API と web の answerChallenge が
  // 同じ枠を使う。web はアカウント単位だけで数える — IP で数えない理由は
  // lib/challenge/actions.ts のモジュール TSDoc）。1 回のチャレンジで数十問、
  // 通信の失敗で同じ回答を送り直すこともあるので、人の操作が届かない程度に
  // 広く取る。届かないことの根拠（2026-10）: 制限時間 60 秒で、回答ごとに
  // 正誤表示 800ms（ANSWER_FEEDBACK_DURATION_MS）が競技時間に数えられるため、
  // 考える時間が 0 でも 1 回は 75 問が上限。1 回は開始のカウントダウン 3 秒 +
  // 60 秒 + 結果ページを挟むので 10 分に 8 回が上限で、理論上の天井は
  // 8 × 75 = 600。実際は 1 問に 1.5〜3 秒掛かり 8 × 20〜40 = 160〜320 で、
  // 同じアカウントの別タブやアプリと併用しても 1 人の手は 2 倍にならない。
  // 弾かれた要求は数えない（checkIpRateLimit は上限で止まる）ので、送り直しは
  // 通った分だけ数える。開始の枠（beginChallenge 60 回 / 10 分）とは
  // 60 × 75 ≫ 600 なので、自動化にはこちらが先に掛かる
  answerChallenge: { maxRequests: 600, windowMs: 600_000 },
  // アプリのチャレンジの状態の取り直し・時間切れの問題の取得。
  // 裏から戻る・通信が戻るたびに飛ぶ
  readChallenge: { maxRequests: 300, windowMs: 600_000 },
  // チャレンジの一時停止・再開（アプリの一時停止の API と web の pauseChallenge が
  // 同じ枠を使う）。呼ぶたびに挑戦行をロックして書き換えるので、連打や自動化を
  // 止める。人の操作は停止と再開で 2 回、中止の確認の開け閉めやアプリが裏に回る
  // たびに飛んでも 10 分で数十回に届かない。web はアカウント単位だけで数える
  pauseChallenge: { maxRequests: 120, windowMs: 600_000 },
  // チャレンジの確定（アプリの確定の API と web の savePracticeResult /
  // submitExamResult が同じ枠を使う）。失敗の送り直し（数回）を含めても、
  // 人の操作の開始の回数（10 分で十数回）を超えない。web はアカウント単位
  // だけで数える（enforceUserRateLimit の TSDoc）
  finishChallenge: { maxRequests: 60, windowMs: 600_000 },
  // アプリが画面を開くたびに読む進み具合
  readMobileProgress: { maxRequests: 120, windowMs: 600_000 },
  // アプリがマイページを開くたび・前面に戻るたびに読む
  readMobileMypage: { maxRequests: 120, windowMs: 600_000 },
  // アプリのマイレコード（ダッシュボードの選び直し・全履歴のページ送り）。
  // 期間や土俵を切り替えるたびに飛ぶ
  readMobileRecords: { maxRequests: 300, windowMs: 600_000 },
  // アプリ（iOS）の通知の一覧。画面を開くたび・戻るたびと「さらに読み込む」で飛ぶ
  readMobileNotifications: { maxRequests: 120, windowMs: 600_000 },
  // アプリのお知らせの未読。ホーム・マイページ・通知の画面が開くたび・戻るたびに
  // 読む（通知の一覧と同じ頻度）。通知の一覧と別に数え、「さらに読み込む」を
  // 続けて押しても未読の印が止まらないようにする
  readMobileUnreadAnnouncements: { maxRequests: 120, windowMs: 600_000 },
  // アプリのレッスン完了の記録（未送信分の送り直しを含む）
  completeLessons: { maxRequests: 60, windowMs: 600_000 },
  // アプリが Apple でログインした直後に認可コードを預ける。ログイン 1 回に
  // 1 度（失敗の送り直しを含めて数回）しか飛ばない。Apple への問い合わせを伴う
  saveAppleToken: { maxRequests: 20, windowMs: 600_000 },
  // アプリがプラン画面を開くたび・購入の後に読むプランの状態
  readMobilePlan: { maxRequests: 120, windowMs: 600_000 },
  // 認証なしの販売中の商品の一覧。ゲストの練習の入口が開くたびに読む
  readMobilePlanOffers: { maxRequests: 120, windowMs: 600_000 },
  // 認証なしのお知らせの一覧と 1 件。一覧は画面を開くたびと「さらに読み込む」、
  // 1 件は記事を開くたびに飛ぶ。公開の記事を読むだけなので、販売中の商品の
  // 一覧（readMobilePlanOffers）と同じ値で連打や自動化だけを止める。一覧と
  // 1 件は別に数え、記事を続けて開いても一覧の読み直しが止まらないようにする
  readMobileAnnouncements: { maxRequests: 120, windowMs: 600_000 },
  readMobileAnnouncement: { maxRequests: 120, windowMs: 600_000 },
  // 認証なしの昇級試験の合格ライン。試験の説明画面を開くたびに読む。
  // 誰が読んでも同じ値なので、readMobilePlanOffers と同じ値で連打だけを止める
  readMobileExamGoals: { maxRequests: 120, windowMs: 600_000 },
  // 認証なしのアプリの最低バージョン。起動時と前面に戻るたびに読む。
  // 誰が読んでも同じ値なので、readMobilePlanOffers と同じ値で連打だけを止める
  readMobileAppVersion: { maxRequests: 120, windowMs: 600_000 },
  // アプリの購入と復元の取引の記録。復元は持っている取引を数件まとめて
  // 送るので、その分だけ余裕を持たせる。Apple の証明書の確認を伴う
  recordAppleTransaction: { maxRequests: 30, windowMs: 600_000 },
  // Android アプリの購入の記録。購入直後の送信と起動時の送り直しが届く。
  // Apple の取引の記録と同じ値で揃える（Play への問い合わせを伴う）
  recordGooglePurchase: { maxRequests: 30, windowMs: 600_000 },
  // アプリのエンドレス練習の 1 問ごとの消費と残数の取り直し。web の
  // beginPracticeQuestion / peekPracticeQuota と同じ理由で同じ値
  mobileBeginPracticeQuestion: { maxRequests: 120, windowMs: 600_000 },
  mobilePeekPracticeQuota: { maxRequests: 120, windowMs: 600_000 },
  // アプリの本日の問題の読み取りと解答の記録。ホームを開くたび・盤面に
  // 戻るたびに読み、解き直しのたびに解答が飛ぶ。残数の取り直し
  // （mobilePeekPracticeQuota）と同じ値で連打や自動化だけを止める。読み取りと
  // 記録は別に数え、解き直しを続けても今日の問題の読み直しが止まらないようにする
  readMobileDailyProblem: { maxRequests: 120, windowMs: 600_000 },
  recordMobileDailyProblemAnswer: { maxRequests: 120, windowMs: 600_000 },
  // 出題した問題の保存（web の POST /api/practice-problems とアプリの
  // POST /api/mobile/v1/practice-problems が同じ枠を使う）。1 問出すごとに
  // 1 回飛ぶので、出題の消費（beginPracticeQuestion）と同じ値。web の入口も
  // 認証の後にアカウント単位の枠を掛ける — IP の枠だけだと、回線を変えれば
  // 1 アカウントで枠を増やせる。枠はインメモリでインスタンスごとなので、
  // 全体の厳密な上限ではない（このモジュールの頭の制限事項）
  archivePracticeProblem: { maxRequests: 120, windowMs: 600_000 },
  // 問題の公開 URL の発行（web の POST /api/problems とアプリの POST
  // /api/mobile/v1/problems が同じ枠を使う）。人が共有のために押す操作で、
  // 出題のたびには飛ばない。同じ問題を発行し直しても行は増えないが、手作りの盤面を
  // 送れば行が増えるので、出題の保存より絞る。IP とアカウントの両方で数える
  issueProblemPermalink: { maxRequests: 30, windowMs: 600_000 },
  // 役の解答の記録（web の POST /api/yaku-answers とアプリの POST
  // /api/mobile/v1/yaku-answers が同じ枠を使う）。役を選んで答えるたびに 1 回飛ぶ。
  // 役の練習のチャレンジは 1 分に十数問を解くので、出題の保存の倍にする
  recordYakuAnswer: { maxRequests: 240, windowMs: 600_000 },
  // アプリの「苦手な役」の読み取り。画面を開くたびに読む
  readMobileYakuAnswers: { maxRequests: 60, windowMs: 600_000 },
  // 役の解答の記録の全消去（web の Server Action とアプリの API が同じ枠を使う）
  clearYakuAnswers: { maxRequests: 10, windowMs: 600_000 },
} as const;

/**
 * Server Action 用の IP レートリミットガード。
 * 制限超過時は `{ error: 'rateLimited' }` を返し、許可時は undefined を返す。
 * IPレートリミットガード
 *
 * @param ip - クライアント IP（`getClientIp()` の戻り値）
 * @param key - アクションキー（例: `'signIn'`）
 * @param config - レートリミット設定
 */
/**
 * レートリミット超過を表すエラーコード
 *
 * これを返すアクションは `ActionResult` の union にこの型を含める。
 */
export type RateLimitErrorCode = "rateLimited";

export function checkIpRateLimitGuard(
  ip: string | undefined,
  key: string,
  config: Readonly<IpRateLimitConfig>,
): { error: RateLimitErrorCode } | undefined {
  const effectiveIp = ip ?? "unknown";
  const { allowed } = checkIpRateLimit(effectiveIp, key, config);
  if (!allowed) {
    return { error: "rateLimited" };
  }
  return undefined;
}

/**
 * Server Action 用の IP レートリミットラッパー。
 * `getClientIp()` の呼び出しとガード判定を一括で行い、
 * 制限超過時は `{ error: 'rateLimited' }` を返す。
 * IPレートリミット一括チェック
 *
 * @param key - アクションキー（`IP_RATE_LIMITS` のキー）
 * @param config - レートリミット設定（省略時は `IP_RATE_LIMITS[key]`）
 */
export async function enforceIpRateLimit(
  key: keyof typeof IP_RATE_LIMITS,
  config: Readonly<IpRateLimitConfig> = IP_RATE_LIMITS[key],
): Promise<{ error: RateLimitErrorCode } | undefined> {
  const { getClientIp } = await import("./client-ip");
  const ip = await getClientIp();
  return checkIpRateLimitGuard(ip, key, config);
}

/**
 * ログイン済みのユーザー単位のレートリミット。
 * 制限超過時は `{ error: 'rateLimited' }` を返し、許可時は undefined を返す。
 * ユーザーレートリミット
 *
 * IP の枠と同じストアで数え、キーに `user:` を付けて混ざらないようにする。
 * 同じアクションキーを使えば、アプリ向け API（`authorizeMobileRequest` の
 * ユーザーの段）と web の Server Action が 1 つのアカウントで同じ枠を数える。
 *
 * IP ではなくアカウントで数えるのは、弾かれると取り返しの付かない書き込み
 * （web の結果送信は数秒の間に数回送り直すだけで、通らなければ記録が失われる）
 * を、同じ回線を共有する他人の操作に巻き込ませないため。
 *
 * @param userId - 認証済みのユーザー ID
 * @param key - アクションキー（`IP_RATE_LIMITS` のキー）
 * @param config - レートリミット設定（省略時は `IP_RATE_LIMITS[key]`）
 */
export function enforceUserRateLimit(
  userId: string,
  key: keyof typeof IP_RATE_LIMITS,
  config: Readonly<IpRateLimitConfig> = IP_RATE_LIMITS[key],
): { error: RateLimitErrorCode } | undefined {
  return checkIpRateLimitGuard(`user:${userId}`, key, config);
}

/**
 * メールアドレス単位のレートリミット。
 * 制限超過時は `{ error: 'rateLimited' }` を返し、許可時は undefined を返す。
 * アドレスレートリミット
 *
 * IP の枠と同じストアで数え、キーに `email:` を付けて混ざらないようにする。
 * アドレスは小文字にし前後の空白を落として数える（認証サーバーも同じアドレスと
 * みなす表記の違いで枠を分けない）。登録済みかどうかに関係なく数えるので、
 * 超えたことを返してもアドレスの有無は漏れない。
 *
 * @param email - 利用者が入力したメールアドレス
 * @param key - アクションキー（`IP_RATE_LIMITS` のキー）
 * @param config - レートリミット設定（省略時は `IP_RATE_LIMITS[key]`）
 */
export function enforceEmailRateLimit(
  email: string,
  key: keyof typeof IP_RATE_LIMITS,
  config: Readonly<IpRateLimitConfig> = IP_RATE_LIMITS[key],
): { error: RateLimitErrorCode } | undefined {
  return checkIpRateLimitGuard(
    `email:${email.trim().toLowerCase()}`,
    key,
    config,
  );
}
