import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { toJstDateTimeLocal } from "@mahjong-scoring/features/jst";

import { requireAdminPage } from "@/app/admin/_lib/auth";
import { announcements, db } from "@/lib/db";
import { AnnouncementStatus } from "@/lib/announcement-status";

import { AnnouncementForm } from "../../_components/announcement-form";
import { getMemberNoticeState } from "../../_lib/member-notice";
import { DeleteAnnouncementButton } from "../../_components/delete-announcement-button";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditAnnouncementPage({ params }: Props) {
  await requireAdminPage();

  const { id } = await params;

  const [announcement] = await db
    .select()
    .from(announcements)
    .where(eq(announcements.id, id))
    .limit(1);

  if (!announcement) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <DeleteAnnouncementButton announcementId={announcement.id} />
      </div>
      <AnnouncementForm
        mode="edit"
        announcementId={announcement.id}
        defaultValues={{
          slug: announcement.slug,
          title: announcement.title,
          content: announcement.content,
          locale: announcement.locale,
          status: announcement.status ?? AnnouncementStatus.Draft,
          publishedAt: announcement.publishedAt
            ? toJstDateTimeLocal(announcement.publishedAt)
            : null,
          pinned: announcement.pinnedAt !== null,
        }}
        lockSlug
        memberNotice={await getMemberNoticeState(announcement.slug)}
      />
    </div>
  );
}
