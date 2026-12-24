"use client";

import { useContext } from "react";
import { useTranslations } from "next-intl";
import {
  PracticeEntryCollector,
  type PracticeEntryList,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceTopicKey,
  practiceTopicLabel,
  type PracticeTopic,
} from "@mahjong-scoring/features/practice/yaku-practice";

import {
  FOCUS_RING_CLASSES,
  TEXT_LINK_CLASSES,
} from "@/app/_components/_lib/link-classes";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";

import { source, refreshAgariQuota } from "../../_hooks/use-practice-quota";
import { recordYakuAnswer } from "../../_lib/yaku-answer-record";
import { LaunchContext } from "./yaku-practice-launch-context";
import { QuotaExhaustedLink } from "./quota-exhausted-link";

/**
 * 答え合わせの内訳の下に、題材ごとの練習の入口を 1 行ずつ並べる
 * 練習入口の行
 *
 * 主役は上の内訳と、答え合わせの末尾の「次の問題へ」。入口は関心のある人だけが
 * 選ぶ寄り道なので、緑のボタンにも見出し付きの囲みにもせず、右端の矢印で押せる
 * ことを示す行にする。無料枠の残りと、使い切り・取得の失敗の断りは、題材の数に
 * よらず行の下に 1 回だけ出す。
 *
 * 練習を始めること自体が目的の場所（苦手な役のページ・レッスンの末尾）と、役一覧の
 * 中では、ボタンの入口（`YakuPracticeSheet`）を使う。
 */
export function PracticeEntryRows({
  topics,
}: {
  readonly topics: readonly [PracticeTopic, ...PracticeTopic[]];
}) {
  const launch = useContext(LaunchContext);
  return (
    <PracticeEntryCollector
      topics={topics}
      ports={{
        launch,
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
  const { rows, busy, remaining, notice } = list;
  return (
    <div className="mt-3 text-sm">
      {rows.length > 0 && (
        <ul className="divide-y divide-surface-200 border-t border-surface-200">
          {rows.map(({ topic, count, begin }) => (
            <li key={practiceTopicKey(topic)}>
              <button
                type="button"
                disabled={busy}
                onClick={begin}
                className={`group flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xs py-2 text-left text-surface-700 transition-colors hover:text-foreground disabled:cursor-default disabled:opacity-60 ${FOCUS_RING_CLASSES}`}
              >
                {t("rows.start", {
                  name: practiceTopicLabel(topic, t, tYaku),
                  count,
                })}
                <ChevronRightIcon className="size-4 shrink-0 text-surface-400 group-hover:text-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {remaining !== undefined && (
        <p className="py-1.5 text-right text-xs text-surface-500">
          {t("rows.remaining", { count: remaining })}
        </p>
      )}
      {notice && (
        <p className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-surface-200 py-2 text-xs text-surface-700">
          {notice.kind === "exhausted" ? (
            <>
              {t("exhausted")}
              <QuotaExhaustedLink signedIn={notice.signedIn} />
            </>
          ) : (
            <>
              {t("rows.failed")}
              <button
                type="button"
                onClick={notice.retry}
                className={`cursor-pointer ${TEXT_LINK_CLASSES}`}
              >
                {t("rows.retry")}
              </button>
            </>
          )}
        </p>
      )}
    </div>
  );
}
