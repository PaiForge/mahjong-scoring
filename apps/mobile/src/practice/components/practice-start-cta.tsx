import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  practiceMenuBySlug,
  type PracticeMenuSlug,
} from "@mahjong-scoring/features/practice-menu-types";
import { buildPracticeStartCtaLabels } from "@mahjong-scoring/features/practice/start-cta-labels";
import {
  practicePlayHref,
  practiceTrainingHref,
} from "@mahjong-scoring/features/routes";

import { buttonForeground } from "../../components/button";
import { FooterButtonPair } from "../../components/footer-button-pair";
import { InfinityIcon, PlayIcon } from "../../components/icons/icons";
import { useTableMode } from "../../hooks/use-table-mode";
import { themed, useColors } from "../../lib/use-theme";

/**
 * チャレンジ / トレーニングの開始導線
 *
 * 説明画面の下端に固定する帯（`Screen` の `footer`）の中身。本文をどこまで
 * スクロールしていても始められるよう、2 つのボタンを 1 行に並べる
 * （`FooterButtonPair`）: 右にチャレンジ（主）、左にトレーニング（従）。
 * 上の 1 行はチャレンジのルール（制限時間・ミス上限）。
 *
 * 却下: web の `PracticeStartCta` の形（本文の途中に、チャレンジ / 「または」の
 * 区切り線 / トレーニングを縦に並べ、それぞれの下に説明を添える）— 以前はこれを
 * 写していた。主操作が本文と一緒に流れて画面の外へ出るうえ、「または」の線は
 * web のフォームの形に見える。トレーニングの説明（時間無制限・1 問ごとに答え合わせ）
 * は帯に 2 行目を足すことになるので載せていない。
 *
 * 三麻のモードなら、三麻に対応した練習は三麻で始める（URL に形式を載せる。対応して
 * いない練習では `practicePlayHref` が載せない）。
 */
export function PracticeStartCta({
  slug,
  variant,
  onStart,
}: {
  readonly slug: PracticeMenuSlug;
  readonly variant: string;
  /** チャレンジ・トレーニングのどちらかを押したとき（遷移の前に呼ぶ） */
  readonly onStart?: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const router = useRouter();
  const { sanmaRule } = useTableMode();
  const challenge = useTranslations("challenge");
  const practice = useTranslations("practice");
  const training = useTranslations("training");
  const labels = buildPracticeStartCtaLabels(
    { challenge, practice, training },
    practiceMenuBySlug(slug),
  );

  return (
    <View style={styles.frame}>
      <Text style={styles.hint}>{labels.challengeHint}</Text>
      <FooterButtonPair
        secondary={{
          label: labels.training,
          icon: (
            <InfinityIcon
              size={16}
              color={buttonForeground("secondary", false, colors)}
            />
          ),
          onPress: () => {
            onStart?.();
            router.push(practiceTrainingHref(slug, variant, sanmaRule));
          },
          testID: "start-training",
        }}
        primary={{
          label: labels.challenge,
          icon: (
            <PlayIcon
              size={16}
              color={buttonForeground("primary", false, colors)}
            />
          ),
          onPress: () => {
            onStart?.();
            router.push(practicePlayHref(slug, variant, sanmaRule));
          },
          testID: "start-challenge",
        }}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: {
      gap: 8,
    },
    hint: {
      fontSize: 12,
      color: colors.surface500,
      textAlign: "center",
    },
  }),
);
