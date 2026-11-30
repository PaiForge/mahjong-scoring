"use client";

import { useTranslations } from "next-intl";

import { AdminReasonModal } from "@/app/admin/_components/admin-reason-modal";

import { deleteChallengeResult } from "../_actions/delete-challenge-result";

/**
 * チャレンジの記録を 1 件取り除くボタン
 * 記録取り除きボタン
 *
 * モーダルにどの記録か（`target`）と、取り除くと何が変わるかを出してから
 * 理由を求める。行の外（ランキング・自己ベスト・EXP）まで変わるため。
 * 取り除いた後はアクションが一覧を再検証し、行が「取り除き済み」になる。
 */
export function DeleteChallengeResultButton({
  resultId,
  target,
}: {
  readonly resultId: string;
  /** 取り除く記録（プレイヤー・練習・成績）。表示用に整形済み */
  readonly target: string;
}) {
  const t = useTranslations("admin.challengeResults.deleteModal");

  return (
    <AdminReasonModal
      tone="danger"
      reasonId={`delete-challenge-result-reason-${resultId}`}
      labels={{
        trigger: t("button"),
        title: t("title"),
        description: t("description"),
        reasonLabel: t("reasonLabel"),
        reasonPlaceholder: t("reasonPlaceholder"),
        reasonRequired: t("reasonRequired"),
        failed: t("failed"),
        cancel: t("cancel"),
        confirm: t("confirm"),
        pending: t("pending"),
      }}
      onSubmit={async (reason) => {
        const result = await deleteChallengeResult(resultId, reason);
        return !("error" in result);
      }}
    >
      <p className="text-sm font-medium text-surface-900">{target}</p>
    </AdminReasonModal>
  );
}
