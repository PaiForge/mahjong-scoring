import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { tableFormatOf, type TableFormat } from "@mahjong-scoring/core";
import { useTranslations } from "use-intl";
import { MOBILE_AD_SLOTS } from "@mahjong-scoring/features/ads/native-ad";
import {
  practiceMenuBySlug,
  type PracticeMenuSlug,
  type PracticeMenuType,
} from "@mahjong-scoring/features/practice-menu-types";
import {
  practiceHref,
  practicePlayHref,
} from "@mahjong-scoring/features/routes";

import { NativeAdCard } from "../../ads/native-ad-card";
import { useNativeAds } from "../../ads/use-native-ads";
import { RecordCtaCard } from "../../home/record-cta-card";
import { Button, buttonForeground } from "../../components/button";
import { FooterButtonPair } from "../../components/footer-button-pair";
import { RotateCcwIcon } from "../../components/icons/icons";
import { Screen } from "../../components/screen";
import { useHardwareBack } from "../../hooks/use-hardware-back";
import { SectionTitle } from "../../components/section-title";
import { themed, useColors } from "../../lib/use-theme";
import {
  useFinishComparison,
  useFinishExp,
  useFinishStatus,
} from "../../records/account-sync";
import { useChallengeResultStore } from "../challenge-result-store";
import { MistakeRevealProvider } from "../components/mistake-reveal";
import { PracticeRelatedChapters } from "../components/practice-chapter-section";
import { RecordSection } from "../components/record-section";
import { ResultScoreBar } from "../components/result-score-bar";
import type { PracticeScreens } from "../practice-screens";
import { useRouteSanmaRule } from "./use-route-sanma-rule";
import { useRouteVariant } from "./use-route-variant";
import { useCloseSession } from "../../hooks/use-close-session";

/**
 * チャレンジの結果画面
 *
 * @description
 * 本文は web の結果ページ（`ResultView`）と同じ並びからボタン群を抜いたもの:
 * 結果（正解・不正解の帯）→ あなたの記録（記録できた回だけ）→ 広告のカード →
 * 問題別の結果 → 記録の案内 → 関連するレッスン。
 * web の末尾にある総合ランキングの上位は置かない（アプリでは他の利用者の
 * 名前・アバターを見せない。`app/leaderboard/index.tsx`）。その下にある web の登録 CTA の
 * 位置には、記録が残らない人（ゲスト・ユーザー名未設定）にだけ記録の案内
 * （`RecordCtaCard`）を置く。文言はランキングに触れない（`recordCta.result`）。
 *
 * ログイン中のチャレンジは、結果の帯の下に成績を記録できたかを 1 行で添える
 * （送れなければ、次に通信できたときに送ると伝える）。記録できたら web の
 * 記録の節（{@link RecordSection}）と同じく、獲得経験値・今回 / 前回 /
 * これまでのベスト（「自己ベスト更新！」「初めての記録」）・マイレコードへの
 * 導線を結果の節の下に並べる。比較の値は確定の応答に載ってくる。
 *
 * 関連するレッスンは web と同じく最下部に置く（結果を見て復習したくなった
 * 人の行き先で、次の行動の「もう一度」より前に出さない）。見出しと章は
 * 説明画面と同じ（`PracticeRelatedChapters`）。
 *
 * 次の行動のボタンは本文に置かず、下端の帯に固定する（`Screen` の `footer`）。
 * 出題設定を持つ練習は「設定を変更 / もう一度」を 1 行に並べ（`FooterButtonPair`。
 * 説明画面の「トレーニング / チャレンジ」と同じ形・同じ位置）、持たない練習は
 * 「もう一度」だけ。問題別の結果を読み終えた位置からも、同じ範囲で再挑戦するか
 * 範囲を選び直すかを同じ場所で選べる。web はボタン群を本文に置き、主ボタンを
 * 問題別の結果の末尾にもう 1 つ置いて実現している。
 *
 * 却下: web と同じく「設定を変更する」と「練習一覧に戻る」を本文の途中に置く形
 * （以前はこれ）。「もう一度」だけが帯にあり、二択の片方がスクロールで画面の外へ
 * 流れた。「設定を変更」は × と同じ説明画面へ戻る操作だが、× からは範囲を
 * 選び直せることが読めないので帯にも置く。「練習一覧に戻る」は × と出口が
 * 重なるので置かない（全画面のモーダルを閉じるのはヘッダーの × に一本化する）。
 *
 * @flow
 * 1. チャレンジの画面が終了時に結果をメモリのストアへ置いてここへ置き換える
 * 2. 「もう一度」で同じ設定のチャレンジへ、「設定を変更」で説明画面へ
 * 3. ヘッダーの × と Android の戻るは結果のモーダルを閉じて下の画面へ戻る
 *
 * 結果はメモリのストアにしか無く、アプリを閉じると消える。再起動や
 * ディープリンクで結果が無いまま開いたときは、正解・不正解の帯の代わりに
 * その旨を書き、帯の「もう一度」で挑戦し直せるようにする。
 *
 * 閉じる操作をヘッダーに置くのは、本文のどこまでスクロールしても退出の
 * 手段を見えるところに残すため。結果は
 * チャレンジと同じ全画面のモーダルの中にあり（チャレンジの画面は結果へ
 * 置き換わっている）、× はそのモーダルを閉じて下の画面へ戻る。下が同じ練習の
 * 説明画面なら `?variant=` を今回の値に合わせ、下に何も無いときだけ説明画面へ
 * 置き換える（`useCloseSession`）。
 */
export function PracticeResultScreen({
  slug,
  screens,
}: {
  readonly slug: PracticeMenuSlug;
  readonly screens: PracticeScreens;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { namespace, hasSetup, menuType } = practiceMenuBySlug(slug);
  const t = useTranslations(namespace);
  const tc = useTranslations("challenge");
  const tp = useTranslations("practice");
  const router = useRouter();
  const variant = useRouteVariant(slug);
  const sanmaRule = useRouteSanmaRule(slug);
  const attempt = useChallengeResultStore((s) => s.attempt);
  const current = attempt?.slug === slug ? attempt : undefined;
  const { ProblemList } = screens;
  const [ad] = useNativeAds(MOBILE_AD_SLOTS.practiceResult);
  const close = useCloseSession(practiceHref(slug, variant));

  useHardwareBack(close);
  const retry = {
    label: tc("retryButton"),
    icon: (
      <RotateCcwIcon
        size={16}
        color={buttonForeground("primary", false, colors)}
      />
    ),
    onPress: () => router.replace(practicePlayHref(slug, variant, sanmaRule)),
    testID: "result-retry",
  };
  // 出題設定を持つ練習は「設定を変更」を左に並べる。押すと × と同じく説明画面へ
  // 戻り、そこで範囲を選び直す（説明画面の帯と同じ位置に「始める」がある）
  const footer = hasSetup ? (
    <FooterButtonPair
      secondary={{
        label: tc("changeSettingsShortButton"),
        onPress: close,
        testID: "result-change-settings",
      }}
      primary={retry}
    />
  ) : (
    <Button
      size="lg"
      fullWidth
      icon={retry.icon}
      onPress={retry.onPress}
      testID={retry.testID}
    >
      {retry.label}
    </Button>
  );

  return (
    <Screen
      title={t("title")}
      back
      backIcon="close"
      onBack={close}
      contentStyle={styles.content}
      footer={footer}
    >
      <MistakeRevealProvider>
        <View style={styles.section}>
          <SectionTitle>{tc("resultSectionTitle")}</SectionTitle>
          {/* 走った出題設定。設定を持つ練習だけ、見出しの下に 1 行（web と同じ） */}
          {hasSetup && (
            <Text style={styles.variant}>
              {tp("variantLabel", { label: t(`variants.${variant}.label`) })}
            </Text>
          )}
          {current !== undefined ? (
            <ResultScoreBar
              correct={current.finalResult.correctCount}
              total={current.finalResult.totalCount}
            />
          ) : (
            // 結果はメモリにしか無い。アプリの再起動やディープリンクで直接
            // 開くと空になるので、何も無い帯の代わりに理由と再挑戦を示す
            <Text style={styles.unavailable} testID="result-unavailable">
              {tc("resultUnavailable")}
            </Text>
          )}
          <RecordStatus attemptId={current?.recordedAttemptId} />
        </View>

        <RecordedSection
          attemptId={current?.recordedAttemptId}
          menuType={menuType}
          variant={variant}
          tableFormat={tableFormatOf(sanmaRule)}
        />

        {/* 記録の後ろに置く。前に置くと結果より先に広告が目に入る */}
        {ad !== undefined && <NativeAdCard creative={ad} />}

        {current !== undefined &&
          ProblemList !== undefined &&
          current.results.length > 0 && (
            <View style={styles.problemList}>
              <ProblemList results={current.results} />
            </View>
          )}

        <RecordCtaCard placement="result" />

        <PracticeRelatedChapters slug={slug} />
      </MistakeRevealProvider>
    </Screen>
  );
}

/** 成績を記録できたか（ログイン中のチャレンジだけ） */
function RecordStatus({
  attemptId,
}: {
  readonly attemptId: string | undefined;
}) {
  const styles = useStyles();
  const t = useTranslations("challenge.recording.status");
  const status = useFinishStatus(attemptId);
  if (status === undefined) return undefined;
  return (
    <Text style={styles.recordStatus} testID="record-status">
      {t(status)}
    </Text>
  );
}

/** 記録できたチャレンジの記録の節（ログイン中で成績を記録できた回だけ） */
function RecordedSection({
  attemptId,
  menuType,
  variant,
  tableFormat,
}: {
  readonly attemptId: string | undefined;
  readonly menuType: PracticeMenuType;
  readonly variant: string;
  readonly tableFormat: TableFormat;
}) {
  const status = useFinishStatus(attemptId);
  const exp = useFinishExp(attemptId);
  const comparison = useFinishComparison(attemptId);
  if (status !== "recorded") return undefined;
  return (
    <RecordSection
      exp={exp}
      comparison={comparison}
      menuType={menuType}
      variant={variant}
      tableFormat={tableFormat}
    />
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    recordStatus: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
    },
    content: {
      gap: 32,
    },
    variant: {
      fontSize: 14,
      color: colors.surface500,
    },
    unavailable: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
    },
    section: {
      gap: 16,
    },
    problemList: {
      gap: 16,
    },
  }),
);
