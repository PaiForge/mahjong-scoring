import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { ScorePracticeModeFlags } from "@mahjong-scoring/features/practice/score/generator-options";

import { BottomSheet } from "../../components/bottom-sheet";
import { Button } from "../../components/button";
import { HeaderIconButton } from "../../components/header-action";
import type { ScoreSettingsStoreHook } from "../../hooks/use-score-settings-store";
import { themed } from "../../lib/use-theme";
import { AnswerItemsRows } from "./agari-score/setup-cards";

/**
 * 保存した設定から答え方の 4 値を購読して読む（和了形・聴牌形の盤面）
 * 保存した答え方
 *
 * 盤面は出題条件を開いたときの設定で固定するが、答え方だけはこれで購読し、
 * 解答中の切り替え（{@link AnswerSettings}）に追随する。返す値は毎回新しい
 * オブジェクトなので、`useQuestionAnswerMode` に通してから使う（中身が同じなら
 * 保持中の参照を返す）。
 */
export function useSavedAnswerMode(
  useSettingsStore: ScoreSettingsStoreHook,
): ScorePracticeModeFlags {
  const requireYaku = useSettingsStore((s) => s.requireYaku);
  const requireHanFu = useSettingsStore((s) => s.requireHanFu);
  const exactHan = useSettingsStore((s) => s.exactHan);
  const requireFuForMangan = useSettingsStore((s) => s.requireFuForMangan);
  return { requireYaku, requireHanFu, exactHan, requireFuForMangan };
}

/**
 * 解答中に「回答する項目」を切り替えるヘッダーのボタンとシート（和了形・聴牌形の play）
 * 回答する項目の切り替え
 *
 * 書く先は保存した設定ストア（和了形・聴牌形それぞれ）で、シートの中身は設定画面の
 * 「回答する項目」カードと同じトグル行（{@link AnswerItemsRows}。役 / 翻数と符 /
 * 翻数と符がオンのときだけその細目 2 つ）。入口が 2 つでも値が食い違わず、次の
 * 問題・次回にも残る（点数の入力方式の切り替えボタンと同じ扱い）。画面限りの状態に
 * しないのは、設定画面とずれて次の問題・次回に残らないため。細目を隠して 2 つに
 * 絞らないのは、翻数と符をオンにした瞬間に保存済みの細目が黙って効くため —
 * カードと同じ形なら説明が要らない。
 *
 * 置き場所はヘッダー右（「?」と並ぶ）で、答え合わせ中も出したままにする。切り替えたい
 * のは問題を見た直後で、回答欄より上にあって送らずに届く場所が要る。次の置き場所は
 * 採らなかった:
 *
 * - 本文末尾の「わからない / 終了する」の並び — 回答欄の下まで送らないと届かない
 * - 下端の帯 — 帯は次の段階へ進めるボタン 1 つだけに使う（`footer-action.tsx`）
 * - 関連問題のカード — ふだんの練習に効かない
 * - 関連問題のときだけ開始前に聞く — 1 ステップ挟む
 *
 * 切り替えが効く時点は盤面が決める（`useQuestionAnswerMode`）:
 *
 * - 答え合わせの前（`isLocked` が偽）: その問題から効き、入力はやり直しになる
 *   （和了形は回答欄を作り直し、聴牌形のマスの段階は `onChange` で当てはめたマスを
 *   全部消す）。入力を残すと、選んだ瞬間に送る設定（点数だけを問う）へ切り替えたとき、
 *   選び済みの点数が送られず「回答する」も無い状態になる。聴牌形は旧い答え方で
 *   当てはめたマスを新しい答え方で判定すると不当に不正解になる
 * - 答え合わせ中（`isLocked` が真。和了形の `isAnswered`・聴牌形の `phase === "result"`）:
 *   次の問題から効く。表示中の答え合わせは判定したときの答え方のまま — 新しい
 *   答え方で描くと、問われていなかった欄が不正解に見える。シートの注記もこの
 *   2 つで言い分ける
 *
 * 切り替えは答え方だけの変更で出題ではないので、問題の作り直し・成績の巻き戻し・
 * 無料枠の消費・回答時間の計測の停止はどれも起こさない（出題の関数を呼ばない）。
 *
 * `Screen` の `titleAction` に渡す（`OperationHelp` と同じ形: ボタンはヘッダーへ
 * 登録し、シートは本文の木に残る）。「?」より先に置く — `Screen` はヘッダー右を
 * 登録順に並べ、「?」は問題ごとに外れて付け直されるので、後に置くと 2 問目から
 * 並びが入れ替わる。シートの中では「5翻以上も翻数で回答する」の「?」を出さない
 * （シートの上に説明のシートを重ねない）。シートを開いたままトグルを切り替えると
 * 背後で回答欄が作り直されるので、この部品の側で `Modal` の祖先の平坦化を左右する
 * props（`pointerEvents`・`transform`・`opacity`）を切り替えない。
 *
 * @param useSettingsStore 書く先の設定ストア（和了形・聴牌形それぞれ）
 * @param isLocked 答え合わせ中か（注記の言い分けに使う）
 * @param onChange トグルを切り替えた後に呼ぶ（聴牌形がマスの入力を消すのに使う）
 */
export function AnswerSettings({
  useSettingsStore,
  isLocked,
  onChange,
}: {
  readonly useSettingsStore: ScoreSettingsStoreHook;
  readonly isLocked: boolean;
  readonly onChange?: () => void;
}) {
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const styles = useStyles();
  const [isOpen, setIsOpen] = useState(false);
  const settings = useSettingsStore();
  const notify =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      onChange?.();
    };

  return (
    <>
      <HeaderIconButton
        icon="tune"
        onPress={() => setIsOpen(true)}
        label={t("answerSettings.label")}
        testID="header-answer-settings"
      />
      <BottomSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t("setup.answerItems")}
      >
        <View style={styles.body}>
          <AnswerItemsRows
            settings={{
              requireYaku: settings.requireYaku,
              setRequireYaku: notify(settings.setRequireYaku),
              requireHanFu: settings.requireHanFu,
              setRequireHanFu: notify(settings.setRequireHanFu),
              exactHan: settings.exactHan,
              setExactHan: notify(settings.setExactHan),
              requireFuForMangan: settings.requireFuForMangan,
              setRequireFuForMangan: notify(settings.setRequireFuForMangan),
            }}
            testIDPrefix="answer-settings"
          />
          <Text style={styles.note}>
            {t(
              isLocked
                ? "answerSettings.noteAnswered"
                : "answerSettings.noteAnswering",
            )}
          </Text>
          <Button variant="neutral" fullWidth onPress={() => setIsOpen(false)}>
            {tCommon("close")}
          </Button>
        </View>
      </BottomSheet>
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    body: {
      gap: 16,
    },
    note: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.surface700,
    },
  }),
);
