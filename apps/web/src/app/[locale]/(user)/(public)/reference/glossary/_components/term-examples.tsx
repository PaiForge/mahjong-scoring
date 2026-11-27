import { getTranslations } from "next-intl/server";

import { ExampleCard } from "@/app/[locale]/(user)/_components/example-card";
import { MentsuSet } from "@/app/[locale]/(user)/_components/mentsu-set";
import { TileSet } from "@/app/[locale]/(user)/_components/tile-set";
import { isMentsuExample } from "@mahjong-scoring/features/glossary/types";
import type { GlossaryTermExample } from "@mahjong-scoring/features/glossary/types";
import { glossaryExampleTileSize } from "@mahjong-scoring/features/glossary/views";

interface TermExamplesProps {
  readonly examples: readonly GlossaryTermExample[];
}

/**
 * 用語の例示牌
 * 用語の例示
 *
 * 「順子」「両面」「暗槓」のように、定義の文だけでは形が浮かばない語に
 * 実物を並べて見せる。注記は牌が何であるかを補うもので、定義の言い換えは
 * 置かない（同じことを 2 回読ませない）。
 */
export async function TermExamples({ examples }: TermExamplesProps) {
  const t = await getTranslations("glossary");

  return (
    <div className="space-y-3">
      {examples.map((example, index) => (
        <ExampleCard key={index} spacing="space-y-2">
          <div className="overflow-x-auto">
            {isMentsuExample(example) ? (
              <MentsuSet mentsu={example.mentsu} />
            ) : (
              <TileSet
                tiles={example.tiles}
                size={glossaryExampleTileSize(example.tiles.length)}
              />
            )}
          </div>
          {example.captionKey !== undefined && (
            <p className="text-xs text-surface-500">
              {t(`captions.${example.captionKey}`)}
            </p>
          )}
        </ExampleCard>
      ))}
    </div>
  );
}
