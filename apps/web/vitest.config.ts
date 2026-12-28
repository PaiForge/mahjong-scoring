import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    // プロセスを使い回し、ファイルごとに vm のコンテキストを作り直す。`forks`（既定）は
    // ファイルごとにプロセスを起動するため、起動と jsdom・依存の読み込みを毎回やり直す
    // （10 コアの Mac で全体が 32 秒 → 9 秒台）。
    //
    // `process` はファイル間で共有されるので、環境変数は features の
    // src/test/restore-env.ts で戻す（同じ決まりの設定を持つので共有する）。
    // テストのグローバルは Node 本体と別の領域になるため、Node が作ったエラーなどの
    // `instanceof` は偽になりうる。それで落ちるテストが出たら、そのファイルだけ
    // `pool: "forks"` の project に分ける。
    //
    // DOM 環境は jsdom のまま。happy-dom は 1 秒ほどしか縮まず、`Storage.prototype` の
    // 差し替えとアクセシブルネームの計算が jsdom と違ってテストが落ちる。
    pool: "vmForks",
    // 環境は拡張子で分ける。jsdom の環境は 1 ファイルごとに作り直す。`.test.ts` の
    // ほとんどはサーバー側か純粋なロジックで、DOM を使わない。
    //
    // 描画しなくてもブラウザで動くコード（フック・設定ストア・Web Storage）を見る
    // `.test.ts` は、先頭に `// @vitest-environment jsdom` を書く。node には localStorage が
    // 無く、`safeLocalStorage` は失敗を黙って捨てるので、書き忘れてもテストが通ることがある。
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          // scripts/ も含めるのは、コミット済みの生成物（Supabase の認証メール
          // テンプレート）が定義とズレていないかを生成側の隣で検査するため。
          include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
        },
      },
    ],
    setupFiles: [
      "@mahjong-scoring/features/test/restore-env",
      "src/test/setup.ts",
    ],
    globals: true,
    server: {
      deps: {
        // 牌画像ライブラリは react-native を import するため、変換対象に含めて
        // 下の alias（web 用 shim）を効かせる。next-intl の ESM は拡張子なしの
        // `next/server` を import するので、外部依存のまま Node に読ませると解決できない
        // （proxy・navigation のテストが next-intl を mock せずに読むため変換対象にする）。
        inline: [/@pai-forge\/mahjong-react-ui/, /next-intl/],
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
      // 牌画像ライブラリ（React Native 対応）を web 用 shim へ向ける。
      // next.config.ts の turbopack.resolveAlias と同じ差し替え。
      "react-native": resolve(__dirname, "src/shims/react-native.ts"),
      // サーバー専用モジュールの目印。テストでは空のモジュールに差し替える。
      "server-only": resolve(__dirname, "src/test/server-only-stub.ts"),
    },
  },
});
