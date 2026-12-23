/**
 * このリポジトリの CLAUDE.md の規約のうち、機械で確かめられるものを規則にしたプラグイン
 *
 * Oxlint が ESLint 互換の口（`jsPlugins`）で読む。この口は alpha で semver の対象外なので、
 * Oxlint の更新で規則が黙って動かなくなりうる。`test/local-rules.test.mjs` が実際の設定で
 * Oxlint を動かし、検出・例外・抑制を規則ごとに確かめる。規則を足したらそこにも例を足す。
 */

/**
 * 作者の手元にしか無い作業メモ（ルートの `SPEC*.md`。`.gitignore` 済み）をコメントから参照させない
 *
 * 他の読者には最初から壊れたリンクで、参照した時点でコメントが自己完結しなくなる。
 * 別リポジトリの文書（`.../extended-mpsz/<SHA>/SPEC.md` のような URL・パスの一部）は対象にしない。
 *
 * @type {import("oxlint/plugins-dev").Rule}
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
 * @type {import("oxlint/plugins-dev").Rule}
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
 * @type {import("oxlint/plugins-dev").Rule}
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
 * @type {import("oxlint/plugins-dev").Rule}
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
 * @type {import("oxlint/plugins-dev").Rule}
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
 * @type {import("oxlint/plugins-dev").Rule}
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
 * @type {import("oxlint/plugins-dev").Rule}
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
 * @type {import("oxlint/plugins-dev").Rule}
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

/**
 * 要素どうしを引き算するだけの比較関数（`(a, b) => a - b`）を `sort` / `toSorted` に渡させない
 *
 * 理由は、規則を掛ける設定（index.js）の側のコメントにある。Oxlint は ESLint の
 * `no-restricted-syntax` を持たないので、独自の規則にする。
 *
 * @type {import("oxlint/plugins-dev").Rule}
 */
const noSubtractionComparator = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      comparator:
        "牌は sortHaiCodes / compareHaiCode（理牌の順）、数値は compareNumbers で並べる",
    },
  },
  create(context) {
    return {
      "CallExpression[callee.property.name=/^(sort|toSorted)$/] > ArrowFunctionExpression[params.length=2][body.type='BinaryExpression'][body.operator='-'][body.left.type='Identifier'][body.right.type='Identifier']"(
        node,
      ) {
        context.report({ node, messageId: "comparator" });
      },
    };
  },
};

export default {
  meta: { name: "@mahjong-scoring/lint-config/local" },
  rules: {
    "no-spec-file-reference": noSpecFileReference,
    "no-hand-written-locale-prefix": noHandWrittenLocalePrefix,
    "no-japanese-in-jsx": noJapaneseInJsx,
    "no-direct-stack-element": noDirectStackElement,
    "no-one-sided-accessibility-prop": noOneSidedAccessibilityProp,
    "no-direct-auth-sign-up": noDirectAuthSignUp,
    "no-window-size": noWindowSize,
    "no-layout-class": noLayoutClass,
    "no-subtraction-comparator": noSubtractionComparator,
  },
};
