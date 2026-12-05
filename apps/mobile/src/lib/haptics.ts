import type { JudgementVerdict } from "@mahjong-scoring/features/results/result-schemas";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { useHapticsSettingsStore } from "../hooks/use-haptics-settings-store";

/**
 * アプリの振動（触覚フィードバック）を出す唯一の場所
 * 触覚フィードバック
 *
 * 画面は `expo-haptics` を直接呼ばず、「起きたこと」の名前の関数を呼ぶ（lint が
 * このファイル以外からの import を禁じる）。同じ出来事が画面によって違う感触に
 * なることを、呼び出し側の注意ではなく構造で防ぐ。
 *
 * ## 出来事と振動の対応
 *
 * | 関数              | 出来事           | iOS                | Android  | 理由                                                                                   |
 * | ----------------- | ---------------- | ------------------ | -------- | -------------------------------------------------------------------------------------- |
 * | `hapticJudgement` | 答え合わせ・正解 | 鳴らさない         | 鳴らさない | 1 回の練習で何十回も続く、予想どおりの結果。毎回鳴らすと不正解の振動が埋もれる         |
 * | `hapticJudgement` | 答え合わせ・不正解 | 通知の Error     | `Reject` | 操作の結果が失敗だったことを知らせる、システムが定義した意味どおりの使い方             |
 *
 * 出来事を足すときはこの表に 1 行足し、テスト（`haptics.test.ts`）の対応も足す。
 *
 * @design 鳴らすのは、画面を見ていなくても知る必要がある出来事だけ
 * 予想どおりに進んだ操作では鳴らさない。たまになら心地よい振動も、頻繁だと煩わしく、
 * 大事な振動を目立たなくする。意味の合うシステムのパターンが無い出来事は、近いものを
 * 転用せず、鳴らさない。振動だけで伝える情報も作らない — 止めた人・触覚の無い端末でも
 * 同じことが画面で分かるよう、必ず視覚の変化と対にする。
 *
 * @design Android は `performAndroidHapticsAsync` だけを使う
 * `expo-haptics` の `notificationAsync` / `impactAsync` / `selectionAsync` は、Android では
 * `Vibrator` に固定の時間と強さの波形を渡して iOS のパターンを模擬する（expo-haptics
 * 58.0.7 の `HapticsModule.kt`）。端末の触覚の性能に合わせた調整が無く、OS の触覚の
 * 設定にも従わない。`performAndroidHapticsAsync` は `View.performHapticFeedback` を呼び、
 * 端末ごとに調整された振動が OS の設定に従って出る。`Reject` は Android 11（API 30）
 * からで、それより古い端末ではライブラリが例外を投げ、ここで握りつぶすので鳴らない
 * （波形の模擬には戻さない。粗い振動を出すくらいなら出さない）。
 *
 * @design 待たず、失敗を握りつぶす
 * 省電力モード・カメラの使用中・触覚の無い端末・web では何も起きないのが正常で、
 * それを理由に練習を止めない。
 */

/**
 * 設定で止められていなければ振動を出す
 * 振動の実行
 *
 * 設定は振動の瞬間に同期的に読む（非同期の読み込みを待つと振動が遅れる）。
 *
 * @param play - プラットフォームごとの振動の呼び出し
 */
function playUnlessDisabled(play: () => Promise<void>): void {
  if (!useHapticsSettingsStore.getState().hapticsEnabled) return;
  // ライブラリは非対応の環境で同期的にも投げうるので、呼び出しごと Promise に包む
  void Promise.resolve()
    .then(play)
    .catch(() => undefined);
}

/**
 * 答え合わせの結果を手触りで知らせる
 * 正誤の触覚
 *
 * 不正解のときだけ振動する。正解では鳴らさない（理由は上の対応表）。
 * 正誤はどちらも画面の色と記号で示されるので、振動が無くても結果は分かる。
 *
 * @param verdict - 答えた問題の正誤
 */
export function hapticJudgement(verdict: JudgementVerdict): void {
  if (verdict === "correct") return;
  playUnlessDisabled(() =>
    Platform.OS === "android"
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject)
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  );
}
