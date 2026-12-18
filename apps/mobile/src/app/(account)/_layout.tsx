import { Stack } from "expo-router";

import { useStackScreenOptions } from "../../lib/stack-options";

/**
 * 認証・プラン・設定のスタック（モーダルの中）
 * アカウントのモーダル
 *
 * ログイン（`sign-in`）・登録（`sign-up/**`）・パスワードの再設定
 * （`forgot-password`）・ユーザー名の設定（`mypage/setup-username`）・プラン
 * （`mypage/plan`）・設定（`preferences/**`）を 1 つのグループに集め、ルートのスタック（`app/_layout.tsx`）
 * から `presentation: "modal"` で出す。中はこのスタックで、グループの中の画面
 * どうしはモーダルを閉じずに積む（`router.push` のまま）。
 *
 * ここに置くのは、解答中の画面（全画面のモーダル）からも入る画面だけ —
 * ペイウォールのログイン / 登録 / プラン、試験の前のユーザー名の設定、盤面の
 * ドラの説明から開く設定。iOS では、
 * モーダルの後に積んだ通常の画面（card）はモーダルの下に入って見えない
 * （ネイティブのスタックはモーダルの列を push の列の上に提示する）。モーダルに
 * すれば解答中の上に重なり、終えるか閉じれば解答中へそのまま戻る。
 *
 * マイページとその奥の画面（マイレコード・ランキングでの順位・通知・アカウント・
 * 退会）はここに入れず、ルートのスタックに通常の画面として積む。ホームの
 * アバターから開くハブで、行き来する場所なのでシートにしない（右から入り、
 * 戻るで戻る）。解答中からは開かない。プラン・ユーザー名の設定・設定はマイページ
 * からも開くが、解答中から入る口があるのでこちらに残し、マイページからはモーダルで出る。
 *
 * 採らなかった案:
 * - 外へ出るたびに解答中を閉じる — 挑戦中のチャレンジを黙って捨てることになる
 * - 同じ画面を通常の画面とモーダルの 2 つのルートに置く — URL が web と同じ 1 つの
 *   パスなので、同じパスのルートを 2 つ持てない
 *
 * グループの中から外の通常の画面（退会等）へ進むときは、上に重なった
 * モーダルをすべて閉じてから積む（`useOpenFromModal`）。閉じずに積むと
 * モーダルの下に入り、押しても何も起きないように見える。グループの先頭の画面の
 * 左は ×（`Screen` がモーダルのグループの先頭と判定して出す）、2 枚目からは
 * OS の戻る。タブの入口へ出る `useGoToTab` は `dismissTo` がモーダルごと閉じる。
 *
 * 画面の名前はこのスタックの中の名前（`sign-in`・`sign-up/index`・
 * `mypage/setup-username`・`preferences/index` 等。グループ名は付かない）で、ルートのスタックでは
 * グループ全体が `(account)` の 1 枚になる。
 */
export default function AccountModalStack() {
  const stackScreenOptions = useStackScreenOptions();
  return <Stack screenOptions={stackScreenOptions} />;
}
