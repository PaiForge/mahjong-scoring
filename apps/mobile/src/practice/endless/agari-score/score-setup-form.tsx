import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";

import { Button, buttonForeground } from "../../../components/button";
import { PlayIcon } from "../../../components/icons/icons";
import { InfoModal } from "../../../components/info-modal";
import {
  SettingLockedRow,
  SettingRows,
  SettingToggleRow,
} from "../../../components/setting-toggle-row";
import type { ScoreSettingsStoreHook } from "../../../hooks/use-score-settings-store";
import { useTableMode } from "../../../hooks/use-table-mode";
import { useTrainingSettingsStore } from "../../../hooks/use-training-settings-store";
import { hasPracticeTools } from "@mahjong-scoring/features/billing/plans";
import { toggleInArray } from "@mahjong-scoring/features/practice/toggle-in-array";
import { MYPAGE_PLAN_PATH } from "@mahjong-scoring/features/routes";
import { useColors } from "../../../lib/use-theme";
import { useAuth } from "../../../auth/use-auth";
import { IAP_AVAILABLE } from "../../../billing/iap-availability";
import { usePlan } from "../../../billing/use-plan";
import { SettingCard } from "./setting-card";
import { AnswerItemsCard, TargetYakuCard } from "./setup-cards";
import { SmallCheckbox } from "./small-checkbox";
import { SanmaRuleCard } from "./sanma-rule-card";

interface ScoreSetupFormProps {
  /** 設定の保存先（和了形の点数計算と聴牌形の点数計算で保存名が違う） */
  readonly settingsStore: ScoreSettingsStoreHook;
  /** 出題する役の絞り込みカードを出すか（既定 true） */
  readonly showYakuFilter?: boolean;
  /**
   * 三麻で出題できる練習か（既定 true）。三麻のモードのときに三麻のルールの
   * カードを出す。聴牌形の点数計算は三麻に対応していないので false を渡す
   */
  readonly supportsSanma?: boolean;
  /** 設定の下に添える注記（出題範囲の但し書きなど） */
  readonly children?: ReactNode;
}

/**
 * 点数計算練習の設定画面（web の `ScoreSetupForm`）
 * 練習設定画面
 *
 * 和了形の点数計算と聴牌形の点数計算で共有する。設定項目（役の回答・5翻以上の
 * 翻数回答・符の入力・自動で次へ・親子・点数帯）は同じで、保存先と遷移先だけが
 * 練習ごとに違う。「開始する」は本文に置かず、画面の下端に固定する帯
 * （`Screen` の `footer`）に {@link ScoreSetupStartButton} で出す。
 *
 * 「回答時間を計測する」（Pro の拡張機能）は iOS だけに出す（Android は Pro を
 * 扱わない）。中身は {@link MeasureTimeRow}。web は設定をクエリに書いて play へ
 * 渡すが、モバイルの play は開いたときの設定をストアから直接読む（共有される
 * URL が無いため）。
 */
export function ScoreSetupForm({
  settingsStore: useSettingsStore,
  showYakuFilter = true,
  supportsSanma = true,
  children,
}: ScoreSetupFormProps) {
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const tSettings = useTranslations("settings");
  // 「正解したら自動で次へ」はトレーニングと共通の設定（web と同じ）。練習ごとの
  // 保存先（settingsStore）には持たず、設定画面と同じ値を読み書きする
  const autoAdvanceOnCorrect = useTrainingSettingsStore(
    (s) => s.autoAdvanceOnCorrect,
  );
  const setAutoAdvanceOnCorrect = useTrainingSettingsStore(
    (s) => s.setAutoAdvanceOnCorrect,
  );
  const [showExactHanInfo, setShowExactHanInfo] = useState(false);
  const { sanmaRule } = useTableMode();
  const settings = useSettingsStore();
  const {
    targetScoreRanges,
    setTargetScoreRanges,
    includeParent,
    setIncludeParent,
    includeChild,
    setIncludeChild,
    targetYaku,
    setTargetYaku,
    measureTime,
    setMeasureTime,
  } = settings;

  return (
    <View style={styles.form}>
      {/* 三麻のルールは採点そのものを変えるので先頭に置く */}
      {supportsSanma && sanmaRule !== undefined && (
        <SanmaRuleCard sanmaRule={sanmaRule} />
      )}

      <AnswerItemsCard
        settings={settings}
        onShowExactHanInfo={() => setShowExactHanInfo(true)}
      />

      <SettingCard title={t("setup.practiceAids")} flush>
        <SettingRows>
          <SettingToggleRow
            title={tSettings("autoAdvanceOnCorrectTitle")}
            checked={autoAdvanceOnCorrect}
            onChange={setAutoAdvanceOnCorrect}
          />
          {IAP_AVAILABLE && (
            <MeasureTimeRow checked={measureTime} onChange={setMeasureTime} />
          )}
        </SettingRows>
      </SettingCard>

      <SettingCard title={t("setup.questionMode")}>
        <SmallCheckbox
          checked={includeParent}
          onChange={setIncludeParent}
          label={t("setup.oya")}
        />
        <SmallCheckbox
          checked={includeChild}
          onChange={setIncludeChild}
          label={t("setup.ko")}
        />
      </SettingCard>

      <SettingCard title={t("setup.targetScore")}>
        <SmallCheckbox
          checked={targetScoreRanges.includes("nonMangan")}
          onChange={() =>
            setTargetScoreRanges(toggleInArray(targetScoreRanges, "nonMangan"))
          }
          label={t("setup.nonMangan")}
        />
        <SmallCheckbox
          checked={targetScoreRanges.includes("manganPlus")}
          onChange={() =>
            setTargetScoreRanges(toggleInArray(targetScoreRanges, "manganPlus"))
          }
          label={t("setup.manganPlus")}
        />
      </SettingCard>

      {showYakuFilter && (
        <TargetYakuCard targetYaku={targetYaku} onChange={setTargetYaku} />
      )}

      {children}

      <InfoModal
        isOpen={showExactHanInfo}
        onClose={() => setShowExactHanInfo(false)}
        title={t("setup.exactHan")}
        closeLabel={tCommon("close")}
      >
        {t("setup.exactHanInfo")}
      </InfoModal>
    </View>
  );
}

interface ScoreSetupStartButtonProps {
  /** 設定の保存先（開始できるかを読む。{@link ScoreSetupForm} と同じものを渡す） */
  readonly settingsStore: ScoreSettingsStoreHook;
  /** 「開始する」で開く play 画面のパス */
  readonly playPath: string;
  /** 「開始する」で開く直前に呼ぶ処理（前回の問題をストアから消す） */
  readonly onStart: () => void;
}

/**
 * 点数計算練習の「開始する」
 * 練習開始ボタン
 *
 * 設定画面の下端に固定する帯（`Screen` の `footer`）の中身。設定の項目は画面に
 * 収まらず、本文の末尾に置くと選び終えてから下まで送らないと始められない。帯に
 * 置けば、どこまでスクロールしていても押せる（練習の説明画面の
 * `PracticeStartCta` と同じ形）。出題の条件が空（点数帯が無い・親も子も外した）
 * のときは押せない。
 */
export function ScoreSetupStartButton({
  settingsStore: useSettingsStore,
  playPath,
  onStart,
}: ScoreSetupStartButtonProps) {
  const t = useTranslations("agariScore");
  const colors = useColors();
  const router = useRouter();
  const isDisabled = useSettingsStore(
    (s) =>
      s.targetScoreRanges.length === 0 || (!s.includeParent && !s.includeChild),
  );

  return (
    <Button
      onPress={() => {
        onStart();
        router.push(playPath);
      }}
      disabled={isDisabled}
      size="lg"
      fullWidth
      icon={
        <PlayIcon
          size={16}
          color={buttonForeground("primary", isDisabled, colors)}
        />
      }
      testID="score-setup-start"
    >
      {t("setup.start")}
    </Button>
  );
}

interface MeasureTimeRowProps {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

/**
 * 「回答時間を計測する」の行（iOS だけ）
 * 回答時間設定行
 *
 * Pro（`practice_tools`）ならスイッチ、そうでなければ鍵の掛かった行。鍵の行は
 * ログイン中ならプラン画面へ、ゲストならログインへ送る（購入はログインして
 * からプラン画面で行う）。盤面は、このスイッチに加えてゲートが返した特典にも
 * `practice_tools` があるときだけ回答時間を出す（web と同じ二重の判定）ので、
 * Pro が切れた後にスイッチがオンのまま残っても計測は出ない。
 */
function MeasureTimeRow(props: MeasureTimeRowProps) {
  const { status, user } = useAuth();
  if (status === "signedIn" && user !== undefined)
    return <SignedInMeasureTimeRow userId={user.id} {...props} />;
  return <LockedMeasureTimeRow href="/sign-in" />;
}

/**
 * ログイン中の行
 *
 * プランの特典を読んでいる間は、保存済みの値のまま押せないスイッチを出す。
 * 読み込み中に鍵の行を出すと、Pro の人にも一瞬鍵が見え、そこで押すとプラン
 * 画面へ飛んでしまう。読み終えて Pro でなければ鍵の行に替わる。読めなかった
 * ときは鍵の行（特典の判定は fail-closed）。
 */
function SignedInMeasureTimeRow({
  userId,
  checked,
  onChange,
}: MeasureTimeRowProps & { readonly userId: string }) {
  const t = useTranslations("agariScore");
  const { state } = usePlan(userId);
  const loading = state.kind === "loading";
  const granted =
    state.kind === "loaded" && hasPracticeTools(state.value.benefits);
  if (!loading && !granted)
    return <LockedMeasureTimeRow href={MYPAGE_PLAN_PATH} />;
  return (
    <SettingToggleRow
      title={t("setup.measureTime")}
      checked={checked}
      onChange={onChange}
      disabled={loading}
      testID="setup-measure-time"
    />
  );
}

/** Pro でない人の鍵の行。押すと `href` へ */
function LockedMeasureTimeRow({ href }: { readonly href: string }) {
  const t = useTranslations("agariScore");
  const router = useRouter();
  return (
    <SettingLockedRow
      title={t("setup.measureTime")}
      badge={t("setup.measureTimePro.badge")}
      note={t("setup.measureTimePro.note")}
      onPress={() => router.push(href)}
      testID="setup-measure-time-locked"
    />
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
});
