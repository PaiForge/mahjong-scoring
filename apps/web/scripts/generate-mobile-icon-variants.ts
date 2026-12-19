/**
 * iOS のホーム画面のダーク用・ティント用アイコンを `public/logo.png` から生成する。
 *
 * - `apps/mobile/assets/icon-dark.png` … 透過の地に、明るさを落とした牌。地は iOS が
 *   ダークの暗い地を敷く（Expo はダーク用だけ透過を残す）
 * - `apps/mobile/assets/icon-tinted.png` … 黒の地にグレースケールの牌。iOS は明るさを
 *   色の濃さとして使って塗る。Expo はティント用の透過を白で塗るので、黒で埋めておく
 *
 * ライト用の `apps/mobile/assets/icon.png`（緑の地に牌）は手で作った画像で、この
 * スクリプトは読むだけ。牌の位置と大きさは、そこに描かれた牌の外接矩形に合わせる —
 * 外観を切り替えたときにホーム画面で牌が動かないように。
 *
 * ロゴかライト用のアイコンを差し替えたら再実行すること:
 *   pnpm --filter web icons:mobile-variants
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

/**
 * ダーク用の牌の明るさ。web のロゴの `dark:brightness-[.85]`（`BrandLogo`）と同じ値。
 * 牌の白い面がダークの地で浮かない程度に落とし、若葉の黄が濁る手前で止める。
 */
const DARK_BRIGHTNESS = 0.85;

/** ライト用のアイコンの地色（`icon.png` の緑。Android の `adaptiveIcon.backgroundColor` と同じ） */
const LIGHT_ICON_BACKGROUND = [0, 144, 74] as const;

/**
 * 地色からこの距離（RGB のユークリッド距離）より離れた画素を牌とみなす。
 * 牌の緑の小口は地より暗く、距離が 60 を超えるのでこの値で牌に含まれる。
 */
const BACKGROUND_DISTANCE = 60;

const ICON_SIZE = 1024;

interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly width: number;
}

async function boundingBox(
  path: string,
  isForeground: (r: number, g: number, b: number, a: number) => boolean,
): Promise<Box> {
  const { data, info } = await sharp(path)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let x0 = info.width;
  let y0 = info.height;
  let x1 = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4;
      if (isForeground(data[i], data[i + 1], data[i + 2], data[i + 3])) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
      }
    }
  }
  return { x0, y0, width: x1 - x0 + 1 };
}

async function main(): Promise<void> {
  const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const logoPath = join(webRoot, "public/logo.png");
  const assets = join(webRoot, "../mobile/assets");

  const [r0, g0, b0] = LIGHT_ICON_BACKGROUND;
  const iconBox = await boundingBox(
    join(assets, "icon.png"),
    (r, g, b) => Math.hypot(r - r0, g - g0, b - b0) > BACKGROUND_DISTANCE,
  );
  const logoBox = await boundingBox(logoPath, (_r, _g, _b, a) => a > 128);
  const { width: logoSize } = await sharp(logoPath).metadata();

  const scale = iconBox.width / logoBox.width;
  const size = Math.round(logoSize * scale);
  const tile = await sharp(logoPath)
    .resize(size, size, { kernel: "lanczos3" })
    .png()
    .toBuffer();
  const placed = await sharp({
    create: {
      width: ICON_SIZE,
      height: ICON_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: tile,
        left: Math.round(iconBox.x0 - logoBox.x0 * scale),
        top: Math.round(iconBox.y0 - logoBox.y0 * scale),
      },
    ])
    .png()
    .toBuffer();

  const outputs: readonly [string, Buffer][] = [
    [
      join(assets, "icon-dark.png"),
      await sharp(placed)
        .linear(
          [DARK_BRIGHTNESS, DARK_BRIGHTNESS, DARK_BRIGHTNESS, 1],
          [0, 0, 0, 0],
        )
        .png()
        .toBuffer(),
    ],
    [
      join(assets, "icon-tinted.png"),
      await sharp(placed)
        .grayscale()
        .flatten({ background: "#000000" })
        .png()
        .toBuffer(),
    ],
  ];

  for (const [dest, data] of outputs) {
    await sharp(data).toFile(dest);
    console.log(`generated ${dest} (${data.length} bytes)`);
  }
}

main().catch((err) => {
  console.error("Icon generation failed:", err);
  process.exit(1);
});
