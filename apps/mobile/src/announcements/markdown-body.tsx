import { Fragment, useMemo, type ReactNode } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import type {
  ListItem,
  Nodes,
  PhrasingContent,
  RootContent,
  Table,
} from "mdast";
import { parseAnnouncementMarkdown } from "@mahjong-scoring/features/announcements/markdown";

import { DataTable } from "../components/data-table";
import { Divider } from "../components/divider";
import { SectionTitle } from "../components/section-title";
import { useGoToTab } from "../hooks/use-go-to-tab";
import { useOpenFromModal } from "../hooks/use-open-from-modal";
import { SITE_URL } from "../lib/app-site-url";
import { useAppLocale } from "../lib/use-app-locale";
import { useLinkStyles } from "../lib/link-styles";
import { isTabHref } from "../lib/tab-href";
import { radius } from "../lib/theme";
import { themed } from "../lib/use-theme";
import {
  resolveAnnouncementLink,
  type AnnouncementLinkTarget,
} from "./announcement-link";

/** 等幅の書体（iOS の標準。Android には無いので既定の monospace に落ちる） */
const MONOSPACE = "Menlo";

/**
 * 本文のリンクの扱い。開き先の判定（`resolveAnnouncementLink`）とアプリの言語を
 * 1 か所で束ね、描画の各所が同じ判定を使う
 */
interface Links {
  /** 開き先（リンクにしない `text` を含む） */
  readonly resolve: (href: string) => AnnouncementLinkTarget;
  /** リンクを開く（開き先で分ける） */
  readonly open: (href: string) => void;
}

/**
 * お知らせの本文（web の `MarkdownRenderer`）
 * お知らせ本文
 *
 * 本文の Markdown を features の `parseAnnouncementMarkdown`（web と同じ
 * micromark + GFM の解釈）で構文木にし、節点の種類ごとにネイティブの部品で
 * 描く。HTML は描かない。先頭の h1 は画面の見出しと重なるので落とす
 * （web の `skipFirstH1`）。
 *
 * web と違うもの: h2 は節の見出し（`SectionTitle`。飾りの無い太字）、本文の文字は 16pt
 * （`apps/mobile/CLAUDE.md` の方針）。本文のリンクは、アプリに同じ画面が
 * あればアプリの中で、無ければブラウザで開き、価格・特商法のページへは
 * リンクにしない（`resolveAnnouncementLink`）。ブラウザで開く web のページは
 * アプリの言語の URL（英語は `/en/...`）にする。
 *
 * 本文はお知らせのシートの中で描くので、アプリの中の画面へは `useOpenFromModal`
 * で開く（シートを閉じてから積む。iOS ではシートの後に積んだ通常の画面は
 * シートの下に入って見えない）。タブの入口へは `useGoToTab` で移る。
 */
export function MarkdownBody({ content }: { readonly content: string }) {
  const openFromModal = useOpenFromModal();
  const goToTab = useGoToTab();
  const locale = useAppLocale();
  const tree = useMemo(() => parseAnnouncementMarkdown(content), [content]);
  const resolve = (href: string) =>
    resolveAnnouncementLink(href, SITE_URL, locale);
  const links: Links = {
    resolve,
    open: (href) => {
      const target = resolve(href);
      if (target.kind === "app") {
        // タブの入口（`/dojo` 等）は積まずにタブを切り替える
        if (isTabHref(target.path)) goToTab(target.path);
        else openFromModal(target.path);
      } else if (target.kind === "browser") {
        void Linking.openURL(target.url);
      }
    },
  };
  return <Blocks nodes={tree.children} links={links} />;
}

/** ブロックの並び */
function Blocks({
  nodes,
  links,
  muted = false,
  tight = false,
}: {
  readonly nodes: readonly RootContent[];
  readonly links: Links;
  /** 引用の中（文字を一段淡くする） */
  readonly muted?: boolean;
  /**
   * 箇条書きの 1 項目の中（入れ子の箇条書きを項目の間と同じ間隔で続ける。
   * 段落の間隔のままだと入れ子の前だけが大きく空く）
   */
  readonly tight?: boolean;
}) {
  const styles = useStyles();
  const linkStyle = useLinkStyles();
  return (
    <View style={tight ? styles.list : styles.blocks}>
      {nodes.map((node, index) => (
        <Fragment key={index}>
          {renderBlock(node, links, muted, styles, linkStyle)}
        </Fragment>
      ))}
    </View>
  );
}

function renderBlock(
  node: RootContent,
  links: Links,
  muted: boolean,
  styles: Styles,
  linkStyle: LinkStyles,
): ReactNode {
  switch (node.type) {
    case "paragraph":
      return (
        <Text style={[styles.paragraph, muted && styles.muted]}>
          {renderInlines(node.children, links, styles, linkStyle)}
        </Text>
      );
    case "heading":
      if (node.depth === 2) {
        return <SectionTitle>{plainText(node)}</SectionTitle>;
      }
      return (
        <Text
          accessibilityRole="header"
          style={node.depth === 1 ? styles.heading1 : styles.heading3}
        >
          {renderInlines(node.children, links, styles, linkStyle)}
        </Text>
      );
    case "list":
      return (
        <View style={styles.list}>
          {node.children.map((item, index) => (
            <ListRow
              key={index}
              item={item}
              marker={
                node.ordered === true ? `${(node.start ?? 1) + index}.` : "•"
              }
              links={links}
              muted={muted}
            />
          ))}
        </View>
      );
    case "blockquote":
      return (
        <View style={styles.blockquote}>
          <Blocks nodes={node.children} links={links} muted />
        </View>
      );
    case "code":
      return (
        <View style={styles.codeBlock}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Text style={styles.codeBlockText}>{node.value}</Text>
          </ScrollView>
        </View>
      );
    case "thematicBreak":
      return <Divider />;
    case "table":
      return <MarkdownTable table={node} links={links} />;
    default:
      // 生の HTML・定義・脚注などは描かない（web の react-markdown も既定で描かない）
      return null;
  }
}

/** 箇条書きの 1 項目。印の右に項目の中身（段落・入れ子の箇条書き）を並べる */
function ListRow({
  item,
  marker,
  links,
  muted,
}: {
  readonly item: ListItem;
  readonly marker: string;
  readonly links: Links;
  readonly muted: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.listRow}>
      <Text style={[styles.paragraph, styles.marker, muted && styles.muted]}>
        {marker}
      </Text>
      <View style={styles.listBody}>
        <Blocks nodes={item.children} links={links} muted={muted} tight />
      </View>
    </View>
  );
}

/** GFM の表。先頭の行を見出しにして `DataTable` で描く */
function MarkdownTable({
  table,
  links,
}: {
  readonly table: Table;
  readonly links: Links;
}) {
  const styles = useStyles();
  const linkStyle = useLinkStyles();
  const [header, ...body] = table.children;
  if (header === undefined) return null;
  return (
    <DataTable
      columns={header.children.map((cell, index) => ({
        label: plainText(cell),
        align: table.align?.[index] ?? undefined,
      }))}
      rows={body.map((row) =>
        row.children.map((cell, index) => (
          <Text key={index} style={styles.cell}>
            {renderInlines(cell.children, links, styles, linkStyle)}
          </Text>
        )),
      )}
    />
  );
}

/** 段落の中の文字列（太字・リンク等を入れ子の Text にする） */
function renderInlines(
  nodes: readonly PhrasingContent[],
  links: Links,
  styles: Styles,
  linkStyle: LinkStyles,
): ReactNode {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return node.value;
      case "strong":
        return (
          <Text key={index} style={styles.strong}>
            {renderInlines(node.children, links, styles, linkStyle)}
          </Text>
        );
      case "emphasis":
        return (
          <Text key={index} style={styles.emphasis}>
            {renderInlines(node.children, links, styles, linkStyle)}
          </Text>
        );
      case "delete":
        return (
          <Text key={index} style={styles.delete}>
            {renderInlines(node.children, links, styles, linkStyle)}
          </Text>
        );
      case "inlineCode":
        return (
          <Text key={index} style={styles.inlineCode}>
            {node.value}
          </Text>
        );
      case "link":
        // 価格・特商法のページへのリンクは文字だけ出す（`resolveAnnouncementLink`）
        if (links.resolve(node.url).kind === "text") {
          return (
            <Text key={index}>
              {renderInlines(node.children, links, styles, linkStyle)}
            </Text>
          );
        }
        return (
          <Text
            key={index}
            accessibilityRole="link"
            onPress={() => links.open(node.url)}
            style={linkStyle.inline}
          >
            {renderInlines(node.children, links, styles, linkStyle)}
          </Text>
        );
      case "break":
        return "\n";
      default:
        // 画像・生の HTML・脚注の参照は描かない
        return null;
    }
  });
}

/** 節点の中の文字だけをつなげる（見出しの文字・表の列名） */
function plainText(node: Nodes): string {
  if ("value" in node && typeof node.value === "string") return node.value;
  if ("children" in node) {
    return node.children.map((child: Nodes) => plainText(child)).join("");
  }
  return "";
}

/**
 * 描画の補助関数（`renderBlock` / `renderInlines`）に渡すスタイル。hook は部品の
 * 中でしか呼べないので、呼ぶ部品が引いて渡す
 */
type Styles = ReturnType<typeof useStyles>;
type LinkStyles = ReturnType<typeof useLinkStyles>;

const useStyles = themed((colors) =>
  StyleSheet.create({
    blocks: {
      gap: 16,
    },
    paragraph: {
      fontSize: 16,
      lineHeight: 28,
      color: colors.surface700,
    },
    muted: {
      color: colors.surface600,
    },
    heading1: {
      marginTop: 8,
      fontSize: 18,
      fontWeight: "700",
      color: colors.surface900,
    },
    heading3: {
      marginTop: 4,
      fontSize: 16,
      fontWeight: "700",
      color: colors.surface900,
    },
    list: {
      gap: 6,
    },
    listRow: {
      flexDirection: "row",
      gap: 8,
    },
    marker: {
      minWidth: 16,
    },
    listBody: {
      flex: 1,
      minWidth: 0,
    },
    blockquote: {
      borderLeftWidth: 4,
      borderLeftColor: colors.panel,
      paddingLeft: 14,
    },
    codeBlock: {
      borderRadius: radius.lg,
      backgroundColor: colors.surface900,
      padding: 16,
    },
    codeBlockText: {
      fontFamily: MONOSPACE,
      fontSize: 14,
      lineHeight: 22,
      color: colors.surface50,
    },
    cell: {
      fontSize: 14,
      color: colors.surface700,
    },
    strong: {
      fontWeight: "700",
      color: colors.surface900,
    },
    emphasis: {
      fontStyle: "italic",
    },
    delete: {
      textDecorationLine: "line-through",
    },
    inlineCode: {
      fontFamily: MONOSPACE,
      fontSize: 14,
      backgroundColor: colors.surface100,
      color: colors.surface800,
    },
  }),
);
