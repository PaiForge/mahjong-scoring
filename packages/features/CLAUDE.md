# packages/features — web とモバイルで共有するアプリのロジック

レジストリ・パス・セッションのフック・設定ストア・行程の計算を置く。`exports` は `./*` の
ファイル単位で、消費側は `@mahjong-scoring/features/<path>` で必要なファイルだけを import する
（バレルは作らない）。コーディング規約（TSDoc・命名・Result 型）は
https://raw.githubusercontent.com/PaiForge/docs/0b464878e4e24b6b8c154d90f96e1657e212ddaa/coding-standards.md
（新しいモジュールや TSDoc を書くときに読む）。

- **React・zustand・use-intl に触れてよいのは `use-*.ts` だけ。** それ以外の純粋なモジュールは
  サーバーコンポーネントからも Node のテストからも読める状態に保つ。純粋なモジュールから
  `use-*.ts` を import することも禁止。どちらも Oxlint（`packages/lint-config`）が弾く。
  このため `use-rule-settings-store.ts` のようにフックではなくファクトリ（`createRuleSettingsStore`）
  を export するファイルも `use-` で始まる
- 辞書を引くフックは next-intl ではなく use-intl の `useTranslations` を使う。next-intl の
  クライアント用 `useTranslations` は use-intl のものを包んだだけで、`NextIntlClientProvider` も
  use-intl の Provider なので、web とモバイルの両方で同じに動く（`yaku/use-yaku-options.ts`）。
  use-intl は web・モバイル・features で同じ版にそろえる（版が分かれると Provider のコンテキストが別物になる）
- 設定ストアはファクトリ（`createRuleSettingsStore` 等）で、保存先とハイドレーションガードを
  アプリが渡す。web の実体は `apps/web/src/app/_hooks/use-*-store.ts`（localStorage・`useHydrated`）、
  モバイルは `apps/mobile/src/hooks/use-*-store.ts`（AsyncStorage）。設定の形と既定値
  （`RuleSettings` / `DEFAULT_RULE_SETTINGS`）は `packages/core/src/rules/settings.ts` にある
- web 固有のもの（DOM・Next・next-intl・Tailwind）は置かない。パスは両プラットフォームにある
  遷移先だけ `routes.ts` に置き、一覧の絞り込みやアンカーは web に残す
- アプリ（Static Hermes）でも動くため、`toSorted` / `Object.groupBy` 等の Hermes に無い組み込みは
  Oxlint が弾く（理由と一覧は `packages/lint-config/index.js`）
- アプリ向け API（`/api/mobile/v1/*`）の応答の形は `*/mobile-api.ts` の契約で決める。項目を足すときは
  省略可能にする — ストアに出ている版のアプリが古い形のまま読む
- 練習の種類・バリアント・辞書キーの対応はレジストリ（`practice-menu-types.ts` の
  `PRACTICE_MENU_REGISTRY`）が正。練習を足すときの手順（型やテストが要求する場所と、黙って既定値に
  落ちる場所）は同ファイルの TSDoc。和了形・聴牌形の点数計算（`agari-score` / `tenpai-score`）は
  終わりの無い訓練なのでレジストリに載らず、結果ページも持たない（web は練習一覧のバナー
  `practical-practice-banners.tsx` から参照する）
- 解説から始める 3 問の練習（「◯◯の手を3問練習」。役・合計符・待ちなどの題材別）の決まりは
  `practice/use-yaku-practice.ts` の TSDoc: 入口を出す場所・出さない場所（練習の中では出さない）は
  `YakuPracticeContext`、無料枠の見せ方は `resolvePracticeEntryList`。題材の選び方は
  `practice/yaku-practice.ts` の `PracticeTopic`
- チャレンジの記録・自己ベスト・ランキングは `(menu_type, leaderboard_key, table_format)` の土俵ごとに引く。
  `leaderboard_key` はレジストリの `variants` に列挙したバリアント（設定の無い練習は
  `DEFAULT_VARIANT`）で、URL の `?variant=`・辞書キー（`<namespace>.variants.<key>`）と同じ文字列を
  使う（変換の表を持たない）
  - 練習の設定は列挙したバリアントから 1 つ選ぶ形に限る。チェックボックスの自由な組み合わせは
    作らない（列挙できない設定は土俵に名前を付けて並べることも比較することもできない）
  - ランキングは練習ごとに 1 つ。範囲を選べる練習は完成形を `all`（`ALL_VARIANT`）と名付け、
    それだけを載せる（`rankedVariants`）。範囲を絞った回も自己ベストとマイレコードには残るので、
    `challenge_best_scores` のその行は消さない。絞った範囲の URL・結果ページは「すべて」の
    ランキングに寄せる
  - 読む側は必ず `resolvePracticeVariant()` で正規化する（盤面・保存・結果ページが同じ URL から
    同じ土俵に着地するため）。説明ページの選択 UI は共通の `VariantStartPanel`
  - `table_format`（`TableFormat`）は四麻 / 三麻。読む側は必ずどちらか 1 つに絞る（絞り忘れると
    四麻の画面に三麻の記録が混ざる）。マイレコード・ランキング・公開プロフィール・行程は四麻だけを
    読む。三麻に対応する練習はレジストリの `supportsSanma` で、URL の `?table=`
    （`practice/score/table-param.ts`）を読む側は必ず `practiceSanmaRuleOf()` で正規化する。
    三麻のルール（天鳳 / 雀魂）では土俵を分けず、正解が割れる手を出題から落とす
  - `/preferences` のルール設定（連風牌 4 符・切り上げ満貫等）は端末ローカルで `leaderboard_key` に
    載せない。チャレンジでは設定で正解が割れる手を出題から落とす（`challenge/rule-boundary.ts`）
  - 昇級試験は記録を残さない（`submitExamResult` が合否だけ判定して `user_ranks` に付与し、
    `savePracticeResult` は試験の menuType を入口で弾く）
- レッスンの一覧と順序は `curriculum/registry.ts`、確認問題を持つレッスンは `lessons/registry.ts`。
  slug が練習と同じ文字列の章があるので、`machi-fu` のような slug の grep は練習とレッスンの両方に
  当たる。完了は「取り組んだ」印で、正解の印ではなく取り消しも無い
- 段級位の行程（「次にやること」）は `journey/journey.ts` の `buildJourney()` に一本化し、
  ダッシュボード・道場・登録直後の案内で「次」を別々に決めない。読む順・方針・模試の扱いは同ファイルの
  頭の TSDoc、ホームでの出し分けは `dashboard/guidance.ts` の TSDoc
