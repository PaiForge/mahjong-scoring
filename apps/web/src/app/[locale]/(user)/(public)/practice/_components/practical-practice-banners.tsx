import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HaiKind, type TableFormat } from "@mahjong-scoring/core";
import {
  DEMO_MENTSU_HAND,
  DEMO_SANMA_HAND,
} from "@mahjong-scoring/features/board/demo-score-question";
import { splitAgariHai } from "@mahjong-scoring/features/board/agari-hai";
import {
  AGARI_SCORE_PRACTICE_HREF,
  TENPAI_SCORE_PRACTICE_HREF,
} from "@mahjong-scoring/features/routes";
import type { QuotaMenu } from "@mahjong-scoring/features/quota/limits";
import { TehaiHand } from "../../_components/tehai-hand";
import { TileSet } from "@/app/[locale]/(user)/_components/tile-set";
import { ChevronRightIcon } from "@/app/[locale]/(user)/_components/icons/chevron-right-icon";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import { currentLocale } from "@/i18n/current-locale";
import { PracticeEntryQuota } from "./practice-entry-quota";

// 三筒で和了するデモから1枚抜いた、三筒・六筒待ちの聴牌形。
const TENPAI_TILES = splitAgariHai(
  DEMO_MENTSU_HAND.closed,
  DEMO_MENTSU_HAND.agariHai,
).closedTiles;

async function PracticalPracticeCard({
  menu,
  planLink,
  tableFormat = "yonma",
}: {
  readonly menu: QuotaMenu;
  /** どちらの形式の入口か。三麻は三麻の牌姿と説明で見せる */
  readonly tableFormat?: TableFormat;
  /** 利用枠の料金のリンクをいつ出すか（{@link PracticeEntryQuota} の `planLink`） */
  readonly planLink?: "always" | "whenExhausted";
}) {
  const [t, locale] = await Promise.all([
    getTranslations("practice"),
    currentLocale(),
  ]);
  const isScore = menu === "agari-score";
  const key = isScore ? "agariScoreBanner" : "tenpaiScoreBanner";
  const isSanma = tableFormat === "sanma";
  const scoreHand = isSanma ? DEMO_SANMA_HAND : DEMO_MENTSU_HAND;
  // 行き先の説明・設定のページは練習一覧と同じ言語で公開している（その言語の URL）
  const href = resolveNavTargetFor(
    isScore ? AGARI_SCORE_PRACTICE_HREF : TENPAI_SCORE_PRACTICE_HREF,
    locale,
  ).href;
  return (
    // 基礎練習のカード（PracticeCard）と同じ組み方: カード自体は押せる面では
    // なく、右下の「くわしく見る」だけがリンク。行き先は play ではなく説明と
    // 設定のページなので、「練習する」のように始まる印象の文言は使わない
    // （緑はボタン = 押して始める面の色で、リンクには使わない）
    <article className="flex h-full flex-col rounded-panel border border-panel bg-card">
      <div className="flex flex-1 flex-col p-5">
        {/* 題名を帯の上に置き、大きさも基礎練習のカード（PracticeCard）に
            そろえる。練習一覧の 2 つのモードでカードの読み順が変わらないように */}
        <h3 className="text-base font-bold text-surface-900">
          {t(`${key}.title`)}
        </h3>
        <div
          aria-hidden="true"
          className="mt-4 flex min-h-40 flex-col justify-center gap-4 overflow-hidden rounded-lg bg-table p-3"
        >
          <TehaiHand
            tehai={{
              closed: isScore ? scoreHand.closed : TENPAI_TILES,
              exposed: [],
            }}
            agariHai={isScore ? scoreHand.agariHai : undefined}
            agariLabel={isScore ? t("preview.tsumo") : undefined}
          />
          {isScore ? (
            <p className="text-center text-sm font-bold text-white">
              {t("preview.score")}
            </p>
          ) : (
            <div className="flex justify-center gap-5">
              {[HaiKind.PinZu3, HaiKind.PinZu6].map((tile) => (
                <div key={tile} className="flex items-center gap-2">
                  <TileSet tiles={[tile]} size="sm" />
                  <span className="text-xs font-bold leading-6 text-white">
                    {t("preview.ron")}
                    <br />
                    {t("preview.tsumoScore")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <p className="mt-4 flex-1 text-sm leading-relaxed text-surface-500">
          {t(
            isScore && isSanma
              ? "agariScoreBanner.sanmaDescription"
              : `${key}.description`,
          )}
        </p>
        <div className="mt-4 flex justify-end">
          <Link
            href={href}
            className={`flex items-center text-sm font-bold ${TEXT_LINK_CLASSES}`}
          >
            {t("detail")}
            <ChevronRightIcon className="ml-1 size-4" />
          </Link>
        </div>
      </div>
      <div className="border-t border-panel px-5 py-4">
        <PracticeEntryQuota menu={menu} planLink={planLink} />
      </div>
    </article>
  );
}

/**
 * 実戦練習・ダッシュボード・本日の問題の「もっと解く」で共有する、問題プレビュー付きの入口。
 *
 * @param planLink - 利用枠の料金のリンクをいつ出すか。本日の問題のように練習の外から
 *   誘う場所では、使い切ったときだけにする（`"whenExhausted"`）
 * @param tableFormat - 三麻のモードの画面に出すときは `"sanma"`（牌姿と説明が三麻になる）
 */
export function AgariScorePracticeBanner({
  planLink,
  tableFormat,
}: {
  readonly planLink?: "always" | "whenExhausted";
  readonly tableFormat?: TableFormat;
} = {}) {
  return (
    <PracticalPracticeCard
      menu="agari-score"
      planLink={planLink}
      tableFormat={tableFormat}
    />
  );
}

export function TenpaiScorePracticeBanner() {
  return <PracticalPracticeCard menu="tenpai-score" />;
}
