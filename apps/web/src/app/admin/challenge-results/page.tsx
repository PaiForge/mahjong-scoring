import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  createSearchParamsCache,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs/server";

import { DEFAULT_TABLE_FORMAT, isTableFormat } from "@mahjong-scoring/core";
import {
  isPracticeMenuType,
  practiceMenuByType,
} from "@mahjong-scoring/features/practice-menu-types";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { AdminPaginationNav } from "@/app/admin/_components/admin-pagination-nav";
import { TableEmptyRow } from "@/app/admin/_components/table-empty-row";
import { TableHead } from "@/app/admin/_components/table-head";
import { requireAdminPage } from "@/app/admin/_lib/auth";
import { adminChipClasses } from "@/app/admin/_lib/chip-classes";
import { formatAdminDateTime } from "@/app/admin/_lib/format-date";
import { findUserIdsMatching } from "@/app/admin/_lib/log-query-helpers";
import { isUuidShape } from "@/app/admin/_lib/uuid";
import { createAdminClient } from "@/lib/supabase/admin";
import { listAllAuthUsers } from "@/lib/supabase/list-all-auth-users";

import { ChallengeResultFilters } from "./_components/challenge-result-filters";
import { DeleteChallengeResultButton } from "./_components/delete-challenge-result-button";
import { parseBoardFilter } from "./_lib/board-filter";
import { parseMaxPace, secondsPerAnswer } from "./_lib/pace";
import {
  CHALLENGE_RESULT_SORTS,
  CHALLENGE_RESULT_STATUSES,
  fetchChallengeResultListPage,
  type ChallengeResultSort,
  type ChallengeResultStatus,
} from "./_lib/queries";

const DEFAULT_STATUS: ChallengeResultStatus = "live";
const DEFAULT_SORT: ChallengeResultSort = "recent";

const searchParamsCache = createSearchParamsCache({
  page: parseAsInteger.withDefault(1),
  board: parseAsString.withDefault(""),
  user: parseAsString.withDefault(""),
  pace: parseAsString.withDefault(""),
  status: parseAsStringLiteral(CHALLENGE_RESULT_STATUSES).withDefault(
    DEFAULT_STATUS,
  ),
  sort: parseAsStringLiteral(CHALLENGE_RESULT_SORTS).withDefault(DEFAULT_SORT),
});

/** 表の列（左から）。見出しの辞書キー `admin.challengeResults.columns.<key>` と同じ */
const COLUMNS = [
  "recordedAt",
  "player",
  "practice",
  "score",
  "mistakes",
  "time",
  "pace",
  "status",
  "actions",
] as const;

/**
 * `?user=` に当たるユーザーの ID。プロフィール（ユーザー名・表示名）とメール
 * アドレスの部分一致に加え、値そのものが uuid の形ならその ID も含める
 * （監査ログ・ユーザー詳細の ID から引けるように）。未指定は undefined
 */
async function resolvePlayerIds(
  userFilter: string,
): Promise<readonly string[] | undefined> {
  if (!userFilter) return undefined;
  const allUsers = await listAllAuthUsers(createAdminClient());
  const matched = await findUserIdsMatching(allUsers, userFilter);
  return isUuidShape(userFilter)
    ? [...new Set([userFilter.toLowerCase(), ...matched])]
    : matched;
}

/**
 * チャレンジ記録（管理画面）
 *
 * @description
 * 記録の残ったチャレンジ（`challenge_results`）を 1 回 1 行で、誰が・いつ・どの練習で・
 * どんな成績を出したかを並べる。不正な記録は理由を添えて取り除ける。
 *
 * 手がかりとして 1 問あたりの秒数（ペース = 時間 ÷ (正答 + ミス)）を列に出し、
 * 並び（`sort=pace`）と上限（`pace=<秒>`）にも使える。一覧は何も判定しない —
 * 怪しい記録を規則で選び出すのではなく、全部を並べて管理者が決める。しきい値は
 * 実データが溜まってから検討する。
 *
 * 取り除くと: 記録は論理削除（`deleted_at`）されて月間ランキング・マイページの
 * 履歴・自己ベストとの比較から消え、その土俵の自己ベスト（全期間ランキング）は
 * 残りの記録から組み直し、付与した EXP は取り消す。理由と取り除いた値は監査ログ
 * （対象は記録の持ち主）に残る。段級位は試験の合否で決まるので触れない。取り除いた
 * 記録は `status=removed` で見返せ、状態の列に理由を出す。詳しくは
 * `lib/db/remove-challenge-result.ts`。
 *
 * @flow 絞り込み（練習・状態・並び・ユーザー・ペースの上限）を送信 → 表で記録を見る
 * → 不正なら「取り除く」→ 理由を書いて確定 → 行が「取り除き済み」になる
 */
export default async function AdminChallengeResultsPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();

  const {
    page,
    board: rawBoard,
    user: rawUser,
    pace: rawPace,
    status,
    sort,
  } = await searchParamsCache.parse(searchParams);
  const boardFilter = parseBoardFilter(rawBoard);
  const userFilter = rawUser.trim();
  const maxPace = parseMaxPace(rawPace);

  const [t, tRoot, userIds] = await Promise.all([
    getTranslations("admin.challengeResults"),
    getTranslations(),
    resolvePlayerIds(userFilter),
  ]);

  const { rows, totalCount, currentPage, totalPages } =
    await fetchChallengeResultListPage(
      {
        menuType: boardFilter.menuType,
        leaderboardKey: boardFilter.leaderboardKey,
        userIds,
        maxPaceSeconds: maxPace,
        status,
        sort,
      },
      page,
    );

  const appliedBoard = boardFilter.menuType === undefined ? "" : rawBoard;
  const buildHref = (p: number) => {
    const params = new URLSearchParams();
    params.set("page", String(p));
    if (appliedBoard) params.set("board", appliedBoard);
    if (userFilter) params.set("user", userFilter);
    if (maxPace !== undefined) params.set("pace", String(maxPace));
    if (status !== DEFAULT_STATUS) params.set("status", status);
    if (sort !== DEFAULT_SORT) params.set("sort", sort);
    return `/admin/challenge-results?${params.toString()}`;
  };

  /**
   * 練習名と、土俵の内訳（三麻の記録の「三麻」・バリアントが複数ある練習の
   * バリアント名）。レジストリに無い値は生のまま
   */
  const practiceLabel = ({
    menuType,
    leaderboardKey,
    tableFormat,
  }: {
    readonly menuType: string;
    readonly leaderboardKey: string;
    readonly tableFormat: string;
  }) => {
    const { title, variant } = variantLabel(menuType, leaderboardKey);
    // 四麻は既定なので書かない。三麻だけを区別して出す
    const format =
      tableFormat === DEFAULT_TABLE_FORMAT
        ? undefined
        : isTableFormat(tableFormat)
          ? // 例: common.tableFormat.sanma
            tRoot(`common.tableFormat.${tableFormat}`)
          : tableFormat;
    const details = [format, variant].filter((label) => label !== undefined);
    return {
      title,
      detail: details.length === 0 ? undefined : details.join(" / "),
    };
  };
  const variantLabel = (menuType: string, leaderboardKey: string) => {
    if (!isPracticeMenuType(menuType)) {
      return { title: menuType, variant: leaderboardKey };
    }
    const practice = practiceMenuByType(menuType);
    // 例: practice.practices.jantouFu.title
    const title = tRoot(`practice.practices.${practice.messageKey}.title`);
    if (practice.variants.length <= 1) return { title, variant: undefined };
    const variant = practice.variants.includes(leaderboardKey)
      ? // 例: jantou-fu.variants.all.label
        tRoot(`${practice.namespace}.variants.${leaderboardKey}.label`)
      : leaderboardKey;
    return { title, variant };
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-surface-600">{t("description")}</p>

      <ChallengeResultFilters
        current={{
          board: appliedBoard,
          user: userFilter,
          pace: maxPace === undefined ? "" : String(maxPace),
          status,
          sort,
        }}
      />

      <p className="text-sm text-surface-500">
        {t("count", { count: totalCount })}
      </p>

      <div className="admin-table">
        <table className="w-full text-left text-sm">
          {/* 例: admin.challengeResults.columns.recordedAt */}
          <TableHead labels={COLUMNS.map((key) => t(`columns.${key}`))} />
          <tbody>
            {rows.length === 0 ? (
              <TableEmptyRow
                columnCount={COLUMNS.length}
                label={t("noResults")}
              />
            ) : (
              rows.map((row) => {
                const isRemoved = row.deletedAt !== null;
                const pace = secondsPerAnswer(row);
                const label = practiceLabel(row);
                const player = row.username ?? row.userId;
                return (
                  <tr key={row.id} className="border-t border-surface-200">
                    <td className="px-4 py-3 whitespace-nowrap text-surface-500">
                      {formatAdminDateTime(row.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link
                        href={`/admin/users/${row.userId}`}
                        className={TEXT_LINK_CLASSES}
                      >
                        {row.username ?? t("noUsername")}
                      </Link>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div>{label.title}</div>
                      {label.detail !== undefined && (
                        <div className="text-xs text-surface-500">
                          {label.detail}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {row.score}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {row.incorrectAnswers}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {t("seconds", { seconds: row.timeTaken })}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {pace === undefined ? (
                        <span className="text-surface-400">-</span>
                      ) : (
                        pace.toFixed(2)
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isRemoved ? (
                        <div className="space-y-1">
                          <span className={adminChipClasses("danger")}>
                            {t("statusRemoved")}
                          </span>
                          <div className="text-xs text-surface-500">
                            {formatAdminDateTime(
                              row.removal?.removedAt ?? row.deletedAt,
                            )}
                          </div>
                          {row.removal?.reason && (
                            <div className="max-w-xs text-xs break-words text-surface-600">
                              {row.removal.reason}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className={adminChipClasses("success")}>
                          {t("statusLive")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {!isRemoved && (
                        <DeleteChallengeResultButton
                          resultId={row.id}
                          target={t("deleteModal.target", {
                            player,
                            practice:
                              label.detail === undefined
                                ? label.title
                                : `${label.title} / ${label.detail}`,
                            score: row.score,
                            mistakes: row.incorrectAnswers,
                            seconds: row.timeTaken,
                            recordedAt: formatAdminDateTime(row.createdAt),
                          })}
                        />
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <AdminPaginationNav
        currentPage={currentPage}
        totalPages={totalPages}
        buildHref={buildHref}
      />
    </div>
  );
}
