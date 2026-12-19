import { createTranslator } from "use-intl";

/**
 * 日本語の辞書（かその名前空間）を、文字列のキーで引く翻訳関数にする
 * 日本語翻訳関数（テスト用）
 *
 * use-intl の翻訳関数はキーを辞書の型で絞るため、テンプレートリテラルで組んだ
 * キーを渡す features の関数の引数の型に直接は入らない（アプリは辞書の型を
 * 宣言していないので文字列で渡せる）。同じ関数を文字列のキーで呼ぶ形に包み、
 * アプリと同じ ICU の解釈で引く。このモジュールはテスト専用。
 *
 * @param messages - `@mahjong-scoring/messages/ja` の辞書全体か、その名前空間
 */
export function jaTranslatorOf(
  messages: Readonly<Record<string, unknown>>,
): (key: string, values?: Readonly<Record<string, unknown>>) => string {
  const translate = createTranslator({ locale: "ja", messages });
  return (key, values) =>
    String(Reflect.apply(translate, undefined, [key, values]));
}
