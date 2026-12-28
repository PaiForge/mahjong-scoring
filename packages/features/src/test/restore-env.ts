import { afterAll } from "vitest";

// このパッケージは web とモバイルの両方で動くので、本番コードから Node の API が見えない
// よう `@types/node` を入れていない。テストは Node で走るので、ここだけで宣言する。
declare const process: { env: Record<string, string | undefined> };

/**
 * テストファイルが書き換えた環境変数を、ファイルの終わりに元へ戻す
 * 環境変数の後始末
 *
 * `vmForks` は 1 つのプロセスで複数のテストファイルを順に走らせる。グローバルは
 * ファイルごとに別になるが `process` は同じものなので、`process.env` の書き換え
 * （`vi.stubEnv` の戻し忘れを含む）が次のファイルに残り、実行順によって無関係な
 * テストが落ちる。`process.env = {...}` と差し替えるテストにも効くよう、中身だけでなく
 * 参照も戻す。
 *
 * このパッケージと apps/web の vitest.config.ts の `setupFiles` から読む。
 */
const envObject = process.env;
const envAtStart = { ...process.env };

afterAll(() => {
  process.env = envObject;
  for (const key of Object.keys(envObject)) {
    if (!(key in envAtStart)) delete envObject[key];
  }
  Object.assign(envObject, envAtStart);
});
