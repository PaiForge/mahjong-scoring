"use client";

import { useTranslations } from "next-intl";

import { useTableMode } from "@/app/_hooks/use-table-mode";

/** 注記の文言（`common` のキー） */
const MESSAGE_KEYS = {
  practice: "tableFormat.yonmaOnlyPractice",
  rank: "tableFormat.yonmaOnlyRank",
  records: "tableFormat.yonmaOnlyRecords",
} as const;

type YonmaOnlySubject = keyof typeof MESSAGE_KEYS;

interface YonmaOnlyNoticeProps {
  /**
   * 何が四麻だけなのか。練習 1 つか、段級位（道場・昇級試験）か、記録を見せる画面
   * （マイレコード・ランキング）か
   */
  readonly subject: YonmaOnlySubject;
}

/**
 * 三麻のモードで四麻だけの画面を開いた人への注記
 * 四麻のみの注記
 *
 * 一覧・ホーム・ナビゲーションからは三麻のあいだ入口を出さないが、レッスンの中の
 * リンクやブックマークからは開ける。ヘッダーに「三麻」の札が出たまま四麻の問題が
 * 始まるので、食い違いをここで断る。四麻のモードでは何も出さない。
 */
export function YonmaOnlyNotice({ subject }: YonmaOnlyNoticeProps) {
  const t = useTranslations("common");
  if (useTableMode().tableFormat !== "sanma") return undefined;
  return (
    <p
      role="note"
      className="rounded-panel border border-panel bg-surface-50 px-4 py-3 text-sm text-surface-700"
    >
      {t(MESSAGE_KEYS[subject])}
    </p>
  );
}
