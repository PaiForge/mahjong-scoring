/**
 * 利用規約
 *
 * @description
 * 本文はすべて辞書（`terms` 名前空間）にあり、このファイルは節の並びと
 * 文中リンクの張り先だけを持つ。文面はサービスの実装（未ログイン時に
 * 記録が残らないこと、退会時に消すもの・残すもの、公開される項目）を
 * そのまま書いているので、実装を変えたら文面も合わせて直すこと。
 * 特に「退会」の節は `lib/users/delete-account.ts` と、「有料プラン」の節は
 * `lib/billing/plans.ts`（期間パスの重ね買い・買い切りの範囲）と対応している。
 * 「通報とブロック」の節の「24 時間以内に確認する」は運営の約束で、通報が
 * 届くと運営者へメールで知らせる仕組みがそれを支えている。通報とブロックは
 * web の公開プロフィールとランキングのためのもので、iOS アプリは他の利用者を
 * 見せず、受け付ける自由入力もユーザー名だけ（`apps/mobile/CLAUDE.md`）。
 * 「サービスの説明」「公開される情報」の節はこの機能の差を書いている。
 * 「退会」の節は同意の記録（`terms_acceptances`）を消すことにも対応しており、
 * 「規約の承諾」の節の「登録の際に同意をあらためて確認する」は登録時の同意の
 * 確認と記録（`lib/legal/`）に対応している。消すもの・記録するものを足したら
 * この文面も直す。
 *
 * @design 改定日の表示は現行規約版をそのまま使う
 * 規約の版（`CURRENT_TERMS_VERSION`）は改定日 `YYYY-MM-DD` そのもので、改定日を
 * このファイルに別の定数で持たない。別に持つと片方だけ直し、表示した改定日と
 * 記録した同意の版が食い違う。版を上げるのは条項の意味（義務・禁止・対応）が
 * 変わるときだけで、誤字・言い換え・訳の手直し・実装の事実の追記では上げない
 * （改定日の表示も動かない）。版を上げると全会員の同意を取り直すか告知のうえで
 * みなす必要があるので、意味を変える改訂は `apps/web/docs/terms-revision.md` の
 * 手順に従う。
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { createNamespaceMetadata, SITE_NAME } from "@/app/_lib/metadata";

import {
  LegalArticle,
  LegalClosing,
  LegalLink,
  LegalList,
  LegalParagraph,
  LegalSection,
  LegalTranslationNote,
} from "../_components/legal-article";
import { PREFERENCES_PATH } from "@mahjong-scoring/features/routes";
import { prepareRouteLocale } from "@/i18n/route-locale";
import { CURRENT_TERMS_VERSION } from "@/lib/legal/terms";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/terms");
  return createNamespaceMetadata("terms", {
    title: "pageTitle",
    path: "/terms",
    locale,
  });
}

export default async function TermsPage({
  params,
}: PageProps<"/[locale]/terms">) {
  const locale = await prepareRouteLocale(params, "/terms");
  const t = await getTranslations("terms");

  return (
    <ContentContainer breadcrumb={[{ label: t("pageTitle") }]}>
      <PageTitle>{t("pageTitle")}</PageTitle>
      <LegalArticle>
        <LegalTranslationNote path="/terms" locale={locale} />
        <LegalSection title={t("acceptance.title")}>
          <LegalParagraph>
            {t.rich("acceptance.body", {
              siteName: SITE_NAME,
              company: (chunks) => (
                <LegalLink href="/company" locale={locale}>
                  {chunks}
                </LegalLink>
              ),
            })}
          </LegalParagraph>
        </LegalSection>

        <LegalSection title={t("service.title")}>
          <LegalParagraph>{t("service.body")}</LegalParagraph>
        </LegalSection>

        <LegalSection title={t("account.title")}>
          <LegalParagraph>{t("account.body")}</LegalParagraph>
          <LegalList>
            <li>{t("account.item1")}</li>
            <li>{t("account.item2")}</li>
          </LegalList>
        </LegalSection>

        <LegalSection title={t("data.title")}>
          <LegalParagraph>
            <strong className="font-semibold text-foreground">
              {t("data.warning")}
            </strong>
          </LegalParagraph>
          <LegalParagraph>{t("data.guest")}</LegalParagraph>
          <LegalParagraph>{t("data.member")}</LegalParagraph>
        </LegalSection>

        <LegalSection title={t("publicInfo.title")}>
          <LegalParagraph>{t("publicInfo.body")}</LegalParagraph>
          <LegalList>
            <li>{t("publicInfo.item1")}</li>
            <li>{t("publicInfo.item2")}</li>
            <li>{t("publicInfo.item3")}</li>
          </LegalList>
          <LegalParagraph>
            {t.rich("publicInfo.note", {
              preferences: (chunks) => (
                <LegalLink href={PREFERENCES_PATH} locale={locale}>
                  {chunks}
                </LegalLink>
              ),
            })}
          </LegalParagraph>
        </LegalSection>

        <LegalSection title={t("deletion.title")}>
          <LegalParagraph>{t("deletion.body")}</LegalParagraph>
          <LegalList>
            <li>{t("deletion.item1")}</li>
            <li>{t("deletion.item2")}</li>
            <li>{t("deletion.item3")}</li>
            <li>{t("deletion.item4")}</li>
            <li>{t("deletion.item5")}</li>
          </LegalList>
        </LegalSection>

        <LegalSection title={t("paidPlan.title")}>
          <LegalParagraph>{t("paidPlan.body")}</LegalParagraph>
          <LegalList>
            <li>{t("paidPlan.item1")}</li>
            <li>{t("paidPlan.item2")}</li>
            <li>{t("paidPlan.item3")}</li>
            <li>{t("paidPlan.item4")}</li>
            <li>{t("paidPlan.item5")}</li>
            <li>{t("paidPlan.item6")}</li>
          </LegalList>
        </LegalSection>

        <LegalSection title={t("responsibilities.title")}>
          <LegalParagraph>{t("responsibilities.body")}</LegalParagraph>
          <LegalList>
            <li>{t("responsibilities.item1")}</li>
            <li>{t("responsibilities.item2")}</li>
            <li>{t("responsibilities.item3")}</li>
          </LegalList>
        </LegalSection>

        <LegalSection title={t("prohibited.title")}>
          <LegalParagraph>{t("prohibited.body")}</LegalParagraph>
          <LegalList>
            <li>{t("prohibited.item1")}</li>
            <li>{t("prohibited.item2")}</li>
            <li>{t("prohibited.item3")}</li>
            <li>{t("prohibited.item4")}</li>
            <li>{t("prohibited.item5")}</li>
            <li>{t("prohibited.item6")}</li>
            <li>{t("prohibited.item7")}</li>
            <li>{t("prohibited.item8")}</li>
            <li>{t("prohibited.item9")}</li>
            <li>{t("prohibited.item10")}</li>
          </LegalList>
          <LegalParagraph>{t("prohibited.note")}</LegalParagraph>
        </LegalSection>

        <LegalSection title={t("reporting.title")}>
          <LegalParagraph>{t("reporting.body")}</LegalParagraph>
          <LegalList>
            <li>{t("reporting.item1")}</li>
            <li>{t("reporting.item2")}</li>
            <li>{t("reporting.item3")}</li>
            <li>
              {t.rich("reporting.item4", {
                contact: (chunks) => (
                  <LegalLink href="/contact" locale={locale}>
                    {chunks}
                  </LegalLink>
                ),
              })}
            </li>
          </LegalList>
        </LegalSection>

        <LegalSection title={t("intellectualProperty.title")}>
          <LegalParagraph>{t("intellectualProperty.body")}</LegalParagraph>
        </LegalSection>

        <LegalSection title={t("disclaimer.title")}>
          <LegalParagraph>{t("disclaimer.accuracy")}</LegalParagraph>
          <LegalParagraph>{t("disclaimer.body")}</LegalParagraph>
          <LegalList>
            <li>{t("disclaimer.item1")}</li>
            <li>{t("disclaimer.item2")}</li>
            <li>{t("disclaimer.item3")}</li>
          </LegalList>
        </LegalSection>

        <LegalSection title={t("liability.title")}>
          <LegalParagraph>{t("liability.body")}</LegalParagraph>
        </LegalSection>

        <LegalSection title={t("serviceChanges.title")}>
          <LegalParagraph>{t("serviceChanges.body")}</LegalParagraph>
        </LegalSection>

        <LegalSection title={t("suspension.title")}>
          <LegalParagraph>{t("suspension.body")}</LegalParagraph>
        </LegalSection>

        <LegalSection title={t("governingLaw.title")}>
          <LegalParagraph>{t("governingLaw.body")}</LegalParagraph>
        </LegalSection>

        <LegalClosing
          page="terms"
          lastUpdated={CURRENT_TERMS_VERSION}
          locale={locale}
        />
      </LegalArticle>
    </ContentContainer>
  );
}
