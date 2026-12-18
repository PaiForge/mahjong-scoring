import { useCallback, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslations } from "use-intl";

import { useAuth } from "../auth/use-auth";
import { Button } from "../components/button";
import { SymbolIcon, type SymbolName } from "../components/icons/symbol-icon";
import { TextLink } from "../components/text-link";
import { useHardwareBack } from "../hooks/use-hardware-back";
import { contentColumn, useContentWidth } from "../layout";
import { themed, useColors } from "../lib/use-theme";
import { DeviceFrame } from "./device-frame";
import { onboardingSlides, type OnboardingSlide } from "./onboarding-gate";
import { SlidePreview } from "./slide-previews";

/** 紹介の出口。ホームへ出るか、登録の画面を開くか */
export type OnboardingExit = "home" | "sign-up";

/** スライドの見出しの上に置く記号（タブ・マイページの入口と同じ記号） */
const SLIDE_ICONS: Readonly<Record<OnboardingSlide, SymbolName>> = {
  lessons: "lessons",
  practice: "practice",
  dojo: "dojo",
  account: "person",
};

/** 下端の余白の下限（ホームインジケーターの無い端末） */
const FOOTER_PADDING = 16;

/** 1 枚の左右の余白 */
const SLIDE_PADDING = 24;

/** 見本（端末の枠）の左右の余白。1 枚の余白の内側にさらに空ける */
const PREVIEW_MARGIN = 24;

/**
 * 初回の紹介（全画面のスライド）
 * 紹介画面
 *
 * @description
 * アプリを初めて開いた人に、何ができるかを 1 枚 1 つずつ見せる: レッスンで学ぶ →
 * 練習する → 段級位（黒帯）を目指す → 登録すると記録が残る。並びは行程の 3 段
 * （学ぶ → 練習する → 認定される）と同じ。登録の枚はゲストにだけ出す
 * （`onboardingSlides`）。
 *
 * 1 枚の組み方は上から、記号・見出し（2 行）・補足（1〜2 行）・端末の枠に入れた
 * 画面の見本。見本は下端が固定のフッターで切れ、画面が続いて見える。枠の外は
 * 3 つだけ:
 * - 右上の文字の操作 — 「スキップ」。最後の枚では、ゲストなら「登録せずに始める」に
 *   替わり（同じ位置の同じ意味 = この先を見ずに出る）、それ以外は出さない
 * - フッターの点 — 何枚目か
 * - フッターの主ボタン — 「次へ」。最後の枚では、ゲストなら「無料で登録する」、
 *   それ以外は「始める」
 *
 * 枚は横に送れる（スワイプ）。「次へ」も同じ並びを 1 枚ぶん送るだけ。
 *
 * 登録は任意で、ゲストのまま設定以外の全機能を使える。最後の枚に登録せずに出る
 * 操作を必ず置く（登録を通らないと使えないアプリに見せない）。
 *
 * 却下:
 * - 「登録せずに始める」を主ボタンの下に置く形 — 最後の枚だけフッターが高くなり、
 *   点とボタンが枚の境目で跳ねる。見本の高さも枚ごとに変わる
 * - 枚ごとに違う行き先のボタン（参考にした blindfold-chess の形）— 行き先の画面で
 *   説明を続ける仕組みが要る。ここは読んで閉じるだけの紹介で、どこから出ても
 *   ホームの「次にやること」が最初の一歩を示す
 * - 画面を撮った画像の見本 — 理由は `SlidePreview`
 *
 * @flow
 * 1. 「次へ」かスワイプで枚を送る。Android の戻るボタンは 1 枚戻す
 * 2. 「スキップ」「登録せずに始める」「始める」で `onExit("home")`
 * 3. 「無料で登録する」で `onExit("sign-up")`
 *
 * @param onExit - 紹介を出るときに呼ぶ。見終えた記録と遷移は呼び出し側（ルート）が持つ
 * @param onLeaveFirst - Android の戻るボタンを 1 枚目で押したときに呼ぶ
 */
export function OnboardingScreen({
  onExit,
  onLeaveFirst,
}: {
  readonly onExit: (exit: OnboardingExit) => void;
  readonly onLeaveFirst: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("mobileApp.onboarding");
  const tAll = useTranslations();
  const insets = useSafeAreaInsets();
  // 1 枚の幅（ページ送りの単位）。広い窓では本文の列の幅で、枚は列ごと中央に置く
  const width = useContentWidth();
  const { status } = useAuth();
  // 開いたときの枚の並びで通す（途中でログインの状態が変わっても枚を増減しない）
  const [slides] = useState(() => onboardingSlides(status));
  const [page, setPage] = useState(0);
  const pager = useRef<ScrollViewInstance>(null);
  const isLast = page === slides.length - 1;
  const endsWithAccount = slides[slides.length - 1] === "account";

  const goTo = useCallback(
    (next: number) => pager.current?.scrollTo({ x: next * width }),
    [width],
  );

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    setPage(Math.min(Math.max(next, 0), slides.length - 1));
  };

  useHardwareBack(
    useCallback(() => {
      if (page > 0) goTo(page - 1);
      else onLeaveFirst();
    }, [page, goTo, onLeaveFirst]),
  );

  /** 見本の画面の見出し（その画面の本物の見出しと同じ辞書キー） */
  const previewTitles: Readonly<Record<OnboardingSlide, string>> = {
    lessons: tAll("nav.learn"),
    practice: tAll("agariScore.title"),
    dojo: tAll("nav.dojo"),
    account: tAll("nav.mypage"),
  };

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top, paddingLeft: insets.left },
        { paddingRight: insets.right },
      ]}
    >
      <View style={[contentColumn, styles.column]}>
        <View style={styles.top}>
          {!isLast && (
            <TextLink testID="onboarding-skip" onPress={() => onExit("home")}>
              {t("skip")}
            </TextLink>
          )}
          {isLast && endsWithAccount && (
            <TextLink testID="onboarding-guest" onPress={() => onExit("home")}>
              {t("startAsGuest")}
            </TextLink>
          )}
        </View>

        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          style={styles.pager}
        >
          {slides.map((slide) => (
            <View key={slide} style={[styles.slide, { width }]}>
              <View style={styles.icon}>
                <SymbolIcon
                  name={SLIDE_ICONS[slide]}
                  size={26}
                  color={colors.brandSubtleForeground}
                />
              </View>
              {/* 例: mobileApp.onboarding.slides.lessons.title（完成形のキーで grep したときにここへ着地させるための例） */}
              <Text accessibilityRole="header" style={styles.title}>
                {t(`slides.${slide}.title`)}
              </Text>
              {/* 2 行目に 1〜2 文字だけ残さない（iOS。日本語は語の切れ目が無く、端で折れる） */}
              <Text style={styles.description} lineBreakStrategyIOS="push-out">
                {t(`slides.${slide}.description`)}
              </Text>
              <View style={styles.preview}>
                <DeviceFrame
                  title={previewTitles[slide]}
                  width={width - 2 * (SLIDE_PADDING + PREVIEW_MARGIN)}
                >
                  <SlidePreview slide={slide} />
                </DeviceFrame>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, FOOTER_PADDING) },
        ]}
      >
        {/* 帯の地と線は窓の端まで、中身は枚と同じ列に収める */}
        <View style={[contentColumn, styles.footerColumn]}>
          <View
            style={styles.dots}
            accessible
            accessibilityLabel={t("progress", {
              current: page + 1,
              total: slides.length,
            })}
          >
            {slides.map((slide, index) => (
              <View
                key={slide}
                style={[styles.dot, index === page && styles.dotCurrent]}
              />
            ))}
          </View>
          {isLast ? (
            <Button
              size="lg"
              fullWidth
              testID={
                endsWithAccount ? "onboarding-sign-up" : "onboarding-start"
              }
              onPress={() => onExit(endsWithAccount ? "sign-up" : "home")}
            >
              {t(endsWithAccount ? "signUp" : "start")}
            </Button>
          ) : (
            <Button
              size="lg"
              fullWidth
              testID="onboarding-next"
              onPress={() => goTo(page + 1)}
            >
              {t("next")}
            </Button>
          )}
        </View>
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.card,
    },
    top: {
      // 文字の操作が無い枚でも高さを保ち、下の枚の位置を動かさない
      height: 44,
      paddingHorizontal: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
    },
    column: {
      flex: 1,
    },
    pager: {
      flex: 1,
    },
    slide: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: SLIDE_PADDING,
    },
    icon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.brandSubtle,
    },
    title: {
      marginTop: 16,
      // 2 行ぶんを常に確保し、1 行で収まる言語・枚でも下の見本の位置をそろえる
      minHeight: 60,
      fontSize: 22,
      lineHeight: 30,
      fontWeight: "700",
      textAlign: "center",
      color: colors.foreground,
    },
    description: {
      marginTop: 8,
      minHeight: 44,
      fontSize: 15,
      lineHeight: 22,
      textAlign: "center",
      color: colors.surface600,
    },
    preview: {
      flex: 1,
      alignSelf: "stretch",
      marginTop: 20,
      marginHorizontal: PREVIEW_MARGIN,
    },
    footer: {
      paddingTop: 16,
      paddingHorizontal: 16,
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.panel,
    },
    footerColumn: {
      gap: 16,
    },
    dots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 10,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.surface300,
    },
    // 小さな点は塗りだけで現在地を示す。ダークの selected は地との差が小さく見えないので
    // selectedRing で塗る（ライトは同じ墨）
    dotCurrent: {
      backgroundColor: colors.selectedRing,
    },
  }),
);
