import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // プロセスを使い回し、ファイルごとに vm のコンテキストを作り直す。`forks`（既定）は
    // ファイルごとにプロセスを起動するため、300 ファイルでは起動と jsdom の読み込みが
    // 時間の大半を占める（10 コアの Mac で 13 秒 → 3 秒台）。
    //
    // `process` はファイル間で共有されるので、環境変数は setupFiles で戻す。
    pool: "vmForks",
    setupFiles: ["src/test/restore-env.ts"],
    include: ["src/**/*.test.ts"],
    globals: true,
  },
});
