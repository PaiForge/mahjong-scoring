import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * 全ページに付ける Content-Security-Policy
 *
 * 描画に影響しない 3 つの指令だけを置く。
 *
 * - `frame-ancestors 'none'` — 他サイトの枠に入れさせない（`X-Frame-Options:
 *   DENY` と同じ意味。CSP を解釈するブラウザはこちらを優先する）
 * - `base-uri 'self'` — 差し込まれた `<base>` で相対 URL の向き先を変えさせない
 * - `object-src 'none'` — `<object>` / `<embed>` は使っていない
 *
 * @design スクリプトを絞る指令（`script-src` 等）は入れない
 *
 * インラインスクリプトを許さない CSP は nonce が要り、nonce は要求ごとに変わる
 * ので全ページが動的レンダリングになる。トップの LP を静的に保つ設計と両立
 * しないため採らない。`form-action` も入れていない — Stripe Checkout と OAuth へは
 * Server Action の後のリダイレクトで遷移しており、ブラウザによってはフォーム
 * 送信後のリダイレクト先にも `form-action` を当てる。入れるなら、その 2 つの
 * 遷移を主要なブラウザで確かめてからにする。
 */
const contentSecurityPolicy = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // ブラウザに HTTPS での接続を覚えさせる。Vercel が既定で付ける値と同じものを
  // 明示し、配信元を変えても落ちないようにする。http で開く手元の開発環境では
  // ブラウザがこのヘッダを無視する
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

type RemotePattern = NonNullable<
  NonNullable<NextConfig["images"]>["remotePatterns"]
>[number];

/**
 * Supabase Storage（アバター）の画像ホスト
 *
 * `*.supabase.co` のようなワイルドカードにはしない。Supabase の公開ストレージは
 * どのプロジェクトも `/storage/v1/object/public/**` という同じパス構造を持つため、
 * サブドメインをワイルドカードにすると「第三者が作った任意の Supabase
 * プロジェクトの画像を、このサイトの /_next/image 経由で取得・変換・配信する」
 * ことまで許してしまう。画像最適化の CPU・帯域・関数実行時間を他人のコンテンツに
 * 使われ、自ドメインが第三者コンテンツの配信元にもなる。
 *
 * 自プロジェクトのホストは NEXT_PUBLIC_SUPABASE_URL から導く。プロジェクト参照を
 * ここに直書きすると環境ごとに食い違うため。ローカル開発の
 * http://127.0.0.1:56321 も同じ 1 本で賄える。
 *
 * パスも avatars バケットの `<userId>/avatar.webp`（/api/profile/avatar が
 * WebP に正規化して書く唯一のオブジェクト）に絞る。バケット内のそれ以外の
 * オブジェクト（書き込みをサーバに限定する前に直接置かれ得たもの）を
 * 画像最適化のデコーダに渡さないため。ネイティブ広告の画像
 * （ad-creatives バケット）も同じく、/api/admin/ads/image が WebP に
 * 正規化して書く `<uuid>.webp` だけを通す。
 *
 * 未設定・不正値なら Supabase のパターンを足さない（アバターが表示されなくなるが、
 * 任意のホストを開けるよりよい）。この変数は getSupabasePublicEnv() が未設定時に
 * 例外を投げる必須変数なので、実際には設定されている前提でよい。
 */
function supabaseImagePatterns(): RemotePattern[] {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return [];

  try {
    const { protocol, hostname, port } = new URL(raw);
    const pattern = (pathname: string): RemotePattern => ({
      protocol: protocol === "http:" ? "http" : "https",
      hostname,
      ...(port ? { port } : {}),
      pathname,
    });
    return [
      pattern("/storage/v1/object/public/avatars/*/avatar.webp"),
      pattern("/storage/v1/object/public/ad-creatives/*.webp"),
    ];
  } catch {
    return [];
  }
}

/**
 * 配信中のビルドを識別する ID
 * ビルドID
 *
 * Vercel のデプロイ ID（無ければコミット SHA）をクライアントとサーバーの両方の
 * バンドルに焼き込む。開いたままのタブが `/api/version` の値と自分の値を比べ、
 * 違っていればデプロイ後の新版へ乗り換える（`app/_components/app-version-watcher.tsx`）。
 *
 * Next の `buildId` を使わないのは、クライアントから読む公式の手段が無いため。
 * ローカルのビルドでは undefined になり、監視は何もしない（デプロイが無い環境で
 * 偽の不一致を作らないため）。手元で試すときは
 * `VERCEL_GIT_COMMIT_SHA=<任意の値> pnpm build` のように与える。
 */
const appBuildId =
  process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 応答に `X-Powered-By: Next.js` を付けない（利用者にもクローラにも要らない情報）
  poweredByHeader: false,
  env: appBuildId === undefined ? {} : { NEXT_PUBLIC_BUILD_ID: appBuildId },
  // next dev による AGENTS.md / CLAUDE.md の自動生成を無効化する。
  // AI 向けの規約は手で書いた CLAUDE.md（ルートと各ディレクトリ）を正とするため。
  agentRules: false,
  experimental: {
    // セキュリティ勧告の対象になった版を使っているときだけ、コーディング
    // エージェントに更新を促す（安定版への追従や Future Defaults は促さない）
    agentUpgrade: "security",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      ...supabaseImagePatterns(),
    ],
  },
  transpilePackages: [
    "@mahjong-scoring/core",
    "@mahjong-scoring/features",
    "@pai-forge/riichi-mahjong",
    "@pai-forge/mahjong-react-ui",
  ],
  turbopack: {
    resolveAlias: {
      "react-native": "./src/shims/react-native.ts",
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // 牌画像（`public/tiles/*.webp`）をブラウザに 1 日持たせる。Vercel の既定
      // （`max-age=0, must-revalidate`）だと開くたびに再検証の往復を待ち、その間
      // 牌が枠だけ（白と同じ見た目）で出る。ファイル名に版を含まないため
      // `immutable` にはしない。パッケージの更新で絵が変わっても、古い絵は
      // 最長 1 日 + 再検証中の 1 週間で入れ替わる
      {
        source: "/tiles/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // 段級位一覧（/dojo/ranks）は道場（/dojo）の「黒帯への道」に吸収した
      // （2026-10）。sitemap に載っていた URL なので恒久リダイレクトで受ける。
      // 級の詳細（/dojo/ranks/<slug>）はそのまま
      {
        source: "/dojo/ranks",
        destination: "/dojo",
        permanent: true,
      },
      // 和了形の点数計算の体験（/try）は、符の計算の体験（/try/mentsu-fu）と
      // 階層を揃えて /try/agari-score に移した（2026-10）。sitemap に載っていた
      // URL なので恒久リダイレクトで受ける
      {
        source: "/try",
        destination: "/try/agari-score",
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
