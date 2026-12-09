/**
 * パスワード再設定ページ
 *
 * @description
 * パスワードリセットメールのリンクから遷移する新パスワード設定ページ。
 * クライアントサイドで supabase.auth.updateUser を呼び出してパスワードを更新する。
 *
 * @flow
 * 1. /auth/callback?type=recovery でセッション確立後にリダイレクト
 * 2. 新パスワードを入力して送信
 * 3. 成功時は /mypage へ遷移（英語のページからは `/en/mypage`）
 *
 * 登録したのとは別のブラウザで確認メールを開いた人も `/auth/callback` から
 * `?mode=after-sign-up` 付きで来る。案内文が変わり、決めた後はユーザー名の
 * 設定へ進む（`lib/users/sign-up-registration.ts`）。
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";

import { createAuthPageMetadata } from "../sign-in/_lib/auth-page-metadata";
import {
  ResetPasswordContent,
  ResetPasswordContentFromUrl,
} from "./_components/reset-password-content";
import { prepareRouteLocale } from "@/i18n/route-locale";

const PATH = "/reset-password";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/reset-password">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/reset-password");
  return createAuthPageMetadata("resetPassword", "pageTitle", PATH, locale);
}

export default async function ResetPasswordPage({
  params,
}: PageProps<"/[locale]/reset-password">) {
  await prepareRouteLocale(params, "/reset-password");
  const t = await getTranslations("resetPassword");

  return (
    <ContentContainer>
      <PageTitle>{t("pageTitle")}</PageTitle>
      <Suspense fallback={<ResetPasswordContent afterSignUp={false} />}>
        <ResetPasswordContentFromUrl />
      </Suspense>
    </ContentContainer>
  );
}
