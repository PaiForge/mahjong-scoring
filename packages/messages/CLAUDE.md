# packages/messages — i18n 辞書

web（next-intl）とモバイル（use-intl。next-intl の土台）が同じ辞書を丸ごと読む。ICU 形式。

- 辞書は `src/ja/<名前空間>.json`（名前空間ごとに 1 ファイル）。`src/ja.ts` が束ねて `messages` として
  公開する。名前空間を足したらそこに 1 行足す（`ja.test.ts` が食い違いを落とす）
- 英語（`src/en.ts`）は完訳の名前空間だけを束ねる。英語で日本語へ fallback しない
- 辞書を web 用とモバイル用に分けない。辞書キーはレジストリと結び付いた契約
  （`practice.practices.<messageKey>`・`<namespace>.variants.<key>`・`ranks.names.<slug>`）
- キーをテンプレートリテラルで組む箇所（``t(`${option}.hint`)`` 等）には、完成形のキーの例を
  コメントに書く。完成形で grep したときにその場所へ着地させるため。足すときも同じにする
