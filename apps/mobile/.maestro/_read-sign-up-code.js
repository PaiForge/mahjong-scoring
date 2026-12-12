/* global http, json, output, EMAIL -- Maestro の runScript が渡す */
// 部品: Mailpit（:56324）に届いた最新の確認メールから確認コードを読む。
// 入力: EMAIL（宛先）。出力: output.signUpCode
const query = encodeURIComponent(`to:"${EMAIL}"`);
const search = http.get(
  `http://localhost:56324/api/v1/search?query=${query}&limit=1`,
);
const messages = json(search.body).messages;
if (messages.length === 0) throw new Error(`no email to ${EMAIL}`);
const message = http.get(
  `http://localhost:56324/api/v1/message/${messages[0].ID}`,
);
const code = json(message.body).Text.match(/\b(\d{6,10})\b/);
if (code === null) throw new Error("no code in the email");
output.signUpCode = code[1];
