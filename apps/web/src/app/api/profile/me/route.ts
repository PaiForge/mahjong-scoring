import type { ViewerProfileResponse } from "@/app/_lib/viewer-profile";
import { jsonPrivate } from "@/lib/api-response";
import { getOptionalUser } from "@/lib/auth";
import { getProfileCardByUserId } from "@/lib/db/queries";
import { getActiveBenefits } from "@/lib/entitlements/has-benefit";
import { logExternalError } from "@/lib/log-error";
import { listUnreadAnnouncementSlugs } from "@/lib/notifications/announcements";
import { countUnreadNotifications } from "@/lib/notifications/queries";
import { supportedLocaleOrDefault } from "@mahjong-scoring/features/i18n/locales";

/**
 * 閲覧中のユーザー自身のプロフィール表示情報を返すエンドポイント。
 * ヘッダーのアカウント表示（アバター）と通知のベル（未読数）が使う。
 *
 * 未ログイン・プロフィール未作成（仮登録）・取得失敗のいずれも `profile: null` を
 * 200 で返す。呼び出し元は表示の分岐しかしないため、未認証をエラーとして扱う必要がない。
 *
 * `?locale=` はページの言語（省略・未対応の値は日本語）。お知らせの未読を、その言語の
 * 一覧に並ぶものだけにするために使う。
 *
 * 自分のプロフィール取得API
 */
export async function GET(request: Request) {
  const locale = supportedLocaleOrDefault(
    new URL(request.url).searchParams.get("locale"),
  );
  const empty: ViewerProfileResponse = { profile: null };

  try {
    const user = await getOptionalUser();
    if (!user) return jsonPrivate(empty);

    // 特典は失敗しても空に、未読数は 0 になる（どちらも握り潰して既定値）ので、
    // プロフィールと並行して引く
    const [profile, benefits, personalUnread, unreadAnnouncements] =
      await Promise.all([
        getProfileCardByUserId(user.id),
        getActiveBenefits(user.id),
        countUnreadNotifications(user.id),
        listUnreadAnnouncementSlugs(user.id, locale),
      ]);
    if (!profile) return jsonPrivate(empty);

    return jsonPrivate<ViewerProfileResponse>({
      profile: {
        avatarUrl: profile.avatarUrl ?? null,
        name: profile.displayName ?? profile.username,
        benefits: [...benefits],
        unreadNotificationCount: personalUnread + unreadAnnouncements.length,
      },
    });
  } catch (error) {
    logExternalError("GET /api/profile/me", "プロフィールの取得に失敗", error);
    return jsonPrivate(empty);
  }
}
