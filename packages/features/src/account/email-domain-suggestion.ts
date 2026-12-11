import {
  createEmailDomainSuggester,
  GLOBAL_PROVIDERS,
  JP_CARRIERS,
  JP_PROVIDERS,
} from "email-domain-suggestion";

/**
 * 打ち間違いを直す先のドメイン（`email-domain-suggestion` のプリセット）
 *
 * 世界の大手（`gmail.com` 等）に、日本のプロバイダ（`yahoo.co.jp` 等）と携帯の
 * キャリア（`docomo.ne.jp`・`ezweb.ne.jp`・`softbank.ne.jp`）を足す。利用者の多くが
 * 日本の人で、携帯のメールで登録する人もいるため。スペイン・ブラジルのプリセットは
 * 選ばない（候補を増やすほど、無関係の実在のドメインに候補が出やすくなる）。
 */
const suggest = createEmailDomainSuggester({
  presets: [GLOBAL_PROVIDERS, JP_PROVIDERS, JP_CARRIERS],
});

/**
 * ドメインを直したメールアドレス。大手のメールのドメインの打ち間違いに見える
 * とき（`gnail.com`・`gmail.con`・`gmial.com`・`yahoo.co.pj`・`docomo.ne.pj`）だけ返し、
 * それ以外は undefined
 * メールドメインの打ち間違いの候補
 *
 * 判定は `email-domain-suggestion` が行う（1 文字の違いだけを直し、候補の 1 文字
 * 違いの実在のドメインは入力のとおりに受け取る）。ここは直す先をどれにするかを
 * 決める唯一の場所。@ より前の打ち間違いはこの方法では拾えない（確認コードの
 * 画面が、送ったアドレスを目立たせて出すのはそのため）。
 */
export function suggestEmailDomain(email: string): string | undefined {
  return suggest(email) ?? undefined;
}
