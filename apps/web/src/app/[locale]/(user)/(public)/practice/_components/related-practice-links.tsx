"use client";

import {
  useRelatedPracticeLinks,
  type RelatedPracticeSource,
} from "@mahjong-scoring/features/practice/use-related-practice-links";
import { LocaleHai } from "@/app/[locale]/(user)/_components/locale-hai";
import { clientNavTarget } from "@/i18n/translated-publications";
import { usePageLocale } from "../_hooks/use-page-locale";
import { PracticeNavLink } from "./practice-nav-link";

/** 解説の下で、牌を変えた和了形と元の聴牌形を選べる。正解はここに表示しない。 */
export function RelatedPracticeLinks({
  source,
}: {
  readonly source: RelatedPracticeSource;
}) {
  const model = useRelatedPracticeLinks(source);
  const locale = usePageLocale();
  if (model.agari.length === 0 && !model.tenpai) return undefined;
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-surface-900">{model.title}</p>
      <p className="text-sm leading-relaxed text-surface-700">
        {model.description}
      </p>
      <ul className="space-y-1">
        {model.agari.map((link) => (
          <li key={link.href}>
            <PracticeNavLink
              navTarget={clientNavTarget(link.href, locale)}
              className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-primary-700 hover:bg-surface-100"
            >
              <span aria-hidden="true">
                <LocaleHai hai={link.hai} size="sm" />
              </span>
              {link.label}
            </PracticeNavLink>
          </li>
        ))}
        {model.tenpai && (
          <li>
            <PracticeNavLink
              navTarget={clientNavTarget(model.tenpai.href, locale)}
              className="flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-primary-700 hover:bg-surface-100"
            >
              {model.tenpai.label}
            </PracticeNavLink>
          </li>
        )}
      </ul>
    </div>
  );
}
