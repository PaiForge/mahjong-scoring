import { Fragment } from "react";
import { getTranslations } from "next-intl/server";

import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import {
  LinkRow,
  LinkRowList,
} from "@/app/[locale]/(user)/_components/link-row";
import { JapaneseOnlyMark } from "@/app/[locale]/(user)/_components/locale-nav-link";
import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import {
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";
import type { ProblemSummary } from "@mahjong-scoring/features/practice/problem-summary";
import {
  AGARI_SCORE_PRACTICE_HREF,
  TENPAI_SCORE_PRACTICE_HREF,
} from "@mahjong-scoring/features/routes";

import { getTileNames } from "../_lib/tile-names";

/** 点数表のパス */
const SCORE_TABLE_PATH = "/reference/score-table";

interface ProblemConditionsProps {
  /** 盤面から読める条件（正解・役・符・待ち・裏ドラ表示牌を持たない） */
  readonly summary: ProblemSummary;
  readonly locale: SupportedLocale;
}

/**
 * 問題ページの下に置く「この問題の条件」と関連ページへのリンク
 * 問題条件セクション
 *
 * @design 盤面にある条件を、サーバーで文字にもう一度描く
 * 盤面はクライアントで問題を組み立てる（正解が開いた人のルール設定で決まるため）
 * ので、サーバーの HTML ではスケルトンになる。JS を実行しないクローラーや SNS の
 * プレビューが読める本文と、索引させたいページ（練習の説明・点数表）への内部リンクを、
 * この節がサーバーの HTML に持たせる。クライアントコンポーネントにしない。
 *
 * 盤面の外・下に置く。盤面の中に入れると、スケルトンや「出題できない」表示のときに
 * 一緒に消える。上に置くと、開いた直後に盤面の先頭へ送るスクロールで隠れる。
 *
 * 解く前に目に入るので、受け取るのは {@link ProblemSummary} だけにする。正解・役・符・
 * 待ち・裏ドラ表示牌はこの型に無く、ここで盤面を読み直して足さない。
 */
export async function ProblemConditions({
  summary,
  locale,
}: ProblemConditionsProps) {
  const [t, tNav, tiles] = await Promise.all([
    getTranslations("problem"),
    getTranslations("nav"),
    getTileNames(locale),
  ]);
  const { agari } = summary;
  const isAgariScore = summary.kind === "agari-score";

  const rows: readonly { readonly label: string; readonly value: string }[] = [
    {
      label: t("conditions.labels.kind"),
      value: isAgariScore
        ? t("conditions.values.agariScore")
        : t("conditions.values.tenpaiScore"),
    },
    ...(summary.sanma === undefined
      ? []
      : [
          {
            label: t("conditions.labels.tableFormat"),
            value: t("conditions.values.sanma"),
          },
          {
            label: t("conditions.labels.nukiDora"),
            value: t("conditions.values.nukiPeiCount", {
              count: summary.sanma.nukiPeiCount,
            }),
          },
        ]),
    {
      label: t("conditions.labels.bakaze"),
      value: tiles.nameOf(summary.bakaze),
    },
    {
      label: t("conditions.labels.jikaze"),
      value: tiles.nameOf(summary.jikaze),
    },
    ...(agari === undefined
      ? []
      : [
          {
            label: t("conditions.labels.agari"),
            value: t(
              agari.isTsumo
                ? "conditions.values.tsumo"
                : "conditions.values.ron",
              { agariHai: tiles.nameOf(agari.hai) },
            ),
          },
        ]),
    {
      label: t("conditions.labels.riichi"),
      value: summary.isRiichi
        ? t("conditions.values.yes")
        : t("conditions.values.no"),
    },
    {
      label: t("conditions.labels.doraMarkers"),
      value: tiles.listOf(summary.doraMarkers),
    },
    {
      label: t("conditions.labels.closed"),
      value: tiles.listOf(summary.closed),
    },
    {
      label: t("conditions.labels.exposed"),
      value:
        summary.exposed.length === 0
          ? t("conditions.values.no")
          : tiles.join(
              summary.exposed.map(({ type, hais }) =>
                t("conditions.values.meld", { type, hais: tiles.listOf(hais) }),
              ),
            ),
    },
  ];

  const links = [
    isAgariScore
      ? { path: AGARI_SCORE_PRACTICE_HREF, title: t("links.agariScore") }
      : { path: TENPAI_SCORE_PRACTICE_HREF, title: t("links.tenpaiScore") },
    { path: SCORE_TABLE_PATH, title: t("links.scoreTable") },
  ].map(({ path, title }) => ({
    title,
    target: resolveNavTargetFor(path, locale),
  }));

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <SectionTitle>{t("conditions.title")}</SectionTitle>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 text-sm">
          {rows.map(({ label, value }) => (
            <Fragment key={label}>
              <dt className="font-bold">{label}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>
      </section>
      <section className="space-y-4">
        <SectionTitle>{t("links.title")}</SectionTitle>
        <LinkRowList>
          {links.map(({ title, target }) => (
            <LinkRow
              key={target.href}
              href={target.href}
              hrefLang={target.crossLocale ? DEFAULT_LOCALE : undefined}
              title={title}
              trailing={
                target.crossLocale ? (
                  <JapaneseOnlyMark label={tNav("language.japaneseOnly")} />
                ) : undefined
              }
            />
          ))}
        </LinkRowList>
      </section>
    </div>
  );
}
