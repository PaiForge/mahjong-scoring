"use client";

import { useContext } from "react";
import { useTranslations } from "next-intl";
import {
  PracticeEntryCollector,
  type PracticeEntryList,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceContrastYaku,
  practiceTopicKey,
  practiceTopicLabel,
  type PracticeTopic,
} from "@mahjong-scoring/features/practice/yaku-practice";

import {
  FOCUS_RING_CLASSES,
  TEXT_LINK_CLASSES,
} from "@/app/_components/_lib/link-classes";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { PlayIcon } from "@/app/[locale]/(user)/_components/icons/play-icon";

import { source, refreshAgariQuota } from "../../_hooks/use-practice-quota";
import { recordYakuAnswer } from "../../_lib/yaku-answer-record";
import { LaunchContext } from "./yaku-practice-launch-context";

/**
 * 答え合わせの内訳と役一覧の役の説明の下に、題材ごとの練習の入口を 1 行ずつ並べる
 * 練習入口の行
 *
 * 主役は上の説明と、答え合わせの末尾の「次の問題へ」。入口は関心のある人だけが
 * 選ぶ寄り道なので、大きなボタンにも見出し付きの囲みにもしない。
 *
 * @design 先頭の開始の印で、詳しく見る行と見分ける
 *
 * 答え合わせでは右端の矢印が「開いて見る」の記号（内訳・役一覧・点数表）なので、
 * 新しい問題を解く行には矢印を置かず、主操作の色の丸に「▶」（練習・試験の開始
 * ボタンと同じ印）を先頭に置く。行どうしの間に線を引かないのも、内訳の表の
 * 続きに見せないため。
 *
 * 無料枠の残りと使い切りをここに出さない理由は `resolvePracticeEntryList`。
 * 練習を始めること自体が目的の場所（苦手な役のページ・レッスンの末尾）では、
 * ボタンの入口（`YakuPracticeSheet`）を使う。
 *
 * @param onLaunch 盤面や案内を開く直前に呼ぶ（入口を置いたモーダルを閉じる）
 */
export function PracticeEntryRows({
  topics,
  onLaunch,
}: {
  readonly topics: readonly [PracticeTopic, ...PracticeTopic[]];
  readonly onLaunch?: () => void;
}) {
  const launch = useContext(LaunchContext);
  return (
    <PracticeEntryCollector
      topics={topics}
      ports={{
        launch,
        onLaunch,
        site: "",
        getRules: useRuleSettingsStore.getState,
        source,
        refresh: refreshAgariQuota,
        onYakuAnswered: recordYakuAnswer,
      }}
    >
      {(list) => list && <Rows list={list} />}
    </PracticeEntryCollector>
  );
}

function Rows({ list }: { readonly list: PracticeEntryList }) {
  const t = useTranslations("reference.yaku.practice");
  const tYaku = useTranslations("yakuNames");
  const { rows, busy, retry } = list;
  return (
    <div className="mt-3 border-t border-surface-200 pt-1 text-sm">
      {rows.length > 0 && (
        <ul>
          {rows.map(({ topic, count, begin }) => {
            const name = practiceTopicLabel(topic, t, tYaku);
            return (
              <li key={practiceTopicKey(topic)}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={begin}
                  className={`group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xs py-2 text-left text-surface-700 transition-colors hover:text-foreground disabled:cursor-default disabled:opacity-60 ${FOCUS_RING_CLASSES}`}
                >
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-action text-action-foreground transition-colors group-enabled:group-hover:bg-action-hover"
                  >
                    <PlayIcon className="size-4" />
                  </span>
                  <span>
                    {t("rows.start", { name, count })}
                    {/* 付く手だけが出ると思って解くと、付かない手を見落とす。始める前に断る */}
                    {practiceContrastYaku(topic) && (
                      <span className="block text-xs text-surface-500">
                        {t("mixed", { name })}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {retry && (
        <p className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-xs text-surface-700">
          {t("rows.failed")}
          <button
            type="button"
            onClick={retry}
            className={`cursor-pointer ${TEXT_LINK_CLASSES}`}
          >
            {t("rows.retry")}
          </button>
        </p>
      )}
    </div>
  );
}
