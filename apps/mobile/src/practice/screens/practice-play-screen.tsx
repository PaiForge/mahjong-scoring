import type { PracticeMenuSlug } from "@mahjong-scoring/features/practice-menu-types";

import type { PracticeScreens } from "../practice-screens";
import { useRouteSanmaRule } from "./use-route-sanma-rule";
import { useRouteVariant } from "./use-route-variant";

/** チャレンジの画面（URL のバリアントと対局の形式で盤面を開く） */
export function PracticePlayScreen({
  slug,
  screens,
}: {
  readonly slug: PracticeMenuSlug;
  readonly screens: PracticeScreens;
}) {
  const variant = useRouteVariant(slug);
  const sanmaRule = useRouteSanmaRule(slug);
  const { Play } = screens;
  return <Play variant={variant} sanmaRule={sanmaRule} />;
}

/** トレーニングの画面（URL のバリアントと対局の形式で盤面を開く） */
export function PracticeTrainingScreen({
  slug,
  screens,
}: {
  readonly slug: PracticeMenuSlug;
  readonly screens: PracticeScreens;
}) {
  const variant = useRouteVariant(slug);
  const sanmaRule = useRouteSanmaRule(slug);
  const { Training } = screens;
  return <Training variant={variant} sanmaRule={sanmaRule} />;
}
