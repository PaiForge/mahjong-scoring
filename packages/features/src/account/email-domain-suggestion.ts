/**
 * 打ち間違いを拾う大手のメールのドメイン（よく使われる順）
 *
 * 入力したドメインから 1 文字の違いで複数に届くときは、前にあるものを候補にする。
 * 小さなプロバイダを足すと、無関係の実在のドメインにまで候補が出るので、大手だけを置く。
 */
const SUGGESTED_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "yahoo.co.jp",
  "docomo.ne.jp",
  "ezweb.ne.jp",
  "softbank.ne.jp",
  "hotmail.co.jp",
  "outlook.jp",
  "live.com",
  "aol.com",
  "hotmail.es",
  "yahoo.es",
  "outlook.es",
  "yahoo.com.br",
  "hotmail.com.br",
  "outlook.com.br",
  "proton.me",
  "protonmail.com",
] as const;

/**
 * 候補のドメインから 1 文字の違いにある、実在のメールのドメイン
 *
 * 入力のとおりに受け取り、直さない。`ymail.com`（Yahoo）と `mail.com` は
 * `gmail.com` から 1 文字、`me.com`・`mac.com` は Apple のもの。
 */
const OTHER_REAL_DOMAINS: ReadonlySet<string> = new Set([
  "ymail.com",
  "mail.com",
  "gmx.com",
  "gmx.net",
  "gmx.de",
  "me.com",
  "mac.com",
  "msn.com",
  "live.jp",
  "live.co.uk",
  "googlemail.com",
  "pm.me",
  "i.softbank.jp",
  "au.com",
  "uol.com.br",
  "bol.com.br",
]);

const suggestedDomainSet: ReadonlySet<string> = new Set(SUGGESTED_DOMAINS);

/**
 * 挿入・削除・置換・隣り合う 2 文字の入れ替えを 1 回と数える編集距離
 * （optimal string alignment）。入れ替えを 1 回と数えるのは、`gmial.com` が
 * 指の 1 回の滑りで、2 回の打ち間違いではないため。
 */
function editDistance(a: string, b: string): number {
  const cols = b.length + 1;
  const d: number[] = [];
  const at = (i: number, j: number): number => d[i * cols + j] ?? 0;
  for (let i = 0; i <= a.length; i++) {
    for (let j = 0; j <= b.length; j++) {
      if (i === 0 || j === 0) {
        d[i * cols + j] = i + j;
        continue;
      }
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        at(i - 1, j) + 1,
        at(i, j - 1) + 1,
        at(i - 1, j - 1) + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1);
      }
      d[i * cols + j] = best;
    }
  }
  return at(a.length, b.length);
}

/**
 * ドメインを直したメールアドレス。大手のメールのドメインの打ち間違いに見える
 * とき（`gnail.com`・`gmail.con`・`gmial.com`・`yahoo.co.pj`）だけ返し、それ以外は
 * undefined
 * メールドメインの打ち間違いの候補
 *
 * 直すのは 1 文字の違いだけで、行き先は `SUGGESTED_DOMAINS` に限る。候補は
 * めったに出ず、出ればほぼ当たる。@ より前の打ち間違いはこの方法では拾えない
 * （確認コードの画面が、送ったアドレスを目立たせて出すのはそのため）。
 * @ より前は入力のとおりに返す。ドメインは大文字小文字を区別しない。
 */
export function suggestEmailDomain(email: string): string | undefined {
  const trimmed = email.trim();
  const at = trimmed.lastIndexOf("@");
  if (at <= 0 || at === trimmed.length - 1) return undefined;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1).toLowerCase();
  if (OTHER_REAL_DOMAINS.has(domain) || suggestedDomainSet.has(domain))
    return undefined;
  const match = SUGGESTED_DOMAINS.find(
    (known) => editDistance(domain, known) === 1,
  );
  return match === undefined ? undefined : `${local}@${match}`;
}
