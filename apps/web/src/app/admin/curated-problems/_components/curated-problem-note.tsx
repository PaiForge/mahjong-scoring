"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { CURATED_PROBLEM_NOTE_MAX_LENGTH } from "@/lib/curated-problems/note";

import { useAdminAction } from "../../_hooks/use-admin-action";
import { adminButtonClasses } from "../../_lib/button-classes";
import { ADMIN_INPUT_CLASSES } from "../../_lib/input-classes";
import { deleteCuratedProblem } from "../_actions/delete-curated-problem";
import { updateCuratedProblemNote } from "../_actions/update-curated-problem-note";

interface Props {
  /** 作成した問題の id（`curated_problems.id`） */
  readonly id: string;
  readonly note: string;
}

/**
 * 作成した問題のメモ（表示・編集）と、一覧から外す操作
 * 作成した問題のメモ
 *
 * ふだんはメモを読むだけの表示で、「メモを編集」を押すと入力欄に変わる。保存すると
 * 表示に戻り、一覧を読み直す。メモは改行をそのまま出す（URL をリンクにはしない）。
 *
 * 一覧から外す操作は確認を挟む。消えるのはメモと一覧の行だけで、盤面と問題の URL は残る。
 */
export function CuratedProblemNote({ id, note }: Props) {
  const t = useTranslations("admin.curatedProblems");
  const { isPending, run } = useAdminAction("admin.curatedProblems");
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const isEditing = draft !== undefined;
  const inputId = `curated-note-${id}`;

  const handleSave = () => {
    if (draft === undefined) return;
    run(
      () => updateCuratedProblemNote(id, draft),
      () => {
        toast.success(t("noteSavedToast"));
        setDraft(undefined);
      },
    );
  };

  const handleDelete = () => {
    if (!window.confirm(t("deleteConfirm"))) return;
    run(
      () => deleteCuratedProblem(id),
      () => toast.success(t("deletedToast")),
    );
  };

  return (
    <div className="space-y-2 border-t border-surface-200 pt-3">
      {isEditing ? (
        <>
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-surface-700"
          >
            {t("note")}
          </label>
          <textarea
            id={inputId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("notePlaceholder")}
            maxLength={CURATED_PROBLEM_NOTE_MAX_LENGTH}
            rows={4}
            className={`w-full resize-y ${ADMIN_INPUT_CLASSES}`}
          />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending}
              className={adminButtonClasses({ size: "sm" })}
            >
              {isPending ? t("savingNote") : t("saveNote")}
            </button>
            <button
              type="button"
              onClick={() => setDraft(undefined)}
              disabled={isPending}
              className={adminButtonClasses({
                variant: "secondary",
                size: "sm",
              })}
            >
              {t("cancel")}
            </button>
          </div>
        </>
      ) : (
        <>
          <h5 className="text-sm font-medium text-surface-700">{t("note")}</h5>
          {note === "" ? (
            <p className="text-sm text-surface-500">{t("noteEmpty")}</p>
          ) : (
            <p className="text-sm break-words whitespace-pre-wrap text-surface-900">
              {note}
            </p>
          )}
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setDraft(note)}
              className={`text-sm font-medium ${TEXT_LINK_CLASSES}`}
            >
              {t("editNote")}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isPending}
              className="text-sm font-medium text-red-600 transition-colors hover:text-red-700 disabled:opacity-50"
            >
              {t("delete")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
