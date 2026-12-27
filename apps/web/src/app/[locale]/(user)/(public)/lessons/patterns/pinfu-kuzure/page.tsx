/**
 * 平和にならない順子手（手牌パターンの解説）
 *
 * @description
 * 門前で面子がすべて順子なのに平和が付かない手の解説。雀頭が役牌のときと
 * 待ちが両面でないときに限られ、符はツモ 30 符・ロン 40 符に必ず決まることを、
 * 牌姿の例と雀頭・待ちの全組み合わせの表で示す。答え合わせの注意書き
 * （「この形の注意点」）の 1〜2 文では言えない「なぜそうなるか」を受け持つ。
 * 順路のレッスンではないので、確認問題も完了も持たない。
 * 全組み合わせの表と使い方は会員だけに見せる（`TehaiPatternGuideMembersPart`）。
 * @flow
 * 答え合わせの注意書きの「解説を読む」、`/lessons` の目次の末尾の一覧、検索から来る。
 * 読み終えたら、あわせて読むレッスン（平和・平和以外の門前面子手の点数計算）へ進める。
 */
import { prepareRouteLocale } from "@/i18n/route-locale";

import { TehaiPatternGuideLayout } from "../_components/tehai-pattern-guide-layout";
import { createTehaiPatternGuideMetadata } from "../_lib/metadata";
import { PinfuKuzureGuide } from "./_components/pinfu-kuzure-guide";
import { PinfuKuzureGuideMembersPart } from "./_components/pinfu-kuzure-guide-members-part";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/lessons/patterns/pinfu-kuzure">) {
  const locale = await prepareRouteLocale(
    params,
    "/lessons/patterns/pinfu-kuzure",
  );
  return createTehaiPatternGuideMetadata("pinfu-kuzure", { locale });
}

export default async function PinfuKuzurePatternPage({
  params,
}: PageProps<"/[locale]/lessons/patterns/pinfu-kuzure">) {
  const locale = await prepareRouteLocale(
    params,
    "/lessons/patterns/pinfu-kuzure",
  );
  return (
    <TehaiPatternGuideLayout
      patternKey="pinfu-kuzure"
      locale={locale}
      relatedLessons={["pinfu-score", "menzen-mentsu-score", "machi-fu"]}
      membersPreview={<PinfuKuzureGuideMembersPart veiled />}
    >
      <PinfuKuzureGuide />
    </TehaiPatternGuideLayout>
  );
}
