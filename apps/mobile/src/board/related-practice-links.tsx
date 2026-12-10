import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  useRelatedPracticeLinks,
  type RelatedPracticeSource,
} from "@mahjong-scoring/features/practice/use-related-practice-links";
import { LocaleHai } from "../components/locale-hai";
import { colors } from "../lib/theme";

/** 練習を置き換えて進む。同じストアを読む過去の盤面をスタックに重ねない。 */
export function RelatedPracticeLinks({
  source,
}: {
  readonly source: RelatedPracticeSource;
}) {
  const model = useRelatedPracticeLinks(source);
  const router = useRouter();
  const tenpai = model.tenpai;
  if (model.agari.length === 0 && !model.tenpai) return undefined;
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{model.title}</Text>
      <Text style={styles.description}>{model.description}</Text>
      {model.agari.map((link) => (
        <Pressable
          key={link.href}
          accessibilityRole="link"
          accessibilityLabel={link.label}
          onPress={() => router.replace(link.href)}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <LocaleHai hai={link.hai} size="sm" />
          </View>
          <Text style={styles.label}>{link.label}</Text>
        </Pressable>
      ))}
      {tenpai && (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.replace(tenpai.href)}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        >
          <Text style={styles.label}>{tenpai.label}</Text>
        </Pressable>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { gap: 8, paddingTop: 8 },
  title: { fontSize: 15, fontWeight: "700", color: colors.surface900 },
  description: { fontSize: 15, lineHeight: 24, color: colors.surface700 },
  link: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 8,
    borderRadius: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.surface900,
    flexShrink: 1,
  },
  pressed: { backgroundColor: colors.surface100 },
});
