import type { AuthStatus } from "../auth/use-auth";

/**
 * 紹介を見たかの記録の状態
 *
 * - `loading` — 端末から読んでいる
 * - `pending` — まだ見ていない
 * - `completed` — 見終えた（スキップも含む）
 */
export type OnboardingFlag = "loading" | "pending" | "completed";

/**
 * 起動時にタブの手前で決めること
 *
 * - `wait` — 材料を読んでいる。何も描かない
 * - `show` — 紹介を出す
 * - `pass` — そのままタブを出す
 */
export type OnboardingGate = "wait" | "show" | "pass";

/**
 * 初回の紹介を出すかを決める
 * 紹介の出し分け
 *
 * 紹介はアプリを初めて開いた人に何ができるかを見せ、最後に登録へ誘うもの。
 * ログイン中の人には出さない — 登録を済ませた人に登録の案内で終わる紹介を
 * 見せることになる。紹介を入れる前の版から上げた人のログインも、端末を替えて
 * Keychain から引き継がれたログインも、これで素通りする（記録は呼び出し側が
 * 「見終えた」に書き換える）。
 *
 * 見ていない人については、ログインの状態を読み終えるまで待つ。先に紹介を
 * 出してから取り下げると、ログイン中の人に紹介が一瞬見える。
 *
 * 見終えた人はログインの状態を待たない。毎回の起動を、紹介に関係のない
 * 読み込みで遅らせないため。
 *
 * @param flag - 紹介を見たかの記録
 * @param auth - ログインの状態
 */
export function resolveOnboardingGate(
  flag: OnboardingFlag,
  auth: AuthStatus,
): OnboardingGate {
  if (flag === "completed") return "pass";
  if (flag === "loading" || auth === "loading") return "wait";
  return auth === "signedIn" ? "pass" : "show";
}

/**
 * 紹介のスライド。並びは「学ぶ → 練習する → 認定される」の順で、最後が登録
 *
 * 枚を足すときは 3 か所: ここ・`slide-previews.tsx` の `SlidePreview`（見本）・
 * 辞書の `mobileApp.onboarding.slides.<名前>`。見本は画像ではなく、その画面の
 * 本物の部品を端末の枠（`DeviceFrame`）に縮めて描く。
 */
export const ONBOARDING_SLIDES = [
  "lessons",
  "practice",
  "dojo",
  "account",
] as const;

/** 紹介のスライドの名前 */
export type OnboardingSlide = (typeof ONBOARDING_SLIDES)[number];

/**
 * 出すスライドを選ぶ
 * 紹介のスライドの選択
 *
 * 登録のスライドはゲストにだけ出す。マイページから見返すときはログイン中の
 * こともあり、ログインを出せないビルド（接続先が無い）では登録の画面も開けない。
 *
 * @param auth - ログインの状態
 */
export function onboardingSlides(auth: AuthStatus): readonly OnboardingSlide[] {
  return auth === "signedOut"
    ? ONBOARDING_SLIDES
    : ONBOARDING_SLIDES.filter((slide) => slide !== "account");
}
