// @vitest-environment node
import type { ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { messages } from "@mahjong-scoring/messages/ja";
import { stripTermMarkup } from "@mahjong-scoring/features/glossary/term-markup";

import { PinfuKuzureGuideMembersPart } from "./pinfu-kuzure-guide-members-part";

vi.mock("next-intl/server", async () => {
  const { createTranslator } =
    await vi.importActual<typeof import("next-intl")>("next-intl");
  const { messages: ja } = await import("@mahjong-scoring/messages/ja");
  return {
    getTranslations: (namespace: string) =>
      Promise.resolve(
        createTranslator({
          locale: "ja",
          messages: ja as never,
          namespace: namespace as never,
        }),
      ),
  };
});
vi.mock("@/app/[locale]/(user)/_components/glossary/term-text", async () => {
  const markup = await import("@mahjong-scoring/features/glossary/term-markup");
  return {
    TermText: ({ children }: { readonly children: string }) =>
      markup.stripTermMarkup(children),
  };
});

const page = messages.tehaiPatternGuides.pages["pinfu-kuzure"];

/** 会員だけに見せる文 */
const MEMBERS_TEXTS = [
  page.tableBody1,
  page.tableNote,
  page.tableBody2,
  page.useBody1,
  page.useBody2,
  page.jantou.yakuhai,
  page.machi.other,
  "24符 → 30符",
].map(stripTermMarkup);

async function renderHtml(node: ReactNode): Promise<string> {
  const stream = await renderToReadableStream(node);
  await stream.allReady;
  return await new Response(stream).text();
}

describe("PinfuKuzureGuideMembersPart", () => {
  it("会員には本文を描く", async () => {
    const html = await renderHtml(<PinfuKuzureGuideMembersPart />);
    for (const text of MEMBERS_TEXTS) expect(html).toContain(text);
  });

  it("veiled では見出しだけを残し、本文を HTML に載せない", async () => {
    const html = await renderHtml(<PinfuKuzureGuideMembersPart veiled />);
    expect(html).toContain(page.tableTitle);
    expect(html).toContain(page.useTitle);
    for (const text of MEMBERS_TEXTS) expect(html).not.toContain(text);
    // 段落 5 つと、表の全部のセル
    const cells = html.match(/<td/g)?.length ?? 0;
    expect(html.match(/data-filler=/g)?.length).toBe(5 + cells);
  });
});
