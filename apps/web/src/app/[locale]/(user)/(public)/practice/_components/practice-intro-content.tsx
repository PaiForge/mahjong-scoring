import type { ReactNode } from "react";
import { ExamStartCta } from "@/app/[locale]/(user)/(public)/exam/_components/exam-start-cta";
import { HowToPlaySection } from "./how-to-play-section";
import { LeaderboardPreviewLoader } from "./leaderboard-preview-loader";
import { PracticeRelatedChapters } from "./practice-related-chapters";
import { TableModeStartCta } from "./table-mode-start-cta";
import { VariantStartPanel } from "./variant-start-panel";
import { buildPracticeStartCtaLabels } from "@mahjong-scoring/features/practice/start-cta-labels";
import { getTranslations } from "next-intl/server";
import {
  LinkRow,
  LinkRowList,
} from "@/app/[locale]/(user)/_components/link-row";
import { NativeAdRow } from "@/app/[locale]/(user)/_components/native-ad-row";
import { getNativeAdCreative } from "@/lib/ads/creatives";
import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import { resolvePublishedHref } from "@/i18n/navigation";
import { currentLocale } from "@/i18n/current-locale";
import { DEFAULT_LOCALE } from "@mahjong-scoring/features/i18n/locales";
import type { PracticeMenuSlug } from "@mahjong-scoring/features/practice-menu-types";
import { rankRequiringMenu } from "@mahjong-scoring/features/ranks/registry";
import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { LinkButton } from "@/app/[locale]/(user)/_components/link-button";
import { PlayIcon } from "@/app/[locale]/(user)/_components/icons/play-icon";
import { practiceMenuBySlug } from "@mahjong-scoring/features/practice-menu-types";
import { isExamMenu } from "@mahjong-scoring/features/practice/catalog";
import { practiceSupportsTableFormat } from "@mahjong-scoring/features/practice/table-formats";
import { TableModeContent } from "@/app/[locale]/(user)/_components/table-mode-content";
import { YonmaOnlyNotice } from "@/app/[locale]/(user)/_components/yonma-only-notice";
import { practiceListHref } from "../_lib/practice-web-routes";
import {
  DOJO_PATH,
  LEADERBOARD_PATH,
  PRACTICE_PATH,
  practicePlayHref,
  practiceTrainingHref,
} from "@mahjong-scoring/features/routes";
import { PRACTICE_SCROLL_HASH } from "../_lib/scroll-anchor";

/** `LinkRow` の href・hrefLang（言語をまたぐなら文書ごと読み込む `<a hrefLang="ja">`） */
function linkRowTarget(target: {
  readonly href: string;
  readonly crossLocale: boolean;
}) {
  return target.crossLocale
    ? ({ href: target.href, hrefLang: DEFAULT_LOCALE } as const)
    : { href: target.href };
}

interface PracticeIntroContentProps {
  /** i18n ネームスペース（例: "jantouFu"） */
  readonly namespace: string;
  /** 練習スラッグ（例: "jantou-fu"） */
  readonly slug: PracticeMenuSlug;
  /**
   * トレーニングモードへのボタンを表示するかどうか（デフォルト: false）。
   * 昇級試験は常に模試（トレーニング）の導線を持つため、この旗を見ない。
   * 出題設定を持つ練習（レジストリの `variants`）も見ない —
   * {@link VariantStartPanel} が設定と一緒に両方の導線を出す。
   */
  readonly showTraining?: boolean;
  /**
   * 問題方式（遊び方）のビジュアルデモ。渡された場合は説明文の代わりに
   * 「問題方式」セクションとして実際の出題例を表示する。
   */
  readonly howToPlay?: ReactNode;
  /**
   * 開始ボタンの直前に置く注意書き（昇級試験の合格条件パネル等）。
   * 開始前に必ず目に入る位置に出したい情報のためのスロット。
   */
  readonly notice?: ReactNode;
}

/**
 * 練習説明ページの共通コンテンツ
 * 練習説明共通
 *
 * @remarks
 * レッスンのセクションは {@link PracticeRelatedChapters} が練習と昇級試験の
 * どちらかで見出しと章の集合を決める（結果ページと共有する）。練習ページ側で
 * パスを渡したり表示可否を切り替えたりはしない。
 *
 * @design 言語は自分で取る
 * 練習・昇級試験の説明ページの多くがこの部品を使うため、locale は props で通さず
 * `currentLocale()` で取る。ページの `prepareRouteLocale`（`setRequestLocale`）が
 * 先に走っている前提で、そうでないと headers を読み静的生成を失う。取った言語で
 * 広告（日本語以外では出さない）・開始ボタンと行リンクの href（その言語で公開して
 * いれば同じ言語の URL。`resolveNavTargetFor`）・ランキングのプレビューを決める。
 * `ExamStartCta` へ渡す href（`playHref` 等）はその言語の最終 URL で、受け取る側で
 * 接頭辞を付け直さない。練習の開始ボタンは対局の形式（端末のモード）で行き先が
 * 変わるので、クライアントの `TableModeStartCta`・`VariantStartPanel` が自分で組む。
 *
 * @design ランキングのプレビューは `/leaderboard` を公開している言語だけ
 * プレビューは他の利用者の表示名を見せ、行き先もランキングの画面。その言語で
 * ランキングを公開していなければ出さない（`resolvePublishedHref` が undefined）。
 * 判定は言語の分岐ではなく公開状態なので、英語のランキングを公開すれば何も
 * 書き換えずに現れる。判定はここ（サーバー）で行い、Server Action を呼ぶ
 * クライアントの `LeaderboardPreviewLoader` に公開状態の判定を持ち込まない。
 *
 * 三麻に対応した練習では、三麻のモードのあいだプレビューを出さない。ランキングは
 * 四麻の記録だけで、三麻で始める人に見せても比べられない。対応していない練習は
 * 三麻のモードでも四麻で始まるので、そのまま出す。
 */
export async function PracticeIntroContent({
  namespace,
  slug,
  showTraining = false,
  howToPlay,
  notice,
}: PracticeIntroContentProps) {
  const t = await getTranslations(namespace);
  const tc = await getTranslations("challenge");
  const tp = await getTranslations("practice");
  const tt = await getTranslations("training");
  const tDojo = await getTranslations("dojo");
  const tRanks = await getTranslations("ranks");
  const locale = await currentLocale();
  const isExam = isExamMenu(slug);
  const supportsSanma = practiceSupportsTableFormat(slug, "sanma");
  /** 今の言語で張る href（日本語は入力のまま） */
  const hrefFor = (path: string) => resolveNavTargetFor(path, locale).href;
  const showLeaderboard =
    !isExam && resolvePublishedHref(LEADERBOARD_PATH, locale) !== undefined;
  // 昇級試験は練習一覧のカードにならず道場から入るため、親も道場にする
  const parent = isExam
    ? { label: tDojo("title"), href: DOJO_PATH }
    : { label: tp("title"), href: PRACTICE_PATH };

  // 段級位への導線（ページ末尾）に使う
  const examRank = isExam
    ? rankRequiringMenu(practiceMenuBySlug(slug).menuType)?.rank
    : undefined;
  // 広告は開始の導線とレッスンの後ろに置く（始める前に目に入れない）
  const ad = await getNativeAdCreative(
    isExam ? "exam-intro-native-ad" : "practice-intro-native-ad",
    locale,
  );

  return (
    <ContentContainer breadcrumb={[parent, { label: t("title") }]}>
      <PageTitle>{t("title")}</PageTitle>
      {/* カード内のセクション間マージンは space-y で等間隔に統一する */}
      <div className="space-y-8">
        {!supportsSanma && (
          <YonmaOnlyNotice subject={isExam ? "rank" : "practice"} />
        )}

        {/* 説明文は問題方式デモが冗長になるため、デモ未指定時のみ表示 */}
        {!howToPlay && (
          <p className="text-sm text-surface-500">{t("description")}</p>
        )}

        {howToPlay && (
          <HowToPlaySection
            title={t("howToPlay.title")}
            lead={t("howToPlay.lead")}
          >
            {howToPlay}
          </HowToPlaySection>
        )}

        {notice}

        {isExam ? (
          /* 昇級試験は本番 / 模試の 2 本。本番は受験資格（次に取る級か、
             達成済みの級の再挑戦）でボタンを出し分ける。ゲートはクライアント
             側の表示制御で、静的配信を保ったまま未ログイン・資格なしの案内を
             出す。模試は誰でも受けられる */
          <ExamStartCta
            slug={slug}
            playHref={hrefFor(
              `${practicePlayHref(slug)}${PRACTICE_SCROLL_HASH}`,
            )}
            trainingHref={hrefFor(
              `${practiceTrainingHref(slug)}${PRACTICE_SCROLL_HASH}`,
            )}
          />
        ) : practiceMenuBySlug(slug).hasSetup ? (
          /* 出題設定（バリアント）を持つ練習は、選択パネルが開始導線まで
             持つ。設定を選ばせてから play / training へ `?variant=` を
             載せて送るため、開始ボタンだけを先に出すことができない */
          <VariantStartPanel slug={slug} />
        ) : showTraining ? (
          <TableModeStartCta
            slug={slug}
            labels={buildPracticeStartCtaLabels(
              { challenge: tc, practice: tp, training: tt },
              practiceMenuBySlug(slug),
            )}
          />
        ) : (
          <LinkButton
            href={hrefFor(`${practicePlayHref(slug)}${PRACTICE_SCROLL_HASH}`)}
            size="lg"
            fullWidth
          >
            <PlayIcon className="size-4" />
            {tc("startButton")}
          </LinkButton>
        )}

        <PracticeRelatedChapters slug={slug} />

        {/* 目次は枠を持たないので、広告の行も枠を描かない（/lessons と同じ） */}
        {!isExam && ad && (
          <LinkRowList inset>
            <NativeAdRow creative={ad} />
          </LinkRowList>
        )}

        {/* 前提章の下に「その級の練習」への行リンクを置く。試験に落ちた人が
            次に行く先は教本の読み直しだけではなく、同じ範囲を数える練習でも
            ある。ダッシュボードが試験へ送るのと同じ行リンクで、押しても
            試験は始まらないことを見た目の重みでも揃える。 */}
        {examRank && (
          <LinkRowList>
            <LinkRow
              {...linkRowTarget(
                resolveNavTargetFor(
                  practiceListHref({ kind: "rank", value: examRank.slug }),
                  locale,
                ),
              )}
              leading={
                <span className="text-base" aria-hidden="true">
                  ✏️
                </span>
              }
              title={tRanks("practiceLink.title", {
                rank: tRanks(`names.${examRank.slug}`),
              })}
              description={tRanks("practiceLink.description")}
            />
            {/* 試験は目次の下ではなく、この行リンクの並びの末尾に置く */}
            {ad && <NativeAdRow creative={ad} />}
          </LinkRowList>
        )}

        {/* ランキングはタブバーに置かず、練習の入口で上位を見せて導線にする。
            昇級試験は記録を残さないため出さない */}
        {showLeaderboard &&
          (supportsSanma ? (
            <TableModeContent
              yonma={<LeaderboardPreviewLoader slug={slug} />}
            />
          ) : (
            <LeaderboardPreviewLoader slug={slug} />
          ))}
      </div>
    </ContentContainer>
  );
}
