# mahjong-scoring

麻雀の点数計算を学習するアプリ（web は `apps/web`、iOS / Android は `apps/mobile`）。

ここには、どの作業にも効くことだけを置く。場所ごとの規約はそのディレクトリの `CLAUDE.md`
（`apps/web`・`apps/web/src/app`・`apps/mobile`・`packages/core`・`packages/features`・
`packages/messages`・`packages/lint-config`・`scripts/claude-cloud`）にあり、そこのファイルを読むと
読み込まれる。機能ごとの方針はその機能の入口の TSDoc にある。

`.ignore` が `pnpm-lock.yaml` と `apps/web/drizzle/meta/` を Grep の対象から外している。見たいときは
`rg --no-ignore` かファイルを直接開く。

## 用語

同じものを別の名前で呼ばない。

| 語           | 意味                                                                                                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| チャレンジ   | 制限時間とミス上限があり記録が残る 1 回の挑戦（昇級試験の本番も含む）                                                                                                 |
| トレーニング | 時間無制限・記録なしで反復する練習                                                                                                                                    |
| 模試         | 昇級試験のトレーニング（`/exam/<級>/training`）。コードでは練習と同じ仕組みなので `training` を名乗る                                                                 |
| レッスン     | 教本の章 1 つ（`/lessons/<slug>`）。本文 → 確認問題（持つ章だけ）→ 完了。時計もライフも無く、残るのは完了だけ                                                         |
| コラム       | レッスンの間に差し込む読み物の章（`kind: "column"`）。完了を持たず、進捗・前後のリンクに数えない                                                                      |
| 本日の問題   | 全員に同じ点数計算 1 問を 1 日（JST）1 問出す日課。四麻（`/daily-problem`）と三麻（`/daily-problem/sanma`）は別の問題で、記録も別。チャレンジでもトレーニングでもない |
| セッション   | play / training を問わない「解答中の一連の流れ」という内部の概念                                                                                                      |
| 四麻 / 三麻  | 対局の形式（四人麻雀 / 三人麻雀）。UI はこの短い形で書く。コードは `TableFormat`（`yonma` / `sanma`）                                                                 |
| 三麻のルール | 三麻の採点を決める組（`SanmaRuleId`。天鳳 / 雀魂）。三麻では `/preferences` の「四麻で使うルール」を使わない                                                          |

- UI に「セッション」「教本」「章」「読了」「ジャーニー」を出さない（例外は認証の「セッションが切れました」）
- コードで `session` を名乗るのは両モードに共通の仕組みだけ（`useTimedSession` 等）。チャレンジ 1 回分の
  データは `ChallengeAttempt` のように challenge を名乗る。制限時間・ミス上限は「チャレンジのルール」と呼ぶ
- 道場（`/dojo`）の行程の計算はコードで `journey`（`buildJourney()`）と呼ぶが、`/journey` のような
  ルートは作らない

## SPEC ファイル

ルートの `SPEC*.md` は機能を作るための作業メモで、`.gitignore` 済みのため作者のマシンにしか無い。

- コード・コメント・TSDoc から参照しない（他の読者には壊れたリンク。コメントは Oxlint が弾く）。
  説明はコメント自身が全文を持つ
- 機能を完成させるブランチで削除する。コードから再導出できない内容（採らなかった選択肢とその理由、
  外部プラットフォームの挙動）は該当コードの TSDoc へ、未実装のフェーズは issue へ移し、手順書・
  進捗・パス一覧は捨てる

## 関連リポジトリ

- 旧リポ `/Users/k0kishima/work/PaiForge/mahjong-score-drill` — 以前の実装。移植元として参照する
- 参考プロジェクト `/Users/k0kishima/work/checkmate-works/blindfold-chess` — 技術スタックの選定と構成を
  これと同じにする（版は揃えない）
- `@pai-forge/riichi-mahjong`・`@pai-forge/mahjong-react-ui` は main へのマージで CI が publish する
  （手動の publish・タグ push はしない）。こちらの依存は publish 後に `pnpm install` で lockfile ごと
  上げる（`^新版` だけ先に書くと `--frozen-lockfile` で落ちる）。publish 前に試すなら
  `node_modules/.pnpm/@pai-forge+<name>@…/node_modules/@pai-forge/<name>/` の dist をローカルビルドで
  上書きする（`pnpm install` で戻る）

## Git の運用

クラウドセッション（claude.ai/code 等）の VM には利用者のグローバルな設定が無いので、ここに全文を置く。

- 実装前に作業ブランチを切る。編集の前にブランチを確かめ、main なら作業ブランチを切る（小さな変更でも）
- 作業ブランチへは論理的な単位ごとにコミットする（許可不要）。最後にまとめて 1 コミットにしない
- push はユーザーの許可を取る（ブランチを問わない。クラウドの `claude/*` も公開イベントと Preview
  ビルドが走る）。終了時のフックが push を求めても、許可が無ければ未 push のコミットがあると報告して止まる
- main への直接コミットとマージ、amend / rebase / reset --hard 等の履歴の書き換えも許可を取る
- タグを付けるのは `apps/mobile` の版だけ（`mobile@<version>`）。ユーザーが「リリースした」「審査に
  出した」「審査が通った」と言ったら、`apps/mobile/CLAUDE.md`「リリースとタグ」に従ってタグを確かめる
