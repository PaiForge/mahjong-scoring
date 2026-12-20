import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import type { TehaiPatternKey } from "@mahjong-scoring/core";

import { BottomSheet } from "../../components/bottom-sheet";
import { TextLink } from "../../components/text-link";
import { useAppLocale } from "../../lib/use-app-locale";
import { TermSheetProvider } from "../../reference/term-sheet";
import { tehaiPatternGuideContent } from "./pattern-guide-registry";

/**
 * 答え合わせの注意書きから、その形の解説をその場のシートで開くリンク
 * （web の `TehaiPatternGuideLink`）
 * 手牌パターン解説リンク
 *
 * 解説を持つ形にだけ出す。解説を持たない形・辞書の無い言語（英語の端末）では
 * 何も描かない。
 *
 * web は解説ページへ移るが、こちらは解説の画面（`/lessons/patterns/<key>`）へ
 * 移らず、同じ本文を下からのシート（`BottomSheet` の `tall`）で読ませる。
 * 注意書きを置くのは全画面のモーダル（解答中・結果の `(session)`）の中で、
 * iOS ではモーダルの後に積んだ通常の画面はモーダルの下に入って見えない。
 * 見せるにはモーダルを閉じる（`useOpenFromModal`）ことになり、トレーニングの
 * 盤面と答え合わせを捨てる。用語（`TermSheetProvider`）・早見表（`ReferenceModal`）と
 * 同じく、盤面の上に重ねて読んで閉じれば元の答え合わせに戻る形にする。
 *
 * シートに載せるのは本文だけで、解説の画面の「あわせて読む」と公開日は
 * 載せない（レッスンへ進むと盤面を離れる。用語のシートが用語の画面への導線を
 * 持たないのと同じ理由）。本文の用語は、シートの中に置いた `TermSheetProvider` が
 * シートの上にもう 1 枚のシートで説明する。プロバイダをシートの外に置くと、
 * 用語のシートが解説のシートの兄弟になり、iOS では出ているシートの下から
 * 出そうとして表示に失敗する。
 *
 * 本文は一度開くまで描かない（注意書きを開くたびに牌姿と表を組まない）。
 * 閉じた後も残すのは、閉じる動きの間に中身が消えて空のシートが下がるのを避けるため。
 *
 * @param patternKey 注意書きの手牌パターンのキー
 */
export function TehaiPatternGuideLink({
  patternKey,
}: {
  readonly patternKey: TehaiPatternKey;
}) {
  const locale = useAppLocale();
  const t = useTranslations("tehaiPatterns");
  const tCommon = useTranslations("common");
  const [isOpen, setIsOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const guide = tehaiPatternGuideContent(patternKey, locale);
  if (guide === undefined) return undefined;

  return (
    <View style={styles.link}>
      <TextLink
        onPress={() => {
          setOpened(true);
          setIsOpen(true);
        }}
        // 例: tehai-pattern-guide-link-pinfu-kuzure
        testID={`tehai-pattern-guide-link-${guide.key}`}
      >
        {t("readGuide")}
      </TextLink>
      <BottomSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        // 例: tehaiPatterns.patterns.pinfu-kuzure.name
        title={t(`patterns.${guide.key}.name`, { yaku: "both" })}
        closeLabel={tCommon("close")}
        size="tall"
      >
        {opened && (
          <TermSheetProvider>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.body}
              testID="tehai-pattern-guide-sheet"
            >
              {guide.render()}
            </ScrollView>
          </TermSheetProvider>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  // 文字の操作は自分の幅だけを押せる面にする（行いっぱいに広げない）
  link: {
    alignItems: "flex-start",
  },
  scroll: {
    flex: 1,
  },
  body: {
    paddingTop: 8,
    paddingBottom: 24,
  },
});
