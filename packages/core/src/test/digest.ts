/**
 * 出題の列を 1 つの値に畳む（cyrb53。53bit の非暗号ハッシュ）
 * 出題ダイジェスト
 *
 * 出題が変わっていないことを、seed を固定した大量の出題で確かめるテストが使う。
 * core は Node の型を持たない（アプリでも動くパッケージ）ので、`node:crypto` を
 * 使わずここで畳む。偶然の一致を見分けるだけなので強度は要らない。
 *
 * このモジュールはテスト専用。
 */
export function digest(values: readonly unknown[]): string {
  const text = JSON.stringify(values.map((value) => value ?? null));
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${text.length}:${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)}`;
}
