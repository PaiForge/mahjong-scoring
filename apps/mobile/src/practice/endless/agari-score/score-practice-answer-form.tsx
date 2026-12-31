import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { ScorePracticeAnswerFormProps } from "@mahjong-scoring/features/practice/score/score-practice-answer-form-props";
import { useScorePracticeAnswerForm } from "@mahjong-scoring/features/practice/score/use-score-practice-answer-form";
import { resolveKoTsumoInput } from "@mahjong-scoring/features/settings/ko-tsumo-input";

import { Button } from "../../../components/button";
import { useFooterAction } from "../../../components/footer-action";
import {
  useRuleSettingsStore,
  useAllowDoubleYakuman,
} from "../../../hooks/use-rule-settings-store";
import {
  useKoTsumoInput,
  useScoreInput,
} from "../../../hooks/use-display-settings-store";
import { themed } from "../../../lib/use-theme";
import { HanFuFields } from "./han-fu-fields";
import { ScoreField } from "./score-field";
import { YakuLabelRow, YakuSelect } from "./yaku-select";

/**
 * 点数計算の無限訓練の回答フォーム（web の `ScorePracticeAnswerForm`）
 * 回答フォーム
 *
 * props の意味と振る舞い（判定モード・符の欄を残す理由・役なし・読み込んで
 * おく回答）は features の {@link ScorePracticeAnswerFormProps}。
 *
 * `submitInFooter` を渡すと、送信ボタンを欄の直下ではなく画面の下端の帯に出す
 * （`useFooterAction`。帯の規則は `FooterAction` の TSDoc）。`footerNote` は
 * そのときボタンの上に添える一言。
 */
export function ScorePracticeAnswerForm({
  onSubmit,
  disabled = false,
  isTsumo,
  isOya,
  requireYaku = false,
  requireHanFu = true,
  exactHan = false,
  requireFuForMangan = false,
  submitLabel,
  autoSubmit = false,
  reserveYakuRow = false,
  noYaku,
  prefill,
  rules,
  submitInFooter = false,
  footerNote,
}: ScorePracticeAnswerFormProps & {
  /** 送信ボタンを画面の下端の帯に出す（欄の直下に描かない） */
  readonly submitInFooter?: boolean;
  /** 帯の送信ボタンの上に添える一言（`FooterAction` の `note`） */
  readonly footerNote?: string;
}) {
  const styles = useStyles();
  const t = useTranslations("agariScore");
  // 切り上げ満貫とダブル役満は端末のルール設定から読む。三麻の問題は問題の
  // ルールが決めるので、置く側が `rules` で渡した値を優先する
  const deviceKiriageMangan = useRuleSettingsStore((s) => s.kiriageMangan);
  const deviceAllowDoubleYakuman = useAllowDoubleYakuman();
  const kiriageMangan = rules?.kiriageMangan ?? deviceKiriageMangan;
  // ダブル役満を採用したルールでは、翻数・点数の選択肢にダブル役満を足す
  const allowDoubleYakuman =
    rules?.allowDoubleYakuman ?? deviceAllowDoubleYakuman;
  const storedKoTsumoInput = useKoTsumoInput();
  const scoreInput = useScoreInput();
  const koTsumoInput = resolveKoTsumoInput(scoreInput, storedKoTsumoInput);
  // 点数だけを問う設定のときだけ選んだ時点で送る（他の欄があると、点数が
  // 最後の欄とは限らない）
  const submitsOnSelect = autoSubmit && !requireYaku && !requireHanFu;
  const form = useScorePracticeAnswerForm({
    onSubmit,
    isTsumo,
    isOya,
    requireYaku,
    requireHanFu,
    requireFuForMangan,
    kiriageMangan,
    allowDoubleYakuman,
    koTsumoInput,
    autoSubmit: submitsOnSelect,
    prefill,
  });

  const label = submitLabel ?? t("form.buttons.answer");
  const submitDisabled = disabled || !form.isComplete;
  // 選択即送信なら出さない（選んだ時点で送られる）
  useFooterAction(
    submitInFooter && form.showsSubmitButton
      ? {
          label,
          onPress: form.submit,
          disabled: submitDisabled,
          note: footerNote,
          testID: "score-answer-submit",
        }
      : undefined,
  );

  // 「役なし」はロンにしか無い回答なので、渡されたときだけ「役」の行の右端に置く
  const noYakuButton = noYaku && (
    <Pressable
      onPress={noYaku.onSelect}
      disabled={disabled}
      accessibilityRole="button"
      hitSlop={8}
    >
      {({ pressed }) => (
        <Text style={[styles.noYaku, pressed && styles.noYakuPressed]}>
          {noYaku.label}
        </Text>
      )}
    </Pressable>
  );

  return (
    <View style={styles.form}>
      {requireYaku ? (
        <YakuSelect
          value={form.yakus}
          onChange={form.setYakus}
          disabled={disabled}
          labelAction={noYakuButton}
          sanmaRule={rules?.sanmaRule}
        />
      ) : reserveYakuRow ? (
        <YakuLabelRow action={noYakuButton} />
      ) : undefined}

      {/* 翻数と符を問わない設定では欄ごと出さない（実戦では点数だけを申告する） */}
      {requireHanFu && (
        <HanFuFields
          form={form}
          exactHan={exactHan}
          allowDoubleYakuman={allowDoubleYakuman}
          disabled={disabled}
        />
      )}

      <ScoreField
        form={form}
        disabled={disabled}
        scoreInput={scoreInput}
        isOya={isOya}
        isTsumo={isTsumo}
        autoSubmit={submitsOnSelect}
      />

      {/* 選択即送信なら出さない（選んだ時点で送られる） */}
      {form.showsSubmitButton && !submitInFooter && (
        <Button
          onPress={form.submit}
          size="lg"
          fullWidth
          disabled={submitDisabled}
        >
          {label}
        </Button>
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    form: {
      gap: 20,
    },
    noYaku: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.action,
    },
    noYakuPressed: {
      color: colors.actionActive,
      opacity: 0.7,
    },
  }),
);
