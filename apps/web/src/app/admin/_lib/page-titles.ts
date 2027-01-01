/**
 * 管理画面のページ名（ルート → `admin` 辞書のキー）
 *
 * 上端の帯の見出し（`AdminTopbarTitle`）が引く。ルートは app route の形
 * （`/admin/users/[id]`）で書く。ページを足したらここにも足す — 漏れは
 * `page-titles.test.ts` が落とす。
 */
export const ADMIN_PAGE_TITLES = [
  { route: "/admin", key: "dashboard" },
  { route: "/admin/users", key: "users" },
  { route: "/admin/users/[id]", key: "userDetail.title" },
  { route: "/admin/reports", key: "reports.listTitle" },
  { route: "/admin/reports/[id]", key: "reports.detailTitle" },
  { route: "/admin/problem-reports", key: "problemReports.listTitle" },
  { route: "/admin/problem-reports/[id]", key: "problemReports.detailTitle" },
  { route: "/admin/challenge-results", key: "challengeResults.title" },
  { route: "/admin/benefit-grants", key: "benefitGrants.listTitle" },
  { route: "/admin/announcements", key: "announcements.listTitle" },
  { route: "/admin/announcements/new", key: "announcements.createTitle" },
  { route: "/admin/announcements/[id]/edit", key: "announcements.editTitle" },
  { route: "/admin/ads", key: "ads.listTitle" },
  { route: "/admin/ads/new", key: "ads.createTitle" },
  { route: "/admin/ads/links", key: "ads.links.title" },
  { route: "/admin/ads/[id]/edit", key: "ads.editTitle" },
  { route: "/admin/lessons", key: "lessonStats.title" },
  { route: "/admin/challenges", key: "challengeStats.title" },
  { route: "/admin/practice-problems", key: "practiceProblemStats.title" },
  { route: "/admin/problem-categories", key: "problemCategories.title" },
  { route: "/admin/curated-problems", key: "curatedProblems.listTitle" },
  { route: "/admin/curated-problems/new", key: "curatedProblems.createTitle" },
  { route: "/admin/audit-log", key: "auditLog" },
  { route: "/admin/activity-log", key: "activityLog" },
] as const;

type AdminPageTitleKey = (typeof ADMIN_PAGE_TITLES)[number]["key"];

const isDynamic = (segment: string) => segment.startsWith("[");

function matches(route: string, pathname: string): boolean {
  const routeSegments = route.split("/");
  const segments = pathname.split("/");
  return (
    routeSegments.length === segments.length &&
    routeSegments.every(
      (segment, i) => isDynamic(segment) || segment === segments[i],
    )
  );
}

/**
 * URL のパスからページ名の辞書キーを引く。どのページにも当たらなければ undefined。
 *
 * 静的なルートを先に見る（`/admin/users/new` のようなページを足しても
 * `[id]` に取られない）。
 */
export function adminPageTitleKey(
  pathname: string,
): AdminPageTitleKey | undefined {
  const page =
    ADMIN_PAGE_TITLES.find(({ route }) => route === pathname) ??
    ADMIN_PAGE_TITLES.find(({ route }) => matches(route, pathname));
  return page?.key;
}
