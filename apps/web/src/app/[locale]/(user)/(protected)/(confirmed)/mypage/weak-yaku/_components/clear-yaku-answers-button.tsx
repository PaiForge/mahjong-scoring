"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import toast from "react-hot-toast";

import { waitForYakuAnswers } from "@/app/[locale]/(user)/(public)/practice/_lib/yaku-answer-record";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { ConfirmationModal } from "@/app/[locale]/(user)/_components/confirmation-modal";

import { clearYakuAnswersAction } from "../_actions/clear-yaku-answers";

/**
 * 役の解答の記録を消すボタン（確認のうえで全消去する）
 * 記録消去ボタン
 */
export function ClearYakuAnswersButton() {
  const t = useTranslations("mypage.weakYaku");
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    setIsOpen(false);
    startTransition(async () => {
      await waitForYakuAnswers();
      const result = await clearYakuAnswersAction();
      if ("error" in result) {
        toast.error(t("clearFailed"));
        return;
      }
      toast.success(t("cleared"));
      router.refresh();
    });
  }

  return (
    <>
      <Button
        variant="dangerOutline"
        size="sm"
        disabled={isPending}
        onClick={() => setIsOpen(true)}
      >
        {t("clear")}
      </Button>
      <ConfirmationModal
        isOpen={isOpen}
        title={t("clearConfirmTitle")}
        message={t("clearConfirmMessage")}
        confirmText={t("clearConfirm")}
        cancelText={t("clearCancel")}
        confirmVariant="danger"
        onConfirm={handleConfirm}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
