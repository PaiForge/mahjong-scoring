---
name: mobile-verification
description: アプリ（apps/mobile）の画面や動きを変えたあと、iOS シミュレーターの Release ビルドと Maestro で確かめる手順（sim:release、Maestro のフローと testID、英語の画面、Android エミュレーター、JS だけの差し替え、dev seed のユーザー、本番の接続先で作ったビルドの扱い）。「アプリで確かめて」「シミュレーターで見て」「Maestro のフローを流して / 足して」「Android でも見て」等で使う。TestFlight への提出は ship-to-testflight。
---

# アプリを確かめる

パスは `apps/mobile/` からの相対（`README.md`・`scripts/`・`.maestro/` はどれも `apps/mobile/` の下）。

- **見た目と動きは iOS シミュレーターの Release ビルドで確かめる。** web 版
  （react-native-web）は画面の構成を見るためのもので、ネイティブでだけ壊れるもの
  （`crypto.randomUUID` の不在・`measureLayout` の引数等）を通してしまう
- ビルドは `pnpm --filter @mahjong-scoring/mobile sim:release`（`scripts/sim-release.sh`）。
  Xcode は `xcode-select` のものでよい（起動直後に落ちたときの見方は `README.md`「使う Xcode」）。
  手元の Supabase（`:56321`）と web（`:3200`）に向けるので、シードユーザーでログインから
  記録まで確かめられ、本番には触れない。手でやると落とす工程を含む: Metro の変換
  キャッシュを捨てる（`EXPO_PUBLIC_*` はキャッシュのキーに入らず、前回の接続先が
  そのまま焼き込まれる）、焼き込まれた接続先の検査、`expo run:ios` が書き換える
  `package.json` の復元
- 操作と撮影は Maestro（`.maestro/`）。`pnpm --filter @mahjong-scoring/mobile maestro <flow>`
  でシミュレーターを名前で引いて流し、撮った画面のパスを出す（`MAESTRO_OUTPUT_DIR` で
  出力先を指定する）。撮った PNG は Read で開いて見る。画面を変えたら該当のフローを
  流し、無ければ足す。既存のフローの一覧と各フローが確かめることは `.maestro/README.md`
- アプリは端末の言語で表示を変えるので、`maestro.sh` はフローを流す前にシミュレーターの言語を
  `MAESTRO_LOCALE`（既定 `ja`）に合わせる。既存のフローは日本語の文言で要素を待つので既定のまま流し、
  英語の画面は `MAESTRO_LOCALE=en` で英語のフローを流す
- 外観（ライト / ダーク）は設定の既定（システムに合わせる）では OS に従うので、`maestro.sh` はシミュレーターの外観を
  `MAESTRO_APPEARANCE`（`light` / `dark`。既定 `light`。再起動は要らない）に合わせる。色を変えたら
  `MAESTRO_APPEARANCE=dark` で `appearance`（主な画面とシートを撮る）と変えた画面のフローを流し、
  既定のライトの回と PNG を並べて見る。どのフローも外観だけ変えて流せる
- フローで要素を押すときは `testID` で引く（文字は辞書で変わり、座標は端末で変わる）。
  押す部品に印が無ければ `testID` を足す。OS 標準の戻る（`<`）には testID が無いので、フローで
  戻るときは `.maestro/_back.yaml` の部品を `runFlow` で使う（自前のヘッダーのボタンは
  `screen-back`・`screen-close`・`header-help`・`sheet-close` 等の testID を持つ）。見えることの確認（assert）は辞書の文言でよい。
  その代わり文言を変えるとフローが落ちるので、辞書の文言を変えたら `.maestro/` をその文言で grep する
  （「次にやること」はほぼ全フローの起動待ちに使っている）。
  ただし `LinkRow` のように行全体が 1 つのアクセシビリティ要素にまとまる部品の中の文字
  （「固定」のチップ等）は単体では見つからないので `".*固定.*"` の正規表現で引く。広告の行は
  `accessibilityLabel` が「広告、<題名>、<説明>」なので `"広告、.*"`（画面の「PR」では引けない）。
  段落の中のリンク（入れ子の `Text`）も段落全体が 1 要素で、リンクだけを押せない
- Android はエミュレーターの Release ビルドで確かめる（`android/` は gitignore 済みで
  `npx expo run:android --variant release --no-bundler` が生成する。`expo run:*` は package.json を
  書き換えるので前後で退避・復元する）。Maestro は `maestro --device emulator-5554 test <flow>`
  （`scripts/maestro.sh` は iOS 専用）。Release は平文 HTTP を通さずローカルの Supabase に
  ログインできない（「通信できませんでした」）ので、ログインが要る確認は iOS で行い、Android は
  ゲストで同じ構造を確かめる。起動直後の `openLink` は捨てられるので `launchApp` の後に画面の文言を
  待ってから開く。`hideKeyboard` は複数行の入力欄で効かない（return が改行）ので見出し等を押して閉じる。
  iOS の反復は `sim:release` を毎回回さず、`expo export:embed --platform ios --dev false
--bundle-output "$APP/main.jsbundle" --assets-dest "$APP"`（`APP` は `simctl get_app_container`）で
  JS だけ差し替えられる（`EXPO_PUBLIC_*` と metro-cache の削除は `sim-release.sh` と同じにする）
- `launchApp` の `clearState` の直後には `- runFlow: _skip-onboarding.yaml` を置く。`clearState` は
  端末の「紹介を見終えた」記録も消し、ゲストの起動ではタブの代わりに初回の紹介が出る
- 状態の用意は web の dev seed（`apps/web/CLAUDE.md`「管理者ロールと開発用シード」）。
  ゲストは `launchApp` の `clearState`、ユーザー名未設定は `ivan@`、記録が残る人は `bob@` 等
- 本番の接続先（EAS の `production` 環境の値）でビルドしたときは、登録・ログイン・記録を
  試さない。画面の表示を見るまで。ビルドしたら `strings <app>/main.jsbundle` で接続先を
  確かめてから操作する（`sim-release.sh` がローカル向けに行うのと同じ検査）
- TestFlight はスキル `ship-to-testflight`（`scripts/testflight.sh` で投入し、`testflight-status.sh` で
  見届ける）。EAS 側の設定は `README.md` の「TestFlight に出す」
