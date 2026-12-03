import { useCallback } from "react";
import { BackHandler } from "react-native";
import { useRouter } from "expo-router";

import {
  OnboardingScreen,
  type OnboardingExit,
} from "../onboarding/onboarding-screen";
import { completeOnboarding } from "../onboarding/onboarding-status";

/**
 * 初回の紹介（`/onboarding`）
 *
 * @description
 * 開き方は 2 つ。初めての起動ではタブの手前の出し分け（`app/(tabs)/_layout.tsx`）が
 * タブの代わりにここへ送り、スタックにはこの画面しか無い。マイページの「アプリの
 * 紹介」から見返すときは、タブの上に積まれている。
 *
 * どこから出ても、先に「見終えた」と記録してから移る（スキップも見終えたうちに
 * 入れる）。記録は同期で効くので、移った先のタブがここへ送り返すことは無い。
 *
 * @flow
 * - ホームへ出る — 下に画面があれば（見返し）戻る。無ければ（初めての起動）この
 *   画面をタブで置き換える
 * - 登録へ進む — ホームを下に置いてから登録の画面（モーダル）を積む。登録を終えても
 *   やめても、閉じた先がホームになる
 */
export default function Onboarding() {
  const router = useRouter();

  const exit = useCallback(
    (to: OnboardingExit) => {
      completeOnboarding();
      if (to === "home" && router.canGoBack()) {
        router.back();
        return;
      }
      // 下にタブがあればそこまで戻り、無ければこの画面をタブで置き換える
      // （`dismissTo` は履歴に無い行き先では今の画面を置き換える）
      router.dismissTo("/");
      if (to === "sign-up") router.push("/sign-up");
    },
    [router],
  );

  // 1 枚目での Android の戻るボタン。見返しなら戻り、初めての起動なら OS の
  // 既定どおりアプリを抜ける（紹介は見終えていないので、次の起動でまた出る）
  const leaveFirst = useCallback(() => {
    if (router.canGoBack()) router.back();
    else BackHandler.exitApp();
  }, [router]);

  return <OnboardingScreen onExit={exit} onLeaveFirst={leaveFirst} />;
}
