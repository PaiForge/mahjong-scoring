import { memo, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { HaiKind, isOya } from "@mahjong-scoring/core";
import type { HaiKindId, Tehai } from "@mahjong-scoring/core";
import { kazeContextLabel } from "@mahjong-scoring/features/board/kaze-context-label";
import type { TehaiContext } from "@mahjong-scoring/features/board/tehai-context";
import { resolveBoardDora } from "@mahjong-scoring/features/settings/dora-display";
import { splitAgariHai } from "@mahjong-scoring/features/board/agari-hai";
import { useHandPresentation } from "@mahjong-scoring/features/board/use-hand-presentation";

import { AutoScale } from "../components/auto-scale";
import { HelpIconButton } from "../components/help-icon-button";
import { InfoModal } from "../components/info-modal";
import { SCREEN_CONTENT_PADDING_TOP } from "../components/screen";
import { TextLink } from "../components/text-link";
import { useDoraDisplayMode } from "../hooks/use-display-settings-store";
import { useContentColumnMargin } from "../layout";
import { borderWidth, radius } from "../lib/theme";
import { themed } from "../lib/use-theme";
import {
  useBoardBleed,
  useBoardFlushTop,
  useHandMaxScale,
} from "./board-bleed";
import { RiichiStick } from "./riichi-stick";
import { TehaiHand } from "./tehai-hand";
import {
  HAI_SM_HEIGHT,
  REFERENCE_HAND_WIDTH,
} from "@mahjong-scoring/features/board/hand-layout";
import {
  PREFERENCE_ANCHORS,
  preferencesItemHref,
} from "@mahjong-scoring/features/settings/preference-anchors";
import { LocaleHai } from "../components/locale-hai";

/** 牌を含まない状況行の高さ（px）。リーチ棒とその名札が収まる高さ */
const TEXT_ROW_HEIGHT = 22;

/**
 * 抜きドラの名札に添える牌（抜いた北）
 * 抜きドラ牌
 *
 * 枚数ぶん並べず、1 枚に「×枚数」を添える（理由は web の
 * `TehaiDisplay`）。
 */
const NUKI_DORA_TILES: readonly HaiKindId[] = [HaiKind.Pei];

interface TehaiDisplayProps {
  /** 表示する手牌（純手牌 + 副露） */
  readonly tehai: Pick<Tehai, "closed" | "exposed">;
  readonly context: TehaiContext;
  /**
   * 左右を画面端まで広げるか（省略時は置き場所の {@link useBoardBleed} に従う）
   */
  readonly fullBleed?: boolean;
}

/** 状況行のドラ・裏ドラ（名札 + 牌列） */
function DoraGroup({
  label,
  tiles,
  count,
  onHelp,
  helpLabel,
}: {
  readonly label: string;
  readonly tiles: readonly HaiKindId[];
  /** 牌の後ろに「×枚数」で添える枚数。省くと牌だけを出す */
  readonly count?: number;
  readonly onHelp?: () => void;
  readonly helpLabel?: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.doraGroup}>
      <Text style={styles.doraLabel}>{label}</Text>
      {onHelp !== undefined && helpLabel !== undefined && (
        <HelpIconButton onPress={onHelp} label={helpLabel} fontSize={12} />
      )}
      <View style={styles.doraTiles} pointerEvents="none">
        {tiles.map((tile, i) => (
          <LocaleHai key={i} hai={tile} size="sm" />
        ))}
      </View>
      {count !== undefined && <Text style={styles.doraCount}>×{count}</Text>}
    </View>
  );
}

/**
 * 出題盤面の手牌表示
 * 手牌表示
 *
 * web の `TehaiDisplay` の移植。麻雀卓の色（`table`。ライトは濃い緑、ダークは紺）の盤面に、上段で手牌の外から来る条件
 * （場・自風・親子・リーチ・ドラ、三麻なら「三麻」の表示と抜いた北）を 1 行で並べ、
 * 下段に手牌を置く。
 * 状況行も折り返さず、手牌と同じ倍率まで縮めて幅に収める。ドラの「?」で
 * ドラの見方（表示牌かドラそのものか）を説明し、設定へ送る。
 *
 * 練習の画面では手牌の見せ方（上下ランダム・理牌しない）を `HandPresentationContext` から
 * 引き、純手牌と和了牌にだけ当てる（web と同じ。副露・ドラ表示牌は変えない）。
 */
export const TehaiDisplay = memo(function TehaiDisplayComponent({
  tehai,
  context,
  fullBleed: fullBleedProp,
}: TehaiDisplayProps) {
  const styles = useStyles();
  const bleed = useBoardBleed();
  const fullBleed = fullBleedProp ?? bleed;
  // 先頭の盤面はヘッダーの直下に付ける（{@link useBoardFlushTop}）
  const flushTop = useBoardFlushTop() && fullBleed;
  // 広い窓では本文の列の外まで帯の地を伸ばし、牌は列の幅に収める
  const columnMargin = useContentColumnMargin();
  const handMaxScale = useHandMaxScale();
  const t = useTranslations("common");
  const router = useRouter();
  const doraDisplay = useDoraDisplayMode();
  const isIndicator = doraDisplay === "indicator";
  const [showDoraInfo, setShowDoraInfo] = useState(false);
  const [scale, setScale] = useState(1);

  const { doraTiles, uraDoraTiles } = useMemo(
    () => resolveBoardDora(context, doraDisplay),
    [context, doraDisplay],
  );
  // 抜いた北の枚数（三麻）。0 枚なら名札ごと出さない
  const nukiPeiCount = context.sanma?.nukiPeiCount ?? 0;
  const hasDoraTiles =
    doraTiles.length > 0 || uraDoraTiles.length > 0 || nukiPeiCount > 0;
  const oya = isOya(context.jikaze);

  // TehaiHand と同じ元の手牌・同じ規則で切り離す
  const split = useMemo(
    () => splitAgariHai(tehai.closed, context.agariHai),
    [tehai.closed, context.agariHai],
  );
  const presentation = useHandPresentation(split);

  return (
    <View
      style={[
        styles.frame,
        fullBleed ? styles.fullBleed : styles.inset,
        fullBleed &&
          columnMargin > 0 && {
            marginHorizontal: styles.fullBleed.marginHorizontal - columnMargin,
            paddingHorizontal:
              styles.fullBleed.paddingHorizontal + columnMargin,
          },
        flushTop && styles.flushTop,
      ]}
    >
      <View style={styles.infoRow}>
        <AutoScale
          referenceWidth={REFERENCE_HAND_WIDTH}
          naturalHeight={hasDoraTiles ? HAI_SM_HEIGHT : TEXT_ROW_HEIGHT}
          maxScale={scale}
          anchor="top"
        >
          <View style={styles.infoContent}>
            <Text style={styles.infoText}>
              {/* 三麻の盤面は先頭で名乗る（理由は web の `TehaiDisplay`） */}
              {context.sanma !== undefined && (
                <Text style={styles.sanma}>
                  {t("sanma.badge")}
                  {"  "}
                </Text>
              )}
              {kazeContextLabel(context.bakaze, context.jikaze, t)}
              <Text style={oya ? styles.oya : undefined}>
                {"  "}
                {oya ? t("dealer") : t("nonDealer")}
              </Text>
            </Text>
            {context.isRiichi && <RiichiStick label={t("riichi")} />}
            {doraTiles.length > 0 && (
              <DoraGroup
                label={t(isIndicator ? "doraIndicator" : "dora")}
                tiles={doraTiles}
                onHelp={() => setShowDoraInfo(true)}
                helpLabel={t("showDetailInfo")}
              />
            )}
            {uraDoraTiles.length > 0 && (
              <DoraGroup
                label={t(isIndicator ? "uraDoraIndicator" : "uraDora")}
                tiles={uraDoraTiles}
              />
            )}
            {/* 抜きドラは表示設定で読み替えない（抜いた北そのものと枚数を出す） */}
            {nukiPeiCount > 0 && (
              <DoraGroup
                label={t("sanma.nukiDora")}
                tiles={NUKI_DORA_TILES}
                count={nukiPeiCount}
              />
            )}
          </View>
        </AutoScale>
      </View>

      <TehaiHand
        tehai={tehai}
        agariHai={context.agariHai}
        agariLabel={
          context.isTsumo === undefined
            ? undefined
            : context.isTsumo
              ? t("tsumo")
              : t("ron")
        }
        onScaleChange={setScale}
        presentation={presentation}
        maxScale={handMaxScale}
      />

      <InfoModal
        isOpen={showDoraInfo}
        onClose={() => setShowDoraInfo(false)}
        title={t("doraInfoTitle")}
        closeLabel={t("close")}
        footnote={
          <TextLink
            onPress={() => {
              setShowDoraInfo(false);
              router.push(preferencesItemHref(PREFERENCE_ANCHORS.doraDisplay));
            }}
          >
            {t("doraInfoSettingsLink")}
          </TextLink>
        }
      >
        {t(isIndicator ? "doraInfoIndicator" : "doraInfoActual")}
      </InfoModal>
    </View>
  );
});

// 卓は役割の table / tableEdge（ダークは紺）。卓の上の文字（白・親の黄）は外観で替えない
const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: {
      backgroundColor: colors.table,
      borderColor: colors.tableEdge,
      paddingVertical: 12,
    },
    inset: {
      borderWidth: borderWidth.panel,
      borderRadius: radius.xl,
      paddingHorizontal: 12,
    },
    fullBleed: {
      marginHorizontal: -16,
      borderTopWidth: borderWidth.panel,
      borderBottomWidth: borderWidth.panel,
      paddingHorizontal: 8,
    },
    // 上の線はヘッダーの区切り線と重なって 2 本に見えるので引かない
    flushTop: {
      marginTop: -SCREEN_CONTENT_PADDING_TOP,
      borderTopWidth: 0,
    },
    infoRow: {
      marginBottom: 12,
    },
    infoContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    infoText: {
      fontSize: 14,
      color: colors.white,
    },
    oya: {
      color: "#fde047",
    },
    sanma: {
      fontWeight: "700",
    },
    doraGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    doraLabel: {
      fontSize: 12,
      color: "rgba(255,255,255,0.7)",
    },
    doraCount: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.white,
    },
    doraTiles: {
      flexDirection: "row",
      gap: 2,
    },
  }),
);
