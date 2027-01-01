import { requireAdminPage } from "@/app/admin/_lib/auth";

import { CuratedProblemForm } from "../_components/curated-problem-form";

/**
 * 問題の作成
 *
 * @description
 * 管理者が盤面を手で入力して保存する。入力の形・検証・プレビューは
 * `CuratedProblemForm`、保存できる盤面の範囲は一覧（`(list)/page.tsx`）の説明にある。
 */
export default async function NewCuratedProblemPage() {
  await requireAdminPage();

  return <CuratedProblemForm />;
}
