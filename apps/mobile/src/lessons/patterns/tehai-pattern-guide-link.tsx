import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import type { TehaiPatternKey } from "@mahjong-scoring/core";
import { tehaiPatternGuideHref } from "@mahjong-scoring/features/tehai-patterns/guides";

import { InfoModal } from "../../components/info-modal";
import { TextLink } from "../../components/text-link";
import { useOpenFromModal } from "../../hooks/use-open-from-modal";
import { useAppLocale } from "../../lib/use-app-locale";
import { tehaiPatternGuideContent } from "./pattern-guide-registry";

/**
 * 答え合わせの注意書きから、その形の解説の要点をその場のシートで開くリンク
 * （web の `TehaiPatternGuideLink` と `TehaiPatternGuideModalProvider`）
 * 手牌パターン解説リンク
 *
 * 解説を持つ形にだけ出す。解説を持たない形・辞書の無い言語（英語の端末）では
 * 何も描かない。
 *
 * 押しても解説の画面（`/lessons/patterns/<key>`）へ直接は送らず、要点（定義と
 * 符の表）を下からのシートで見せる。用語リンクが語の意味のシートを挟むのと
 * 同じ扱いで、要点をその場で確かめて答え合わせへ戻る人と、盤面を離れて全文を
 * 読む人（シートの下の「解説ページを見る」）の両方を通す。
 *
 * 注意書きを置くのは全画面のモーダル（解答中・結果の `(session)`）の中で、
 * iOS ではモーダルの後に積んだ通常の画面はモーダルの下に入って見えない。全文の
 * 画面へは `useOpenFromModal` でモーダルを閉じてから積むので、トレーニングの
 * 盤面と答え合わせは残らない（トレーニングは記録を持たず、戻っても同じ問題は
 * 無い）。それを自分で選ぶ出口にするために、要点のシートを先に挟む。
 *
 * 要点の用語はリンクにしない（要点のシートの上に用語のシートを重ねない）。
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
  const openFromModal = useOpenFromModal();
  const [isOpen, setIsOpen] = useState(false);
  const guide = tehaiPatternGuideContent(patternKey, locale);
  if (guide === undefined) return undefined;
  const { key } = guide;

  return (
    <View style={styles.link}>
      <TextLink
        onPress={() => setIsOpen(true)}
        // 例: tehai-pattern-guide-link-pinfu-kuzure
        testID={`tehai-pattern-guide-link-${key}`}
      >
        {t("readGuide")}
      </TextLink>
      <InfoModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        // 例: tehaiPatterns.patterns.pinfu-kuzure.name
        title={t(`patterns.${key}.name`, { yaku: "both" })}
        closeLabel={tCommon("close")}
        footnote={
          <View style={styles.link}>
            <TextLink
              onPress={() => {
                // シートを閉じてから移る（開いたまま下の画面を入れ替えない）
                setIsOpen(false);
                openFromModal(tehaiPatternGuideHref(key));
              }}
              testID="tehai-pattern-guide-view-page"
            >
              {t("viewGuidePage")}
            </TextLink>
          </View>
        }
      >
        <View testID="tehai-pattern-guide-digest">{guide.renderDigest()}</View>
      </InfoModal>
    </View>
  );
}

const styles = StyleSheet.create({
  // 文字の操作は自分の幅だけを押せる面にする（行いっぱいに広げない）
  link: {
    alignItems: "flex-start",
  },
});
