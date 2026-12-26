import { requireAdminPage } from "@/app/admin/_lib/auth";
import { isSupportedLocale } from "@mahjong-scoring/features/i18n/locales";

import { AnnouncementForm } from "../_components/announcement-form";
import { getMemberNoticeState } from "../_lib/member-notice";

interface Props {
  searchParams: Promise<{ slug?: string; locale?: string }>;
}

export default async function NewAnnouncementPage({ searchParams }: Props) {
  await requireAdminPage();

  const { slug, locale } = await searchParams;

  return (
    <div className="space-y-6">
      <AnnouncementForm
        mode="create"
        defaultSlug={slug}
        defaultLocale={locale && isSupportedLocale(locale) ? locale : undefined}
        lockSlug={Boolean(slug)}
        memberNotice={slug ? await getMemberNoticeState(slug) : "unpublished"}
      />
    </div>
  );
}
