import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { isGlossaryTermSlug } from "@mahjong-scoring/features/glossary/registry";
import { glossaryTermHref } from "@mahjong-scoring/features/glossary/routes";
import {
  glossaryExampleTileSize,
  glossaryTermPreview,
} from "@mahjong-scoring/features/glossary/views";

import { InfoModal } from "../components/info-modal";
import { themed } from "../lib/use-theme";
import { MentsuSet, TileSet } from "../lessons/components/tile-row";

/** slug の用語を開く。未知の slug なら何もしない */
type OpenTerm = (slug: string) => void;

const TermSheetContext = createContext<OpenTerm | undefined>(undefined);

/**
 * 用語の画面のシートを本文の用語リンクから開いたことを示す search param
 *
 * 用語の画面は、これがあるときだけ用語リンクを切る設定への導線を出す
 * （用語集の一覧から開いた読者には関係が無い）。
 */
export const TERM_LINK_PARAM = "via";
const TERM_LINK_VALUE = "term-link";

/** search param の値が用語リンクから開いた印か */
export function isOpenedFromTermLink(value: unknown): boolean {
  return value === TERM_LINK_VALUE;
}

/**
 * 最寄りの用語の開き口
 *
 * プロバイダの外では undefined（用語は押せない地の文になる）。
 */
export function useOpenTerm(): OpenTerm | undefined {
  return useContext(TermSheetContext);
}

/**
 * 本文の用語リンクを用語の画面のシートへつなぐ（ルートに置く）
 * 用語リンク
 *
 * 用語を押すと、用語の画面（`reference/glossary/[slug]`。半分の高さから出て、
 * 引き上げると全画面になるシート）を直接開く。半分の高さで読み・定義・
 * 例示が見え、続き（点数計算での扱い・よくある誤解・関連する用語）は
 * 引き上げて読む。閉じれば開いた場所（レッスンの本文）に戻る。
 *
 * 以前は要約だけのシート（web の `GlossaryTermModalProvider` と同じ中身）を
 * 先に出し、「用語ページを見る」で用語の画面へ進めていた。要約のシートが
 * 閉じてから同じ高さの用語のシートが上がり直すので、同じものを 2 度見せる
 * 形になっていた。高さを変えられるシートの半分の段を要約に使い、引き上げて
 * 全体を見せるのが iOS（HIG の Sheets の detent。マップの場所のシート）と
 * Material 3（全画面へ広がるボトムシート）の定石で、要約を別のシートに
 * 分ける理由が無い。
 *
 * 用語リンクを切る設定への導線は用語の画面の下端に置く（{@link TERM_LINK_PARAM}）。
 * リンクが邪魔だと感じるのはたいてい意図せずシートが開いた瞬間で、設定を
 * 自分から見に行く読者しか辿り着けない状態では、いちばん困っている人に
 * 届かないため（web と同じ）。
 *
 * 全画面のモーダル（解答中・結果の `(session)`）の中では用語の画面を出せない
 * （ルートのスタックのシートはモーダルの下に入る）。そこは {@link TermSheetProvider}
 * で包み、その場のシートで語の意味だけを見せる。
 */
export function TermLinkProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const router = useRouter();
  const openTerm = useMemo<OpenTerm>(
    () => (slug) => {
      if (!isGlossaryTermSlug(slug)) return;
      router.push(
        `${glossaryTermHref(slug)}?${TERM_LINK_PARAM}=${TERM_LINK_VALUE}`,
      );
    },
    [router],
  );
  return <TermSheetContext value={openTerm}>{children}</TermSheetContext>;
}

/**
 * 本文の用語リンクをその場のシートで説明する（全画面のモーダルの中で使う）
 * 用語シート
 *
 * 用語を押すと、読み・定義・例示を下からのシート（`InfoModal`）で見せる。
 * 解答中・結果の盤面の注意書き（`TehaiPatternNotes`）のように、ルートの
 * {@link TermLinkProvider} が開く用語の画面を出せない全画面のモーダルの中の
 * 本文を包む。用語の画面・設定へ進む導線は置かない — モーダルの中からの
 * 移動はモーダルの下に積まれるか、解答中の盤面を閉じることになる。語の
 * 意味はシートの中で読み切れる。
 */
export function TermSheetProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  const t = useTranslations("glossary");
  const [activeSlug, setActiveSlug] = useState<string | undefined>(undefined);
  const active =
    activeSlug === undefined
      ? undefined
      : glossaryTermPreview(activeSlug, (key) => t(key));

  const openTerm = useMemo<OpenTerm>(
    () => (slug) => {
      setActiveSlug(slug);
    },
    [],
  );

  return (
    <TermSheetContext value={openTerm}>
      {children}
      <InfoModal
        isOpen={active !== undefined}
        onClose={() => setActiveSlug(undefined)}
        title={active?.term ?? ""}
        closeLabel={t("closeLabel")}
      >
        {active !== undefined && (
          <View style={styles.body}>
            <Text style={styles.reading}>{active.reading}</Text>
            <Text style={styles.definition}>{active.definition}</Text>
            {active.example !== undefined && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {"mentsu" in active.example ? (
                  <MentsuSet mentsu={active.example.mentsu} />
                ) : (
                  <TileSet
                    tiles={active.example.tiles}
                    size={glossaryExampleTileSize(active.example.tiles.length)}
                  />
                )}
              </ScrollView>
            )}
            {active.example?.caption !== undefined && (
              <Text style={styles.caption}>{active.example.caption}</Text>
            )}
          </View>
        )}
      </InfoModal>
    </TermSheetContext>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    body: {
      gap: 12,
    },
    reading: {
      fontSize: 13,
      color: colors.surface400,
    },
    definition: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface700,
    },
    caption: {
      fontSize: 13,
      color: colors.surface500,
    },
  }),
);
