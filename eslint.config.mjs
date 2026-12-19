import { config as baseConfig } from "@mahjong-scoring/eslint-config/base";
import { reactHooksConfig } from "@mahjong-scoring/eslint-config/hooks";
import { nextJsConfig } from "@mahjong-scoring/eslint-config/next";
import { reactConfig } from "@mahjong-scoring/eslint-config/react";

/**
 * 共有設定の各項目をディレクトリ配下に限定する
 *
 * 既に `files` を持つ項目（テストファイルだけ型アサーション禁止を解除する
 * 緩和など）は、その範囲をディレクトリ配下に絞る。`files` を一律に
 * 上書きすると、テスト専用の緩和がディレクトリ全体に広がってしまう
 * （以前はそうなっていて、apps/web では型アサーション禁止が効いていなかった）。
 *
 * @param {string} dir - 限定先のディレクトリ
 * @returns {(config: import("eslint").Linter.Config) => import("eslint").Linter.Config}
 */
const scopeTo = (dir) => (config) => ({
  ...config,
  files: config.files
    ? config.files.map((pattern) => `${dir}/${pattern}`)
    : [`${dir}/**/*.{js,jsx,ts,tsx}`],
});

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
 * 作者の手元にしか無い作業メモ（ルートの `SPEC*.md`。`.gitignore` 済み）をコメントから参照させない
 *
 * 他の読者には最初から壊れたリンクで、参照した時点でコメントが自己完結しなくなる。
 * 別リポジトリの文書（`.../extended-mpsz/<SHA>/SPEC.md` のような URL・パスの一部）は対象にしない。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const noSpecFileReference = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      specReference:
        "{{name}} は作者の手元にしか無い作業メモなので参照しない。説明はコメント自身に全文を書く（ルートの CLAUDE.md「SPEC ファイル」）",
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          for (const match of comment.value.matchAll(
            /(?<![\w./-])SPEC[\w-]*\.md/g,
          )) {
            context.report({
              loc: comment.loc,
              messageId: "specReference",
              data: { name: match[0] },
            });
          }
        }
      },
    };
  },
};

/** 先頭に手で書いた `/en`（`"/en"`・`"/en/..."`・`` `/en${path}` ``）。`/entry` 等は当てない */
const HAND_WRITTEN_LOCALE_PREFIX = /^\/en(?=$|[/?#])/;

/**
 * URL の先頭に `/en` を手で付けさせない
 *
 * 英語のページは許可リスト（`apps/web/src/i18n/translated-publications.ts`）に載ったものだけを
 * 出す。リンク・hreflang・sitemap・言語切替を公開状態の表から組まず手で `/en` を付けると、
 * 未公開のページ（proxy が 404 を返す）へのリンクを作れてしまう。表を実装する側
 * （`src/i18n/`・`proxy.ts`）とテストは、規則を掛ける設定の側で外す。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const noHandWrittenLocalePrefix = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      localePrefix:
        "`/en` を手で付けない。英語のリンクは公開状態の表から組む（localizedHref / resolvePublishedHref。apps/web/src/app/CLAUDE.md「言語と URL」）",
    },
  },
  create(context) {
    return {
      Literal(node) {
        if (
          typeof node.value === "string" &&
          HAND_WRITTEN_LOCALE_PREFIX.test(node.value)
        ) {
          context.report({ node, messageId: "localePrefix" });
        }
      },
      TemplateLiteral(node) {
        if (HAND_WRITTEN_LOCALE_PREFIX.test(node.quasis[0].value.raw)) {
          context.report({ node, messageId: "localePrefix" });
        }
      },
    };
  },
};

/** ひらがな・カタカナ・漢字（長音符や約物は Common なので当たらない） */
const JAPANESE_CHARACTER =
  /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

/**
 * UI の日本語を JSX に直書きさせない
 *
 * 文言は辞書（`packages/messages`）から引く。見るのは JSX のテキストと、属性・式に直接置いた
 * 文字列リテラルだけで、変数や既定値に入れた文字列までは追わない（辞書を通さない文言を
 * すべて捕まえるものではない）。辞書を読めない `app/global-error.tsx`（理由は同ファイルの
 * TSDoc）とテストは、規則を掛ける設定の側で外す。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const noJapaneseInJsx = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      japanese:
        "UI の文言を JSX に直書きしない。辞書（packages/messages/src/ja/<名前空間>.json）から引く",
    },
  },
  create(context) {
    /**
     * @param {import("estree").Node} node
     * @param {unknown} text
     */
    const check = (node, text) => {
      if (typeof text === "string" && JAPANESE_CHARACTER.test(text)) {
        context.report({ node, messageId: "japanese" });
      }
    };
    return {
      JSXText(node) {
        check(node, node.value);
      },
      "JSXAttribute > Literal, JSXExpressionContainer > Literal"(node) {
        check(node, node.value);
      },
    };
  },
};

/**
 * アプリの画面に `Stack.*`（expo-router のスタックの要素）を直接書かせない
 *
 * 画面の枠（OS のヘッダー・戻る / ×・ヘッダーのボタン）は `Screen`
 * （`apps/mobile/src/components/screen.tsx`）が載せ、画面は `Screen` の props だけを渡す。
 * 呼び出しが多く、画面ごとに `Stack.Screen` 等を書くと余白・戻り先・testID の決まりが散る。
 * `Screen` 自身とスタックを組む `_layout.tsx` は、規則を掛ける設定の側で外す。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const noDirectStackElement = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      stackElement:
        "画面に Stack.* を直接書かない。見出し・戻る・ヘッダーのボタン・下端の主操作は Screen（components/screen.tsx）の props で渡す",
    },
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        let object = node.name;
        while (object.type === "JSXMemberExpression") object = object.object;
        if (
          node.name.type === "JSXMemberExpression" &&
          object.type === "JSXIdentifier" &&
          object.name === "Stack"
        ) {
          context.report({ node, messageId: "stackElement" });
        }
      },
    };
  },
};

/**
 * 読み上げの props のうち、片方の OS にしか効かないものを JSX に直書きさせない
 *
 * `accessibilityLiveRegion` は Android だけの指定で、iOS の VoiceOver には出た時点の知らせが
 * 届かない。`accessibilityElementsHidden`（iOS）と `importantForAccessibility`（Android）は
 * 対で入れないと、もう片方の OS の読み上げに残る。どれも型としては正しく、テストも画面を
 * 検査しないので、片方だけの直書きは lint でしか止められない。
 *
 * 代わりに、両 OS 分をまとめて返すフック・関数（`useLiveRegion`・`hiddenFromAccessibility`）の
 * 戻り値を展開させる。JSX 属性だけを見るので、props をオブジェクトで返すそれらの側には
 * 掛からず、除外の指定が要らない。`no-restricted-syntax` にしないのは、同じファイルに掛かる
 * 別の設定の同じ規則を置き換えてしまうため。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const noOneSidedAccessibilityProp = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      liveRegion:
        "accessibilityLiveRegion は Android 専用。useLiveRegion（hooks/use-live-region.ts）の戻り値を展開する",
      hidden:
        "{{name}} は片方の OS にしか効かない。hiddenFromAccessibility（lib/accessibility-hidden.ts）を展開する",
    },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.type !== "JSXIdentifier") return;
        const { name } = node.name;
        if (name === "accessibilityLiveRegion") {
          context.report({ node, messageId: "liveRegion" });
        } else if (
          name === "accessibilityElementsHidden" ||
          name === "importantForAccessibility"
        ) {
          context.report({ node, messageId: "hidden", data: { name } });
        }
      },
    };
  },
};

/**
 * 認証サーバーの `auth.signUp` を、登録の本体の外から呼ばせない
 *
 * メールでの登録は web の `registerEmailAccount`（`apps/web/src/lib/users/email-sign-up.ts`）
 * だけが行う。アドレス単位の回数の上限と、確認されないまま残った登録の作り直しはそこにあり、
 * `signUp` を別の場所から呼ぶとどちらも素通りする（アプリは web のアプリ向け登録 API を通す）。
 * 本体のファイルは、規則を掛ける設定の側で外す。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const noDirectAuthSignUp = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      signUp:
        "auth.signUp を直接呼ばない。web は registerEmailAccount（lib/users/email-sign-up.ts）、アプリは登録 API（auth/email-sign-up.ts の requestEmailSignUp）を通す",
    },
  },
  create(context) {
    return {
      MemberExpression(node) {
        const { object, property } = node;
        if (
          !node.computed &&
          property.type === "Identifier" &&
          property.name === "signUp" &&
          object.type === "MemberExpression" &&
          !object.computed &&
          object.property.type === "Identifier" &&
          object.property.name === "auth"
        ) {
          context.report({ node, messageId: "signUp" });
        }
      },
    };
  },
};

/**
 * アプリ（apps/mobile/src）の機能のコードに、窓の大きさを読ませない
 *
 * 窓の幅を持った画面は `if (width >= …)` を書き、次の画面もそれぞれの境目で同じことを
 * する。窓の大きさを読むのは `src/layout/`（本文の列の幅・窓の区分）と、自分の描く
 * シートの高さを決める `components/bottom-sheet.tsx` だけにし、ほかは
 * `useContentWidth` / `useContentSize` を使う（理由の全文は `src/layout/content-width.ts`）。
 * 読める場所は、規則を掛ける設定の側で外す。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const noWindowSize = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      windowSize:
        "{{name}} で窓の大きさを読まない。本文の幅は src/layout の useContentWidth / useContentSize を使う（理由は src/layout/content-width.ts）",
    },
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "react-native") return;
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            specifier.imported.type === "Identifier" &&
            (specifier.imported.name === "useWindowDimensions" ||
              specifier.imported.name === "Dimensions")
          ) {
            context.report({
              node: specifier,
              messageId: "windowSize",
              data: { name: specifier.imported.name },
            });
          }
        }
      },
    };
  },
};

/**
 * アプリ（apps/mobile/src）の機能の画面に、窓の区分（compact / regular）を読ませない
 *
 * 区分を読めた画面は `if (regular)` を書き、画面ごとに並べ方が散る。画面は何を
 * 持つか（一覧・手牌と解答欄）を共通の部品に渡し、部品が区分に合わせて並べる。
 * 読めるのは `src/layout/` と共通の部品（`src/components/`）だけで、規則を掛ける
 * 設定の側で外す（理由の全文は `src/layout/layout-class.ts`）。
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const LAYOUT_CLASS_NAMES = new Set([
  "useLayoutClass",
  "layoutClassFor",
  "useSessionLayout",
  "sessionLayoutFor",
]);
const noLayoutClass = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      layoutClass:
        "{{name}} を画面で読まない。並べ方は共通の部品（src/components）が窓の区分から決める（理由は src/layout/layout-class.ts）",
    },
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (!/(^|\/)layout(\/[^/]+)?$/.test(String(node.source.value))) return;
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            specifier.imported.type === "Identifier" &&
            LAYOUT_CLASS_NAMES.has(specifier.imported.name)
          ) {
            context.report({
              node: specifier,
              messageId: "layoutClass",
              data: { name: specifier.imported.name },
            });
          }
        }
      },
    };
  },
};

/** CLAUDE.md の規約のうち、機械で確かめられるものを規則にしたもの */
const localPlugin = {
  rules: {
    "no-spec-file-reference": noSpecFileReference,
    "no-hand-written-locale-prefix": noHandWrittenLocalePrefix,
    "no-japanese-in-jsx": noJapaneseInJsx,
    "no-direct-stack-element": noDirectStackElement,
    "no-one-sided-accessibility-prop": noOneSidedAccessibilityProp,
    "no-direct-auth-sign-up": noDirectAuthSignUp,
    "no-window-size": noWindowSize,
    "no-layout-class": noLayoutClass,
  },
};

/** @type {import("eslint").Linter.Config[]} */
export default [
  {
    files: ["**/*.{js,mjs,jsx,ts,tsx,mts}"],
    plugins: { local: localPlugin },
    rules: { "local/no-spec-file-reference": "error" },
  },
  {
    files: ["apps/web/src/**/*.{ts,tsx}", "packages/features/src/**/*.ts"],
    ignores: [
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
    ignores: [
      "apps/web/src/app/global-error.tsx",
      "**/*.test.tsx",
      "**/__tests__/**",
    ],
    rules: { "local/no-japanese-in-jsx": "error" },
  },
  {
    files: ["apps/mobile/src/**/*.tsx"],
    ignores: [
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
    ignores: [
      "apps/mobile/src/layout/**",
      "apps/mobile/src/components/bottom-sheet.tsx",
    ],
    rules: { "local/no-window-size": "error" },
  },
  {
    files: ["apps/mobile/src/**/*.{ts,tsx}"],
    ignores: [
      "apps/mobile/src/layout/**",
      "apps/mobile/src/components/**",
      "**/*.test.{ts,tsx}",
    ],
    rules: { "local/no-layout-class": "error" },
  },
  {
    files: ["apps/**/*.{ts,tsx}", "packages/**/*.{ts,tsx}"],
    ignores: [
      "apps/web/src/lib/users/email-sign-up.ts",
      "**/*.test.{ts,tsx}",
      "**/__tests__/**",
    ],
    rules: { "local/no-direct-auth-sign-up": "error" },
  },
  ...baseConfig,
  ...nextJsConfig.map(scopeTo("apps/web")),
  ...reactConfig.map(scopeTo("apps/mobile")),
  ...reactHooksConfig.map(scopeTo("packages/features")),
  {
    // features は web（サーバーコンポーネントを含む）とモバイルの両方から
    // ファイル単位で import される。React・zustand・use-intl に触れてよいのは
    // フック・ストアのファイル（`use-*.ts`）だけにして、それ以外の純粋な
    // モジュールはサーバーでも Node のテストでもそのまま読めるようにする。
    // フックのファイルを純粋なモジュールから import することも同じ理由で禁じる
    files: ["packages/features/src/**/*.ts"],
    ignores: [
      "packages/features/src/**/use-*.ts",
      "packages/features/src/**/*.test.ts",
      "packages/features/src/test/**",
    ],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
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
      "@typescript-eslint/no-restricted-imports": [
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
    ignores: [
      "apps/web/src/app/\\[locale\\]/(user)/_components/locale-hai.tsx",
    ],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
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
    ignores: [
      "apps/mobile/src/components/locale-hai.tsx",
      "apps/mobile/src/lib/haptics.ts",
      "apps/mobile/src/**/*.test.ts",
    ],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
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
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [...MOBILE_LOCALE_IMPORT_BANS, ...MOBILE_WEB_ONLY_IMPORT_BANS],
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
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name=/^(sort|toSorted)$/] > ArrowFunctionExpression[params.length=2][body.type='BinaryExpression'][body.operator='-'][body.left.type='Identifier'][body.right.type='Identifier']",
          message:
            "牌は sortHaiCodes / compareHaiCode（理牌の順）、数値は compareNumbers で並べる",
        },
      ],
    },
  },
  {
    // アプリ（apps/mobile）とアプリが読む共有コード（packages/features・core）は
    // Static Hermes で動く。Hermes には web（ブラウザ・Node）にある一部の新しい
    // 組み込みが無く、呼ぶと「undefined is not a function」で画面ごと落ちる。型も
    // web 側のテストも通るので、実機で開くまで気づけない（2026-10 に練習一覧の
    // toSorted で全員が落ちる状態になった）。Hermes 250829098.0.17 で無いことを
    // 確かめたものをここに並べる（toReversed・toSpliced・with・findLast は有る）。
    // no-restricted-syntax ではなくこの規則にするのは、上の比較関数の禁止と
    // 同じ規則を同じファイルに重ねると、後の設定が前の設定を置き換えるため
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
  {
    // CommonJS で書かれた設定ファイル（postcss・Metro・Babel 等）。`module` /
    // `require` を未定義扱いにしない
    files: [
      "apps/web/*.config.js",
      "apps/mobile/*.config.js",
      "apps/mobile/index.js",
    ],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        module: "readonly",
        require: "readonly",
        __dirname: "readonly",
      },
    },
  },
  {
    ignores: [
      "apps/web/.next/**",
      "apps/mobile/.expo/**",
      // supabase start が生成する作業ディレクトリ（バンドル済みの edge runtime を含む）
      "**/supabase/.temp/**",
      "**/dist/**",
      "**/node_modules/**",
    ],
  },
];
