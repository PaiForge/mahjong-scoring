/* global http, output -- Maestro の runScript が渡す */
// 部品: 手元の web のアプリ向け API で、確認の済んでいない登録を 1 件作る。
// output.unconfirmedEmail に毎回違うアドレスを入れる（パスワードは devpass1）
const email = `verify-code-${Date.now()}@example.local`;
const response = http.post("http://localhost:3200/api/mobile/v1/sign-up", {
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password: "devpass1" }),
});
if (response.status < 200 || response.status >= 300) {
  throw new Error(`sign-up failed: ${response.status} ${response.body}`);
}
output.unconfirmedEmail = email;
