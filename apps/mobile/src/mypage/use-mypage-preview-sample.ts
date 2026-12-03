import { useState } from "react";
import { useTranslations } from "use-intl";
import { jstDayKey } from "@mahjong-scoring/features/jst";
import type { MobileMypageResponse } from "@mahjong-scoring/features/mypage/mobile-api";

/** 見本の直近 7 日の経験値（古い順）。棒の高さに起伏が出る値 */
const PREVIEW_EXP = [40, 0, 120, 80, 0, 160, 60] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 登録すると並ぶマイページの見本の値
 * マイページ見本の値
 *
 * 記録が残らない人に、マイページの本物の部品（見出し・アクティビティ）を架空の値で
 * 描いて見せるための材料。マイページの記録の案内の下と、初回の紹介の登録の
 * スライドが同じ値を使う。日付だけは開いた日までの 7 日にして、本物と同じ
 * 見え方にする。
 */
export function useMypagePreviewSample(): MobileMypageResponse {
  const t = useTranslations("mypage.preview");
  const [now] = useState(() => Date.now());
  return {
    profile: { username: t("username"), displayName: t("name") },
    rankSlug: "kyu-3",
    recentActivity: PREVIEW_EXP.map((exp, index) => ({
      date: jstDayKey(
        new Date(now - (PREVIEW_EXP.length - 1 - index) * DAY_MS),
      ),
      exp,
      expByMenuType: {},
    })),
  };
}
