import { useCallback, useEffect, useState } from "react";
import { BackHandler } from "react-native";
import { useNavigation, useRouter } from "expo-router";

import {
  OnboardingScreen,
  type OnboardingExit,
} from "../onboarding/onboarding-screen";
import { completeOnboarding } from "../onboarding/onboarding-status";

/**
 * `transitionStart` が来なかったときに中身を描き始めるまでの時間（ms）。遷移の
 * 知らせを取り逃しても、紹介が空の画面のまま残らないようにする
 */
const SHOW_FALLBACK_MS = 1000;

/**
 * この画面の navigation のうち使う分（遷移の始まりの知らせ）。expo-router の
 * `useNavigation` の既定の型はネイティブスタックのイベントを持たないので、ここで絞る
 */
interface OnboardingNavigation {
  addListener(type: "transitionStart", callback: () => void): () => void;
}

/**
 * 画面の遷移が始まったか（中身を描いてよいか）
 *
 * 初めての起動では、紹介の画面を描いてから 100〜200ms ほどの間に起きた
 * `onLayout` が JS に届かない（iOS の Release ビルドで実測。ルートの view から
 * スライドまで 1 つも届かない回と、一部だけ届く回があり、マイページから見返す
 * ときは毎回届く）。`onLayout` は大きさが変わったときにしか呼び直されないので、
 * その間に描いた部品は測れないまま残る — 見本の牌の並び（`AutoScale`）は透明・
 * 高さ 0 のまま消えていた。1 フレーム遅らせるだけでは足りなかった。
 *
 * 届き始めるのはネイティブの画面が載った後で、遷移はその画面が載ってから始まる。
 * 実測でも `transitionStart` より前に届き始めていたので、それを待ってから描く。
 * 描くまでは空だが、遷移（フェード）の始まる前なので見えない。
 */
function useTransitionStarted(): boolean {
  const navigation = useNavigation<OnboardingNavigation>();
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const start = () => setStarted(true);
    const unsubscribe = navigation.addListener("transitionStart", start);
    const fallback = setTimeout(start, SHOW_FALLBACK_MS);
    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [navigation]);
  return started;
}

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
  const started = useTransitionStarted();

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

  // 中身を描くのは遷移が始まってから（理由は `useTransitionStarted`）
  if (!started) return null;
  return <OnboardingScreen onExit={exit} onLeaveFirst={leaveFirst} />;
}
