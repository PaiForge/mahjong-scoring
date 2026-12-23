import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    // 環境は拡張子で分ける。jsdom の起動は 1 ファイルごとに掛かり、全部を jsdom にすると
    // テスト全体の時間の 6 割を占める。`.test.ts` のほとんどはサーバー側か純粋な
    // ロジックで、DOM を使わない。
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
    setupFiles: ["src/test/setup.ts"],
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
