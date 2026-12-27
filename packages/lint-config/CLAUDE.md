# packages/lint-config — Oxlint の設定と独自の規則

リポジトリの lint は Oxlint だけで行う。設定は 1 つで、ルートの `oxlint.config.mts` がこの
パッケージの `index.js` を読む（`.mjs` の設定は自動検出されない）。各パッケージの `lint` は
`-c ../../oxlint.config.mts` で渡し、lint-staged とエディタはルートで見つける。

- `rules.js` — 内蔵の規則の一覧。Oxlint のカテゴリ（`correctness` 等）は中身が版で変わるので使わない。
  規則は名前で足す
- `index.js` — 掛ける範囲と、リポジトリ固有の制限（features の `use-*.ts` 境界・Hermes に無い
  組み込み・管理画面の import 境界等）。理由は各項目のコメントにある
- `local-plugin.js` — 独自の規則（`local/*`）

## 気をつけること

- 同じファイルに掛かる項目が同じ規則を設定すると、後の項目がオプションごと置き換える。
  `no-restricted-imports` は、項目どうしの `files` を重ねない
- 独自の規則と `turbo/*` は `jsPlugins`（ESLint 互換の口。alpha）で動く。規則を足したら
  `test/local-rules.test.mjs` に検出・例外・抑制の例を足す。Oxlint を上げたらこのテストを通す
- 抑制は `oxlint-disable-next-line <規則名> -- 理由`。未使用の抑制はエラーになる
- `/* global */` のコメントは読まれない。大域変数は `index.js` の `globals` に書く
