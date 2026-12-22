import { Text, View } from "react-native";
import type { ScoreQuestion } from "@mahjong-scoring/core";
import { useYakuContrastNote } from "@mahjong-scoring/features/practice/use-yaku-contrast-note";
import type { PracticeTopic } from "@mahjong-scoring/features/practice/yaku-practice";
import { radius } from "../../../lib/theme";
import { useColors } from "../../../lib/use-theme";

/**
 * 役別の練習の答え合わせに添える「この手は◯◯が付く／付かない」の説明（web の `YakuContrastNote`）
 * 役の対照の説明
 *
 * 成立する手と成立しない手を見比べる役の練習でだけ出る。文言の組み立ては features の
 * `useYakuContrastNote`（web と共有）。
 *
 * @param question 答え合わせ中の出題（未回答のうちは描かない。役の有無が答えになる）
 */
export function YakuContrastNote({
  topic,
  question,
}: {
  readonly topic: PracticeTopic;
  readonly question: Readonly<ScoreQuestion>;
}) {
  const colors = useColors();
  const note = useYakuContrastNote(topic, question);
  if (!note) return null;
  return (
    <View
      testID="yaku-contrast-note"
      style={{
        gap: 4,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.panel,
        borderRadius: radius.panel,
      }}
    >
      <Text
        style={{ fontSize: 16, fontWeight: "700", color: colors.surface900 }}
      >
        {note.headline}
      </Text>
      {note.otherWaits !== undefined && (
        <Text style={{ fontSize: 14, color: colors.surface900 }}>
          {note.otherWaits}
        </Text>
      )}
      <Text style={{ fontSize: 14, color: colors.surface600 }}>
        {note.condition}
      </Text>
    </View>
  );
}
