---
name: mutation-testing
description: このリポジトリで @mizchi/mutator のミューテーションテストを回す・結果を読む・生存ミュータントを潰す・等価ミュータントを受け入れるときの規則（対象範囲、RuntimeError の偽の検出、キャッシュ無しの測り方、統計的テストの揺れ）。「ミューテーションテストを回して」「mutator のスコアを見て」「生存ミュータントを潰して」「テストの検出力を測って」等で使う。mutator の CLI そのものの使い方は mutator が配るスキル（`pnpm exec mutator init-skill`）。
---

# ミューテーションテスト

`@mizchi/mutator` でテストの検出力を実測する。設定の細部（除外するファイル・版の固定・
閾値を置かない理由）は `packages/{core,features}/mutator.config.ts` のコメントが正本。

- **カバレッジは「実行されたか」しか数えない。** その行を壊したときにテストが落ちるかは分からない。
  実装を機械的に書き換え、テストが落ちるか（Killed）通ってしまうか（Survived）で検出力を直接測る。
  ただしミュータントは規則（演算子・比較・真偽値などの置換）で作るので、スコアが高くても十分の証明にはならない
- **対象は `packages/core` と `packages/features`（`use-*.ts` を除く）だけ。** core は IO もモックも無い
  ドメインロジック、features の `use-*.ts` 以外は純粋だと lint が保証している層。web / mobile は
  モック主体（web は jsdom）で再実行が重く、モックに対するテストは殺しても品質の証拠になりにくい。
  messages は辞書とその監査で、書き換える対象のロジックがほぼ無い
- **`pnpm test`・turbo・CI に載せず、閾値で落とさない。** 等価ミュータント（書き換えても観測できる
  振る舞いが変わらないもの）があるので 100% は原理的に目標にならず、リファクタリングの指標として
  手元で読む。`pnpm test` は issue solver とクラウドセッションの品質ゲートなので、分単位の処理と
  実行ごとに揺れる結果を入れない
- **コマンド**: 全件は `pnpm mutation`（2 パッケージを順に実行。全体を見渡す用で、RuntimeError の
  件数は信頼できない — 下記）。パッケージ単位・差分だけなら
  `pnpm --filter @mahjong-scoring/core mutation --since main`（フラグは mutator にそのまま渡る）。
  レポートは `packages/<name>/.mutator/report/index.html` と `mutation.json`（`.mutator/` は Git 管理外）
- **RuntimeError は偽の検出を含む。閉じたと数えるのは Killed だけ。** mutator は 1 つの Vitest の
  インスタンスでミュータントを順に走らせ、前の回で読み込みに失敗したテストファイルを後続の回にも
  数えるので、テストが全部通るミュータントが RuntimeError と報告されることがある（features では
  手で書き換えてテストが全部通るものが、core では単独で回すと Survived になるものが RuntimeError に
  なっていたのを確かめた。仕組みと設定で避けられない理由は `packages/features/mutator.config.ts` の
  コメント）。範囲が広いほど起きやすく、全件の実行で最も多い。Killed・Survived と報告されたものは
  この影響を受けない（偽になるのは Survived が RuntimeError に化ける向きだけ）。テストを足して
  「潰せた」と数えるのも Killed になったものだけで、RuntimeError・Timeout に変わっただけのものは数えない
- **未検出の一覧と「潰せた」の判定は、キャッシュ無し・ディレクトリ単位の実行から取る。**
  パッケージのディレクトリで `.mutator/` を消し（前の実行の結果を再利用するので、偽の RuntimeError も
  引き継がれる）、`pnpm exec mutator --include 'src/<dir>/**/*.ts'` で回す。glob は `**/*.ts` まで
  書く（`src/<dir>/**` はディレクトリに当たって EISDIR で落ちる）。`--include` は設定の `include` を
  置き換え、`exclude` は設定のものが残る。`--reporter` も設定の `reporters` を置き換える。絞っても
  RuntimeError は残りうる（core では 3 ファイルに絞っても出た）。真偽を確かめるときは `.mutator/` を
  消してから `--only <key>` で 1 件ずつ回し直す（複数の `--only` を同じ実行に並べると、同じことが起きうる）
- **core の全件は 10 分ほど掛かり、結果が実行ごとに揺れうる。** 出題ジェネレータの統計的テスト
  （シードなしの乱数で数百〜数万回回す）だけが殺すミュータントは、生死が標本に依るため。
  見つけたら、乱数を注入したシード付きの決定的なテストを足して閉じる。統計的テストを対象から
  外しても速くならない（生存が増えてかえって遅くなる。実測は `packages/core/mutator.config.ts`）。
  日常は `--since` の差分実行を使う
- **生存ミュータントの読み方**: テスト不足 / 不要なコード / 等価ミュータントのどれか。等価と判断した
  ものだけ、そのパッケージのディレクトリで `pnpm exec mutator accept <key> --reason <text>` を実行して
  `mutator.accepted.json` に記録しコミットする（mutator は cwd をルートにする）。迷うものは受け入れない
- **テストを足すときは呼び出し側から観測できる振る舞いを検証する。** テスト名はミュータント
  （「`>=` を `>` にしたら落ちる」）ではなく振る舞いを表す
- エージェント用の手順書は `pnpm exec mutator init-skill` で手元の `.claude/skills/` に入る（コミットしていない）
