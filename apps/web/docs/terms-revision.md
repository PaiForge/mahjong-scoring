# 利用規約の改訂

利用規約（`/terms`）の文面を直すときの手順です。会員ごとに「どの版の規約に、いつ、どう同意したか」を表 `terms_acceptances` に記録しているため、条項の意味を変える改訂では版を上げ、全会員の同意を取り直すか、告知したうえで同意したとみなす必要があります。

## 1. 文面の在処

- 本文は辞書 `packages/messages/src/{ja,en}/terms.json`（`terms` 名前空間）にあります。ページ（`src/app/[locale]/(user)/(public)/terms/page.tsx`）は節の並びとリンクの張り先だけを持ちます
- **全言語を同じ変更で直します。** 日本語だけを直して英語を後回しにすると、言語によって規約の中身が食い違います
- 規約の文面はサービスの実装（退会時に消すもの・残すもの、公開される項目、登録時の同意の確認など）をそのまま書いています。実装を変えたら文面も合わせて直します。収集する情報が変わるならプライバシーポリシー（`privacy.json` と `privacy/page.tsx` の改定日）も直します

## 2. 版を上げるか

版は規約の改定日 `YYYY-MM-DD` そのもので、定数 `CURRENT_TERMS_VERSION`（`src/lib/legal/terms.ts`）の 1 か所にあります。規約ページの改定日の表示も同じ値を読むので、版と改定日は別々に直しません。

| 変更                                                                       | 版       |
| -------------------------------------------------------------------------- | -------- |
| 条項の意味が変わる（利用者の義務・禁止事項・運営者の対応が増える・変わる） | 上げる   |
| 誤字の修正、意味を変えない言い換え、訳の手直し、実装の事実の追記           | 上げない |

版を上げない変更では改定日の表示も動きません。

## 3. 版を上げるときに同じ変更で行うこと

版を上げると、全会員が「現行版の行」を持たなくなります。現行版の行が無い会員は、書き込み経路の安全網（`requireCurrentTermsAcceptance`）でプロフィールの更新とアバターの保存を断られます。そのため、**版を上げる変更には次の (a) か (b) のどちらかを必ず含めます**。どちらも無いまま上げると、全会員が断られ続けます。

### (a) 会員に聞き直す画面を足す

- web とアプリの両方に、新しい版への同意を求める画面を足します。アプリは現行の版を `/me`（アプリ向け API）から読みます
- 既存会員から同意を取り直す API は**まだありません**（いまあるのはユーザー名の登録と同時に記録する経路だけです）。この選択肢を取るときは、その API も同じ変更で足します
- 同意は `explicit` で記録します。画面が表示した版と現行版を照合し、食い違えば読み直しを求めます（`recordTermsAcceptance` と同じ考え方）

### (b) 告知したうえで、同意したとみなす

1. 改訂の内容と効力の発生日を、お知らせ（`/announcements`）で**先に**告知します
2. 新しい版の `deemed` を全会員に入れるマイグレーションを、版を上げる変更と同じ変更に足します（スキーマを変えない SQL だけのマイグレーションは `npx drizzle-kit generate --custom --name=<migration_name>` で作ります）
   - 版はコードの定数から読まず、SQL に文字で書きます（マイグレーションは流した時点の事実の記録で、後で定数を上げても意味が変わらないようにするため）
   - 対象の条件は `drizzle/20261212053527_create_terms_acceptances.sql` と同じにします

```sql
INSERT INTO "terms_acceptances" ("user_id", "terms_version", "platform", "method")
SELECT p."id", '<新しい版>', NULL, 'deemed'
FROM "profiles" p
WHERE p."deleted_at" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "account_deletions" d WHERE d."user_id" = p."id")
ON CONFLICT ("user_id", "terms_version") DO NOTHING;
```

### どちらを選ぶか

- 会員の不利益になる変更、新しい義務を課す変更 → **(a)**
- それ以外 → **(b)**

## 4. 記録の読み方

表 `terms_acceptances` は会員と版の組ごとに 1 行です。

| 列              | 意味                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------- |
| `terms_version` | 同意した規約の版（改定日）                                                                      |
| `method`        | `explicit`: 同意の表示を見てチェックした / `deemed`: 聞かれておらず、利用をもって同意とみなした |
| `platform`      | 記録した場所（`web` / `ios` / `android`）。分からなければ NULL                                  |
| `created_at`    | 記録した日時                                                                                    |

- 「明示的に同意した人」を数えるときは `explicit` の行だけを見ます。記録を始める前からの会員と、同意の表示を持たない古い版のアプリから登録した会員は `deemed` です
- `platform` はアプリの申告（`X-App-Platform`）で、偽れます。権利の判定には使いません
- 退会すると、その会員の行はすべて消えます（`deleteAccountData`）。退会した人の同意の記録は残りません

## 5. 本番へ出した直後の確認

本番のビルドではマイグレーションが先に流れ、新しいコードはその後に出ます。その間（マイグレーションの後・新しいコードが出る前）に古いコードで登録した人は、新しい版の行を持ちません。本番へ出した直後に次の SQL が 0 件であることを確かめます。

```sql
SELECT count(*) FROM profiles p WHERE p.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM account_deletions d WHERE d.user_id = p.id) AND NOT EXISTS (SELECT 1 FROM terms_acceptances t WHERE t.user_id = p.id AND t.terms_version = '<現行版>');
```

1 件以上あれば、3 の (b) と同じ条件の INSERT（`deemed`）で入れます。
