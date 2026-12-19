import { useEffect, useRef } from "react";
import { AccessibilityInfo, Platform } from "react-native";

import {
  type AnnouncementState,
  nextAnnouncement,
} from "../lib/live-announcement";

/** 戻り値の props。描画ごとに作らず、同じオブジェクトを返す */
const LIVE_REGION_PROPS = { accessibilityLiveRegion: "polite" } as const;

/**
 * 出た時点で読ませる知らせ（誤りの文・正解の合図・保存の結果等）を、両 OS の読み上げに届ける。
 *
 * 使い方: 戻り値を、今その文字を出している view にそのまま展開する
 * （`<View {...useLiveRegion(message)}>`）。`accessibilityLiveRegion` を直書きしない
 * （lint の `local/no-one-sided-accessibility-prop` が止める）。
 *
 * - Android: 戻り値の `accessibilityLiveRegion: "polite"` で、view の中身が変わったときに
 *   TalkBack が読む。フックは通知を呼ばない。呼ぶと live region と二重に読まれる
 * - iOS: `accessibilityLiveRegion` が効かず、子の文字を OS が拾わないので、読ませる文字列を
 *   呼び出し側が `message` に渡し、effect が
 *   `AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true })` を呼ぶ。
 *   `queue: true` は、直前の操作（ボタンを押した等）の読み上げに割り込まれて消えないように
 *   するため（Android の `polite` に当たる）
 * - web（画面の構成を見るための react-native-web）: 何もしない
 *
 * 包む部品（`<LiveRegion>`）にしないのは、view が 1 枚増えて並び・レイアウトが変わりうるため。
 * フックなら view の木の形を変えない。
 *
 * いつ読むかは `nextAnnouncement`（`lib/live-announcement.ts`）が決める。初回は
 * `announceOnMount`（既定 true）のときだけ、以後は `message` か `signal` が変わったときだけ読む。
 * `message` が `undefined` なら読まない。常に出ている表示は `announceOnMount: false` にして、
 * 開いただけで読ませない。同じ文でも読み直させたいときは `signal` を変える。
 *
 * `showToast`（`components/toast.tsx`）は view を持たない知らせなので、両 OS とも通知を直接
 * 呼んでいて、このフックの対象外。
 *
 * フックは早期 return より前で呼ぶ。
 *
 * @param message 読ませる文。その view に今出ている文字と同じもの。出していないときは `undefined`
 */
export function useLiveRegion(
  message: string | undefined,
  options?: { readonly announceOnMount?: boolean; readonly signal?: unknown },
): { readonly accessibilityLiveRegion: "polite" } {
  const announceOnMount = options?.announceOnMount ?? true;
  const signal = options?.signal;
  const previous = useRef<AnnouncementState | undefined>(undefined);

  useEffect(() => {
    const current: AnnouncementState = { message, signal };
    const text = nextAnnouncement({
      previous: previous.current,
      current,
      announceOnMount,
    });
    // 直前の値は OS に依らず毎回更新する（判定を OS で変えない）
    previous.current = current;
    if (text !== undefined && Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibilityWithOptions(text, {
        queue: true,
      });
    }
  }, [message, signal, announceOnMount]);

  return LIVE_REGION_PROPS;
}
