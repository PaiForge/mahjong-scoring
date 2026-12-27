"use client";

import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";

import { useAdminAction } from "../../_hooks/use-admin-action";
import { deleteAnnouncement } from "../_actions/delete-announcement";

interface Props {
  readonly announcementId: string;
}

export function DeleteAnnouncementButton({ announcementId }: Props) {
  const t = useTranslations("admin.announcements");
  const { isPending, run } = useAdminAction("admin.announcements");

  const handleDelete = () => {
    if (!window.confirm(t("deleteConfirm"))) {
      return;
    }
    run(
      () => deleteAnnouncement(announcementId),
      () => toast.success(t("deletedToast")),
    );
  };

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={isPending}
      className="text-sm font-medium text-red-600 transition-colors hover:text-red-700 disabled:opacity-50"
    >
      {t("delete")}
    </button>
  );
}
