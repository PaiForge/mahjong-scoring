/**
 * いま動いているデプロイの版（Git のコミット）。Vercel の外では null
 * デプロイの版
 *
 * 採点・属性・報告の記録に「どの版で作ったか」を残すのに使う。空文字も無いものと
 * して扱う。
 */
export function deploymentRevision(): string | null {
  return process.env.VERCEL_GIT_COMMIT_SHA || null;
}
