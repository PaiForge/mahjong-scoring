/**
 * Hermes に無い `crypto` の関数を生やす（副作用だけのモジュール）
 *
 * `index.js` がルーターより先に読む。
 * - `crypto.randomUUID` — 問題の生成が使う。理由は `random-uuid-polyfill.ts`
 * - `crypto.getRandomValues`・`crypto.subtle.digest` — Google のログインの PKCE が使う。
 *   理由は `pkce-crypto-polyfill.ts`
 */
import {
  CryptoDigestAlgorithm,
  digest,
  getRandomValues,
  randomUUID,
} from "expo-crypto";

import { installPkceCrypto } from "./pkce-crypto-polyfill";
import { installRandomUUID } from "./random-uuid-polyfill";

installRandomUUID(globalThis, randomUUID);
installPkceCrypto(globalThis, {
  getRandomValues,
  digestSha256: (data) => digest(CryptoDigestAlgorithm.SHA256, data),
});
