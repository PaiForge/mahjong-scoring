import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { create } from "zustand";

import { useAuth } from "../auth/use-auth";
import {
  resolveOnboardingGate,
  type OnboardingFlag,
  type OnboardingGate,
} from "./onboarding-gate";

/** 端末に残す記録の名前（値は見ない。あれば「見終えた」） */
const STORAGE_NAME = "mahjong-onboarding-completed";

const useOnboardingStore = create<{ readonly flag: OnboardingFlag }>(() => ({
  flag: "loading",
}));

// モジュールの読み込みで 1 度だけ読む。読めなかったときは「見終えた」として進む —
// 「見ていない」に倒すと、保存先が壊れた端末で起動のたびに紹介が出る
AsyncStorage.getItem(STORAGE_NAME).then(
  (value) => {
    // 読んでいる間に見終えた（書き込みが先に済んだ）なら、その結果を残す
    if (useOnboardingStore.getState().flag !== "loading") return;
    useOnboardingStore.setState({
      flag: value === null ? "pending" : "completed",
    });
  },
  () => useOnboardingStore.setState({ flag: "completed" }),
);

/**
 * 紹介を「見終えた」と記録する（最後まで見た・スキップした・ログイン中だった）
 * 紹介の完了の記録
 *
 * 画面が読む状態は同期で書き換え、端末への保存は待たない。紹介を閉じて
 * タブへ移る呼び出し側は、この直後に遷移してよい（タブの手前の出し分けが
 * 古い状態を読んで紹介へ送り返すことが無い）。保存に失敗しても起動中は
 * 見終えたままで、次の起動でもう一度紹介が出るだけ。
 */
export function completeOnboarding(): void {
  useOnboardingStore.setState({ flag: "completed" });
  AsyncStorage.setItem(STORAGE_NAME, "true").catch(() => undefined);
}

/**
 * 起動時にタブの手前で、初回の紹介を出すかを読む
 * 紹介の出し分けのフック
 *
 * 規則は {@link resolveOnboardingGate}。見ていないままログイン中だった人は、
 * ここで「見終えた」に書き換える（後でログアウトしても紹介を出さない）。
 */
export function useOnboardingGate(): OnboardingGate {
  const flag = useOnboardingStore((state) => state.flag);
  const { status } = useAuth();
  useEffect(() => {
    if (flag === "pending" && status === "signedIn") completeOnboarding();
  }, [flag, status]);
  return resolveOnboardingGate(flag, status);
}
