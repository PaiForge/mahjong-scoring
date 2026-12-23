import { fileURLToPath, URL } from "node:url";

import {
  commonRules,
  hooksRules,
  javascriptRules,
  nextRules,
  typescriptRules,
} from "./rules.js";

/**
 * アプリ（apps/mobile/src）で、言語に依る入口を 1 か所に絞るための import の禁止
 *
 * 理由は、これを使う下の項目のコメントにある。
 */
const MOBILE_LOCALE_IMPORT_BANS = [
  {
    name: "@pai-forge/mahjong-react-ui",
    importNames: ["Hai"],
    message:
      "アプリの画面では Hai ではなく components/locale-hai の LocaleHai を使う（英語の端末で牌の読み上げを英語の牌名にするため）",
  },
  ...["@mahjong-scoring/messages/ja", "@mahjong-scoring/messages/en"].map(
    (name) => ({
      name,
      message:
        "辞書は lib/app-locale.ts の APP_MESSAGES か use-intl（useTranslations）から引く（端末の言語で選んだ辞書を使うため）",
    }),
  ),
];

/**
 * アプリ（apps/mobile/src）で、web 専用の牌の部品を使わせないための import の禁止
 *
 * `@pai-forge/mahjong-react-ui` の `Furo` / `HaiBack` / `Tehai` は `div` と Tailwind の
 * クラスで描く web 専用の実装で、ネイティブでは描けない（型も web のテストも通る）。
 */
const MOBILE_WEB_ONLY_IMPORT_BANS = [
  {
    name: "@pai-forge/mahjong-react-ui",
    importNames: ["Furo", "HaiBack", "Tehai"],
    message:
      "Furo / HaiBack / Tehai は web 専用の実装でネイティブでは描けない。牌は components/locale-hai の LocaleHai、副露は board/furo-tiles の FuroTiles で描く",
  },
];

/**
 * アプリ（apps/mobile/src）で、振動を出す場所を lib/haptics.ts だけに絞るための import の禁止
 *
 * 画面が expo-haptics を直接呼ぶと、同じ出来事が画面によって違う感触になり、設定の
 * 「振動をオフにする」も通らない。React Native 本体の `Vibration` は固定時間の粗い振動で、
 * OS の触覚の設定に従わない（Android が触覚の用途に勧めない経路）ので、どこからも使わない。
 * 出来事と振動の対応は lib/haptics.ts の TSDoc の表。
 */
const MOBILE_HAPTICS_IMPORT_BANS = [
  {
    name: "expo-haptics",
    message:
      "振動は lib/haptics.ts の出来事の名前の関数（hapticJudgement 等）から出す。出来事を足すときは haptics.ts の対応表に足す",
  },
  {
    name: "react-native",
    importNames: ["Vibration"],
    message:
      "Vibration は使わない（固定時間の振動で OS の触覚の設定に従わない）。振動は lib/haptics.ts から出す",
  },
];

/**
 * リポジトリに 1 つの Oxlint の設定（ルートの `oxlint.config.mts` が読む）
 *
 * glob はルートからの相対なので、どのディレクトリで動かしても結果が同じになる。各パッケージの
 * `lint` は `-c` で渡し、lint-staged とエディタはルートで見つける。
 *
 * - 同じファイルに掛かる項目が同じ規則を設定すると、後の項目がオプションごと置き換える
 * - `jsPlugins` は ESLint のプラグインを互換の口（alpha）で動かす。Oxlint の更新で壊れうるので、
 *   `test/local-rules.test.mjs` がこの設定で動作を確かめる
 *
 * @type {import("oxlint").OxlintConfig}
 */
export default {
  plugins: ["react", "typescript", "nextjs"],
  jsPlugins: [
    {
      name: "local",
      specifier: fileURLToPath(new URL("./local-plugin.js", import.meta.url)),
    },
    {
      name: "turbo",
      specifier: fileURLToPath(import.meta.resolve("eslint-plugin-turbo")),
    },
  ],
  // カテゴリの中身は Oxlint の版で変わるので使わず、規則は rules.js に名前で並べる
  categories: { correctness: "off" },
  options: {
    // 規則が黙って動かなくなると抑制コメントが未使用になるので、エラーで気づけるようにする
    reportUnusedDisableDirectives: "error",
  },
  ignorePatterns: [
    "apps/web/.next/**",
    "apps/mobile/.expo/**",
    // supabase start が生成する作業ディレクトリ（バンドル済みの edge runtime を含む）
    "**/supabase/.temp/**",
    "**/dist/**",
    "**/node_modules/**",
  ],
  rules: commonRules,
  overrides: [
    { files: ["**/*.{ts,tsx,mts,cts}"], rules: typescriptRules },
    { files: ["**/*.{js,jsx,mjs,cjs}"], rules: javascriptRules },
    {
      // テストとテスト用のコード（mock・setup）では `as` を許す
      files: ["**/*.{test,spec}.{ts,tsx}", "**/src/test/**"],
      rules: { "typescript/consistent-type-assertions": "off" },
    },
    {
      files: ["apps/web/**", "apps/mobile/**", "packages/features/**"],
      rules: hooksRules,
    },
    { files: ["apps/web/**"], rules: nextRules },
    { files: ["apps/mobile/**"], env: { browser: true } },
    {
      // Maestro の runScript が渡す変数。Oxlint は `/* global */` のコメントを読まない
      files: ["apps/mobile/.maestro/*.js"],
      globals: {
        http: "readonly",
        json: "readonly",
        output: "readonly",
        EMAIL: "readonly",
      },
    },
    {
      // CommonJS で書かれた設定ファイル（postcss・Metro・Babel 等）。`module` /
      // `require` を未定義扱いにしない
      files: [
        "apps/web/*.config.js",
        "apps/mobile/*.config.js",
        "apps/mobile/index.js",
      ],
      globals: {
        module: "readonly",
        require: "readonly",
        __dirname: "readonly",
      },
    },
    {
      files: ["**/*.{js,mjs,jsx,ts,tsx,mts}"],
      rules: { "local/no-spec-file-reference": "error" },
    },
    {
      files: ["apps/web/src/**/*.{ts,tsx}", "packages/features/src/**/*.ts"],
      excludeFiles: [
        "apps/web/src/i18n/**",
        "apps/web/src/proxy.ts",
        "apps/web/src/test/**",
        "packages/features/src/i18n/**",
        "**/*.test.{ts,tsx}",
        "**/__tests__/**",
      ],
      rules: { "local/no-hand-written-locale-prefix": "error" },
    },
    {
      files: ["apps/web/src/**/*.tsx", "apps/mobile/src/**/*.tsx"],
      excludeFiles: [
        "apps/web/src/app/global-error.tsx",
        "**/*.test.tsx",
        "**/__tests__/**",
      ],
      rules: { "local/no-japanese-in-jsx": "error" },
    },
    {
      files: ["apps/mobile/src/**/*.tsx"],
      excludeFiles: [
        "apps/mobile/src/**/_layout.tsx",
        "apps/mobile/src/components/screen.tsx",
        "**/*.test.tsx",
      ],
      rules: { "local/no-direct-stack-element": "error" },
    },
    {
      files: ["apps/mobile/src/**/*.tsx"],
      rules: { "local/no-one-sided-accessibility-prop": "error" },
    },
    {
      files: ["apps/mobile/src/**/*.{ts,tsx}"],
      excludeFiles: [
        "apps/mobile/src/layout/**",
        "apps/mobile/src/components/bottom-sheet.tsx",
      ],
      rules: { "local/no-window-size": "error" },
    },
    {
      files: ["apps/mobile/src/**/*.{ts,tsx}"],
      excludeFiles: [
        "apps/mobile/src/layout/**",
        "apps/mobile/src/components/**",
        "**/*.test.{ts,tsx}",
      ],
      rules: { "local/no-layout-class": "error" },
    },
    {
      files: ["apps/**/*.{ts,tsx}", "packages/**/*.{ts,tsx}"],
      excludeFiles: [
        "apps/web/src/lib/users/email-sign-up.ts",
        "**/*.test.{ts,tsx}",
        "**/__tests__/**",
      ],
      rules: { "local/no-direct-auth-sign-up": "error" },
    },
    {
      // features は web（サーバーコンポーネントを含む）とモバイルの両方から
      // ファイル単位で import される。React・zustand・use-intl に触れてよいのは
      // フック・ストアのファイル（`use-*.ts`）だけにして、それ以外の純粋な
      // モジュールはサーバーでも Node のテストでもそのまま読めるようにする。
      // フックのファイルを純粋なモジュールから import することも同じ理由で禁じる
      files: ["packages/features/src/**/*.ts"],
      excludeFiles: [
        "packages/features/src/**/use-*.ts",
        "packages/features/src/**/*.test.ts",
        "packages/features/src/test/**",
      ],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: ["react", "zustand", "zustand/middleware", "use-intl"].map(
              (name) => ({
                name,
                allowTypeImports: true,
                message:
                  "React・zustand・use-intl を使うコードは use-*.ts（フック・ストア）に置く",
              }),
            ),
            patterns: [
              {
                regex: "(^|/)use-[^/]+$",
                allowTypeImports: true,
                message:
                  "純粋なモジュールからフック（use-*.ts）を import しない。フック側から純粋なモジュールを使う",
              },
            ],
          },
        ],
      },
    },
    {
      // 管理画面（apps/web/src/app/admin）はユーザー向け画面と別のビジュアル言語で、
      // ボタン・入力欄・状態チップは admin/_lib の adminButtonClasses() 等、ページ送りは
      // AdminPaginationNav と、部品を自前で持つ。app/_components はユーザー向け画面と
      // 管理画面の両方が使う共有部品で、ここから (user)/_components を読むと依存が
      // 双方向になる。どちらも (user)/_components（ブランド UI）を import しない
      // （apps/web/src/app/CLAUDE.md「共通 UI コンポーネント」）。app/not-found.tsx（日本語の
      // ユーザー向けの 404。ブランド UI で描く）と app/global-error.tsx はどちらの
      // 配下でもないので、この files には掛けていない。
      // no-restricted-imports を同じファイルに掛かる別の設定と重ねると後の設定が前を
      // 置き換えるため、features 向けの上の設定と files が重ならない独立した項目にする
      files: [
        "apps/web/src/app/admin/**/*.{js,jsx,ts,tsx}",
        "apps/web/src/app/_components/**/*.{js,jsx,ts,tsx}",
      ],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                // `@/app/[locale]/(user)/_components/...` も相対パスの `../(user)/_components/...` も掛ける
                regex: "(^|/)\\(user\\)/_components(/|$)",
                message:
                  "admin と app/_components から (user)/_components（ブランド UI）を import しない。管理画面は admin/_lib・admin/_components の部品を使い、両画面で共有する部品は app/_components に置く",
              },
            ],
          },
        ],
      },
    },
    {
      // ユーザー向け画面（apps/web/src/app/[locale]）は牌画像を `LocaleHai`
      // （[locale]/(user)/_components/locale-hai.tsx）で描く。`@pai-forge/mahjong-react-ui`
      // の `Hai` は alt の既定が日本語の牌名（getHaiName）だけで言語を渡す口が無く、
      // 直接使うと英語のページの alt が日本語のまま残る（スクリーンリーダー・画像検索が
      // 読む）。`LocaleHai` は英語のページでだけ辞書の英語の牌名を渡し、日本語の出力は
      // 変えない。`HaiBack`・`Furo` 等の他の export は対象外（`Furo` が内部で描く牌の alt
      // は日本語のまま）。管理画面（/admin）は日本語だけなので `Hai` を直接使ってよい。
      // `[locale]` はグロブの文字クラスにならないよう角括弧をエスケープする。
      // no-restricted-imports を同じファイルに掛かる別の設定と重ねると後の設定が前を
      // 置き換えるため、features・admin 向けの上の設定と files が重ならない独立した項目にする
      files: ["apps/web/src/app/\\[locale\\]/**/*.{js,jsx,ts,tsx}"],
      excludeFiles: [
        "apps/web/src/app/\\[locale\\]/(user)/_components/locale-hai.tsx",
      ],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "@pai-forge/mahjong-react-ui",
                importNames: ["Hai"],
                message:
                  "ユーザー向け画面では Hai ではなく [locale]/(user)/_components/locale-hai の LocaleHai を使う（英語のページで alt を英語の牌名にするため）",
              },
            ],
          },
        ],
      },
    },
    {
      // アプリ（apps/mobile/src）は端末の言語で表示を変える。言語に依る 2 つの入口を
      // 1 か所に絞る:
      // - 牌画像は `LocaleHai`（components/locale-hai.tsx）で描く。ネイティブの `Hai` は
      //   accessibilityLabel の既定が日本語の牌名（getHaiName）だけで言語を渡す口が無く、
      //   直接使うと英語の端末で VoiceOver が日本語の牌名を読む。`LocaleHai` は日本語以外で
      //   だけ辞書の牌名を渡し、日本語の読み上げは変えない
      // - 辞書（@mahjong-scoring/messages/ja・/en）を直接 import しない。辞書は端末の言語で
      //   起動時に 1 回選ぶ（lib/app-locale.ts の APP_MESSAGES。選ぶのは features の
      //   messages-for-locale.ts だけで、apps/mobile の外なのでここには掛からない）。
      //   直接読むと、辞書の Provider の外で ja を固定で引く書き方（以前の購入の同期）が戻り、
      //   英語の端末に日本語が出る
      // テスト（*.test.ts）は辞書の中身を ja / en と突き合わせるために直接読むので除く
      // （Node で走り、画面を描かない）。
      // web 専用の牌の部品（理由は MOBILE_WEB_ONLY_IMPORT_BANS）と、
      // 振動（触覚フィードバック）の import の禁止も同じ項目に載せる（理由は
      // MOBILE_HAPTICS_IMPORT_BANS）。振動を出す lib/haptics.ts だけはこの項目から外し、
      // 下の項目で言語の禁止だけを掛け直す。
      // no-restricted-imports を同じファイルに掛かる別の設定と重ねると後の設定が前を
      // 置き換えるため、features・admin・web の [locale] 向けの上の設定と files が重ならない
      // 独立した項目にする
      files: ["apps/mobile/src/**/*.{ts,tsx}"],
      excludeFiles: [
        "apps/mobile/src/components/locale-hai.tsx",
        "apps/mobile/src/lib/haptics.ts",
        "apps/mobile/src/**/*.test.ts",
      ],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              ...MOBILE_LOCALE_IMPORT_BANS,
              ...MOBILE_WEB_ONLY_IMPORT_BANS,
              ...MOBILE_HAPTICS_IMPORT_BANS,
            ],
          },
        ],
      },
    },
    {
      // 振動を出す唯一の場所。上の項目から外した代わりに、言語の禁止だけを掛け直す
      // （同じファイルに 2 つの項目を重ねると後が前を置き換えるので、外して掛け直す）
      files: ["apps/mobile/src/lib/haptics.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              ...MOBILE_LOCALE_IMPORT_BANS,
              ...MOBILE_WEB_ONLY_IMPORT_BANS,
            ],
          },
        ],
      },
    },
    {
      // 牌の並び（理牌）の順を決めるのは riichi-mahjong だけにする。牌種 ID は
      // 数値なので `(a, b) => a - b` でも並ぶが、それを許すと牌の順の定義が
      // アプリのあちこちに散り、赤 5 のような ID の大小と一致しない牌で
      // 並びが食い違う。型情報を使わない lint では配列が牌かどうかを見分け
      // られないため、要素どうしを引き算するだけの比較関数そのものを禁じ、
      // 牌は sortHaiCodes / compareHaiCode、数値は compareNumbers と、何を
      // 並べているかを呼び出し側に書かせる
      files: ["**/*.{js,jsx,ts,tsx,mts}"],
      rules: { "local/no-subtraction-comparator": "error" },
    },
    {
      // アプリ（apps/mobile）とアプリが読む共有コード（packages/features・core）は
      // Static Hermes で動く。Hermes には web（ブラウザ・Node）にある一部の新しい
      // 組み込みが無く、呼ぶと「undefined is not a function」で画面ごと落ちる。型も
      // web 側のテストも通るので、実機で開くまで気づけない（2026-10 に練習一覧の
      // toSorted で全員が落ちる状態になった）。Hermes 250829098.0.17 で無いことを
      // 確かめたものをここに並べる（toReversed・toSpliced・with・findLast は有る）。
      files: [
        "apps/mobile/**/*.{js,jsx,ts,tsx}",
        "packages/features/src/**/*.{ts,tsx}",
        "packages/core/src/**/*.{ts,tsx}",
      ],
      rules: {
        "no-restricted-properties": [
          "error",
          {
            property: "toSorted",
            message:
              "Hermes に Array.prototype.toSorted は無い。filter・map 等で作った新しい配列に .sort() を呼ぶか、[...xs].sort() で複製してから並べる",
          },
          {
            object: "Object",
            property: "groupBy",
            message: "Hermes に Object.groupBy は無い。reduce 等で組み立てる",
          },
        ],
      },
    },
  ],
};
