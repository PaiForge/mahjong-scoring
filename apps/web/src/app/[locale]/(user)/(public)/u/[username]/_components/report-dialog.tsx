"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";

import { reportUserAction } from "@/app/[locale]/(user)/_actions/reports";
import { PROFILE_INPUT_CLASS } from "@/app/[locale]/(user)/(protected)/_components/profile-text-field";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { ModalShell } from "@/app/_components/modal-shell";
import {
  REPORT_DETAIL_MAX_LENGTH,
  REPORT_REASONS,
  validateReportInput,
  type ReportReason,
} from "@mahjong-scoring/features/reports/report";
import {
  SELECTED_TILE_CLASSES,
  UNSELECTED_TILE_CLASSES,
} from "@/app/[locale]/(user)/_components/_lib/selection-classes";

/**
 * 公開プロフィールの「通報する」
 * 通報ダイアログ
 *
 * 開閉は呼び出し側（`ProfileActionsMenu`）が持つ。理由（`REPORT_REASONS`）と
 * 詳細を書かせ、理由を選ぶまで送れず、「その他」は詳細が要る
 * （`validateReportInput`。サーバーも同じ規則で検証する）。送った後に通報したことは画面に残さない — 同じ人へ重ねて
 * 送っても、サーバーが未対応の 1 件にまとめる。
 */
export function ReportDialog({
  username,
  isOpen,
  onClose,
}: {
  readonly username: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const t = useTranslations("report");
  const titleId = useId();
  const [reason, setReason] = useState<ReportReason | undefined>(undefined);
  const [detail, setDetail] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const close = () => {
    onClose();
    setReason(undefined);
    setDetail("");
    setError(undefined);
  };

  const submit = (event: React.SubmitEvent) => {
    event.preventDefault();
    const input = validateReportInput(reason, detail);
    if (!input.ok) {
      setError(t(`errors.${input.error}`, { max: REPORT_DETAIL_MAX_LENGTH }));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await reportUserAction(
        username,
        input.value.reason,
        detail,
      );
      if ("error" in result) {
        setError(t("errors.failed"));
        return;
      }
      close();
      toast.success(t("doneToast"));
    });
  };

  return (
    <ModalShell isOpen={isOpen} onClose={close} labelledBy={titleId}>
      <form onSubmit={submit} className="space-y-4">
        <h3 id={titleId} className="text-xl font-bold text-surface-900">
          {t("title", { username })}
        </h3>
        <p className="text-sm leading-relaxed text-surface-700">{t("lead")}</p>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium text-surface-900">
            {t("reasonLabel")}
          </legend>
          {REPORT_REASONS.map((key) => (
            <label
              key={key}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm text-surface-800 ${
                reason === key ? SELECTED_TILE_CLASSES : UNSELECTED_TILE_CLASSES
              }`}
            >
              <input
                type="radio"
                name="report-reason"
                value={key}
                checked={reason === key}
                onChange={() => setReason(key)}
                className="accent-selected"
              />
              {t(`reasons.${key}`)}
            </label>
          ))}
        </fieldset>
        <div>
          <label
            htmlFor="report-detail"
            className="mb-1 block text-sm font-medium text-surface-900"
          >
            {reason === "other" ? t("detailLabelRequired") : t("detailLabel")}
          </label>
          <textarea
            id="report-detail"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder={t("detailPlaceholder")}
            maxLength={REPORT_DETAIL_MAX_LENGTH}
            rows={3}
            className={PROFILE_INPUT_CLASS}
          />
        </div>
        {error !== undefined && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="neutral" type="button" onClick={close}>
            {t("cancel")}
          </Button>
          <Button
            variant="danger"
            type="submit"
            disabled={reason === undefined || isPending}
          >
            {isPending ? t("submitting") : t("submit")}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
