import type { ReactNode } from "react";
import type { ColorValue } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import {
  PRACTICE_ICON_DASH,
  PRACTICE_ICONS,
} from "@mahjong-scoring/features/practice/practice-icon";
import type { PracticeIconShape } from "@mahjong-scoring/features/practice/practice-icon";
import type { PracticeMenuType } from "@mahjong-scoring/features/practice-menu-types";

import { useColors } from "../../lib/use-theme";
import { SymbolIcon } from "./symbol-icon";

/**
 * アプリのアイコン集。
 *
 * 行・ヘッダー・タブの記号は OS のもの（`SymbolIcon` = SF Symbols）、盤面とボタンの中は
 * web と同じ線画（react-native-svg）。前者の関数（`ChevronRightIcon`・`HomeIcon` 等）は
 * 呼び出し側の API を変えないまま中身だけ `SymbolIcon` にし、記号を描けないとき用に従来の
 * SVG を `<名前>Svg` の内部関数として `fallback` に渡す。再生・チェック・鍵等は SVG のまま。
 */
interface IconProps {
  readonly size?: number;
  readonly color?: ColorValue;
}

/**
 * 線画アイコンの svg 外殻（web の `icons/OutlineIcon` と同じ 24×24・線幅 2）
 *
 * アイコンの path は web の `(user)/_components/icons/` と同じものを使い、
 * 同じ形を保つ。新しいアイコンはこのファイルに足す。
 */
function Outline({
  size = 20,
  color,
  children,
}: IconProps & { readonly children: ReactNode }) {
  // 既定の色は外観のパレットから引く（引数の既定値では hook を呼べない）
  const colors = useColors();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? colors.surface700}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

/** 塗りのアイコンの外殻 */
function Filled({
  size = 20,
  color,
  viewBox = "0 0 24 24",
  children,
}: IconProps & { readonly viewBox?: string; readonly children: ReactNode }) {
  const colors = useColors();
  return (
    <Svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill={color ?? colors.surface700}
    >
      {children}
    </Svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <Path d="M8 5v14l11-7L8 5z" />
    </Filled>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <Path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
    </Filled>
  );
}

export function InfinityIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M6.5 7.5a4.5 4.5 0 1 0 0 9c2.5 0 4-2.5 5.5-4.5s3-4.5 5.5-4.5a4.5 4.5 0 1 1 0 9c-2.5 0-4-2.5-5.5-4.5S9 7.5 6.5 7.5Z" />
    </Outline>
  );
}

/**
 * 王冠（VIP の印）。path は web の VIP のラベル（`plan-badges.tsx`）と同じ
 */
export function CrownIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <Path d="M2.5 7.5 7.5 11 12 4l4.5 7 5-3.5-2 11.5h-15l-2-11.5Z" />
    </Filled>
  );
}

function ChevronRightIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M9 5l7 7-7 7" />
    </Outline>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="chevronRight"
      size={props.size}
      color={props.color}
      fallback={<ChevronRightIconSvg {...props} />}
    />
  );
}

function HomeIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1" />
    </Outline>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="home"
      size={props.size}
      color={props.color}
      fallback={<HomeIconSvg {...props} />}
    />
  );
}

function DumbbellIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M2 12h1M5 9v6M8 7v10M16 7v10M19 9v6M22 12h-1M8 12h8" />
    </Outline>
  );
}

export function DumbbellIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="practice"
      size={props.size}
      color={props.color}
      fallback={<DumbbellIconSvg {...props} />}
    />
  );
}

function BookIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </Outline>
  );
}

export function BookIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="lessons"
      size={props.size}
      color={props.color}
      fallback={<BookIconSvg {...props} />}
    />
  );
}

function TableIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </Outline>
  );
}

export function TableIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="scoreTable"
      size={props.size}
      color={props.color}
      fallback={<TableIconSvg {...props} />}
    />
  );
}

/** 虫眼鏡（調べる）。web の `MagnifyingGlassIcon` */
export function MagnifyingGlassIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
    </Outline>
  );
}

function SettingsIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <Path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </Outline>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="settings"
      size={props.size}
      color={props.color}
      fallback={<SettingsIconSvg {...props} />}
    />
  );
}

/** 地球儀（言語の行。web には無いアイコンで、Lucide の globe の形） */
function GlobeIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M12 2a10 10 0 100 20 10 10 0 000-20z" />
      <Path d="M12 2a14.5 14.5 0 000 20 14.5 14.5 0 000-20" />
      <Path d="M2 12h20" />
    </Outline>
  );
}

export function GlobeIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="language"
      size={props.size}
      color={props.color}
      fallback={<GlobeIconSvg {...props} />}
    />
  );
}

function UserIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </Outline>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="person"
      size={props.size}
      color={props.color}
      fallback={<UserIconSvg {...props} />}
    />
  );
}

function ChartIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </Outline>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="chart"
      size={props.size}
      color={props.color}
      fallback={<ChartIconSvg {...props} />}
    />
  );
}

/** 星（Pro プラン。web のマイページの `PlanIcon` と同じ path） */
function StarIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    </Outline>
  );
}

export function StarIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="star"
      size={props.size}
      color={props.color}
      fallback={<StarIconSvg {...props} />}
    />
  );
}

/**
 * トロフィー（ランキングでの順位）。web には対応するアイコンが無い（web のナビは
 * ランキングに `ChartIcon` を使うが、マイページでマイレコードの行と並ぶため分ける）。
 * path は Heroicons の trophy
 */
function TrophyIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M16.5 18.75h-9m9 0a3 3 0 0 1 3 3h-15a3 3 0 0 1 3-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 0 1-.982-3.172M9.497 14.25a7.454 7.454 0 0 0 .981-3.172M5.25 4.236c-.982.143-1.954.317-2.916.52A6.003 6.003 0 0 0 7.73 9.728M5.25 4.236V4.5c0 2.108.966 3.99 2.48 5.228M5.25 4.236V2.721C7.456 2.41 9.71 2.25 12 2.25c2.291 0 4.545.16 6.75.47v1.516M7.73 9.728a6.726 6.726 0 0 0 2.748 1.35m8.272-6.842V4.5c0 2.108-.966 3.99-2.48 5.228m2.48-5.492a46.32 46.32 0 0 1 2.916.52 6.003 6.003 0 0 1-5.395 4.972m0 0a6.726 6.726 0 0 1-2.749 1.35m0 0a6.772 6.772 0 0 1-3.044 0" />
    </Outline>
  );
}

export function TrophyIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="trophy"
      size={props.size}
      color={props.color}
      fallback={<TrophyIconSvg {...props} />}
    />
  );
}

function BeltIconSvg(props: IconProps) {
  return (
    <Filled {...props} viewBox="0 0 512 512">
      <Path d="M255.233 61.009c-64.986-.549-141.156 21.77-232.77 86.17-2.124 1.136-2.856 1.77-3.663 2.576-.33 22.087.053 44.195.169 66.287 41.134 25.308 100.629 45.815 141.87 55.242-40.006 54.984-65.757 112.762-84.793 169.274l-1.916 5.685 49.586 43.473 5.185-10.524c29.919-60.708 55.189-122.456 94.832-179.1 7.43 6.226 16.197 11.95 27.217 11.128 5.455-.407 9.59-2.521 12.97-5.264l3.835.158c11.196.46 22.125-.34 32.049-3.79a49.45 49.45 0 0 0 8.133-3.678c42.982 51.203 65.056 121.754 80.294 177.52L392.286 491l57.81-57.041-2.197-5.54c-18.928-47.699-37.653-110.49-75.439-159.839 40.2-10.794 76.734-27.318 108.326-48.125 10.64-7.01 5.245-3.447 12.545-8.617l-1.523-61.74c-4.272-2.654-6.305-3.658-10.121-5.711-51.467-27.684-109.288-67.177-183.198-79.582a274.737 274.737 0 0 0-43.256-3.797zm-.246 17.928c14.062.15 27.542 1.442 40.524 3.62 67.167 11.274 121.501 46.976 172.842 75.005a503.254 503.254 0 0 1-29.192 14.488c-47.152-28.78-98.154-53.407-155.365-61.158-65.292-8.846-138.118 4.926-220.31 58.205a543.237 543.237 0 0 1-23.938-11.77c86.261-59.175 156.057-79.026 215.44-78.39zm-7.904 47.414c11.676.03 23.1.861 34.297 2.379 49.283 6.676 94.541 27.006 137.357 52.07-32.065 12.873-64.881 21.975-98.205 27.137-11.926-13.686-29.01-19.083-45.847-21.202l-6.223-.783-2.678 5.158c-4.595-1.936-9.467-3.954-13.637-5.341-4.337-1.431-8.07-2.662-12.86-2.489-20.419.738-33.221 9.61-39.604 18.715a39.044 39.044 0 0 0-3.79 6.768c-37.4-5.266-75.052-15.524-112.64-31.02 60.545-37.301 114.452-51.519 163.83-51.392zm227.695 47.941l.412 28.092c-32.966 22.502-72.037 40.144-115.548 50.844-8.333-9.135-17.5-17.615-27.637-25.235a61.999 61.999 0 0 0-1.51-3.892c49.566-8.454 97.963-25.23 144.283-49.809zM37.28 176.136c51.963 26.354 104.52 42.826 156.705 50.045.378.937.805 1.83 1.278 2.685a523.56 523.56 0 0 0-22.407 26.557c-43.916-9.01-89.474-24.845-135.705-48.79zm202.655 25.133c6.402.16 12.565 3.704 18.41 6.23-5.139 13.292-8.162 26.81-8.768 40.436l-.197-.114c-10.532-6.134-20.484-12.486-27.77-18.084-6.358-4.884-9.695-9.368-10.482-10.23 4.78-15.415 20.1-18.32 28.807-18.238zm38.837 4.468c13.956 2.53 24.72 7.36 31.807 18.955 5.731 9.378 7.181 16.926 6.49 24.577-.69 7.65-3.859 15.669-8.695 24.521-3.136 5.741-7.719 9.18-14.48 11.531-5.384 1.872-12.125 2.76-19.575 2.858-10.934-27.996-8.57-54.647 4.453-82.442zm-70.921 36.123c8.06 6.246 17.296 12.368 24.832 16.97-52.939 63.648-82.216 134.28-114.86 201.782l-22.718-19.92c23.312-67.678 56.371-135.958 112.746-198.832zm126.796 11.948c49.11 45.588 71.791 117.736 94.38 175.654l-27.58 27.215c-15.266-53.999-37.48-119.539-80.067-169.881a39.932 39.932 0 0 0 2.789-4.377c4.943-9.049 9.026-18.417 10.478-28.611zm-86.236 14.187c.743.416 1.478.812 2.219 1.223.946 6.517 2.485 13.044 4.633 19.568-3.104 2.783-6.077 4.514-5.65 4.483-1.92.143-8.738-3.091-15.14-7.893a436.419 436.419 0 0 1 13.938-17.38z" />
    </Filled>
  );
}

export function BeltIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="dojo"
      size={props.size}
      color={props.color}
      fallback={<BeltIconSvg {...props} />}
    />
  );
}

export function RotateCcwIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <Path d="M3 3v5h5" />
    </Outline>
  );
}

function ChevronLeftIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M15 19l-7-7 7-7" />
    </Outline>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="chevronLeft"
      size={props.size}
      color={props.color}
      fallback={<ChevronLeftIconSvg {...props} />}
    />
  );
}

export function TilesIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M9 6v12m6-12v12M5 18h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </Outline>
  );
}

/**
 * 選択欄（ドロップダウン）アイコン。点数の入力方式の切り替えで select 側を表す
 * （角丸の矩形の中に下向きの山形。web の `DropdownIcon` と同じ path）
 */
export function DropdownIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M4 7a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" />
      <Path d="M9 11l3 3 3-3" />
    </Outline>
  );
}

/**
 * タイルの並び（2×2）アイコン。点数の入力方式の切り替えでタイル側を表す。
 * 面子の `TilesIcon` とは別物 — `TilesIcon` は面子（3 枚の牌）の記号で面子分解の
 * 導線に使っており、点数のタイルに流用すると意味が割れる（web の `GridIcon` と同じ図形）
 */
export function GridIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Rect x="4" y="4" width="7" height="7" rx="1" />
      <Rect x="13" y="4" width="7" height="7" rx="1" />
      <Rect x="4" y="13" width="7" height="7" rx="1" />
      <Rect x="13" y="13" width="7" height="7" rx="1" />
    </Outline>
  );
}

/** 南京錠の本体（施錠・解錠で同じ寸法にする） */
const LOCK_BODY =
  "M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z";

/** 閉じた南京錠（施錠アイコン。「今は触っても動かない」） */
export function LockClosedIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M7 11V7a5 5 0 0 1 10 0v4" />
      <Path d={LOCK_BODY} />
    </Outline>
  );
}

/** 開いた南京錠（解錠アイコン。「今は触ると動く」） */
export function LockOpenIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M7 11V7a5 5 0 0 1 9.9-1" />
      <Path d={LOCK_BODY} />
    </Outline>
  );
}

/** 上向きの山形（並び替えで 1 つ上へ） */
export function ChevronUpIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M5 15l7-7 7 7" />
    </Outline>
  );
}

/** 下向きの山形（並び替えで 1 つ下へ） */
export function ChevronDownIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M19 9l-7 7-7-7" />
    </Outline>
  );
}

/** プレゼント（運営からの付与の通知。web の `GiftIcon`） */
export function GiftIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M21 11.25v8.25a1.5 1.5 0 01-1.5 1.5H5.25a1.5 1.5 0 01-1.5-1.5v-8.25M12 4.875A2.625 2.625 0 109.375 7.5H12m0-2.625V7.5m0-2.625A2.625 2.625 0 1114.625 7.5H12m0 0V21m-8.625-9.75h18c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125h-18c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
    </Outline>
  );
}

/** チェック（完了の印。web の `CheckIcon` = 線幅 2.5） */
export function CheckIcon({ size = 20, color }: IconProps) {
  const colors = useColors();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? colors.surface700}
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M5 13l4 4L19 7" />
    </Svg>
  );
}

/** 下向きの矢印（導出図のつなぎ目。web の `ArrowRightIcon` を縦に積む向き） */
export function ArrowDownIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M12 4v15m0 0l-6-6m6 6l6-6" />
    </Outline>
  );
}

function CloseIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M18 6L6 18M6 6l12 12" />
    </Outline>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="close"
      size={props.size}
      color={props.color}
      fallback={<CloseIconSvg {...props} />}
    />
  );
}

/** 丸で囲ったチェック（トーストの完了。web の `ToastCard` と同じ図形） */
export function CircleCheckIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12.5l2.75 2.75L16 9.5" />
    </Outline>
  );
}

/** 丸で囲った i（トーストの報告。web の `ToastCard` と同じ図形） */
export function CircleInfoIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5.5M12 7.5v.01" />
    </Outline>
  );
}

/** 電球（レッスンの確認問題のヒント。web の `LightbulbIcon` と同じ図形） */
export function LightbulbIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4" />
    </Outline>
  );
}

/** ベル（通知。web の `BellIcon` と同じ図形） */
function BellIconSvg(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M15 17H5l1.4-1.4a2 2 0 00.6-1.4V10a5 5 0 0110 0v4.2a2 2 0 00.6 1.4L19 17h-4" />
      <Path d="M10 20a2 2 0 004 0" />
    </Outline>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <SymbolIcon
      name="bell"
      size={props.size}
      color={props.color}
      fallback={<BellIconSvg {...props} />}
    />
  );
}

/** 時計（通知の期限切れ。web の `ClockIcon` と同じ図形） */
export function ClockIcon(props: IconProps) {
  return (
    <Outline {...props}>
      <Path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2" />
    </Outline>
  );
}

function PracticeIconShapeView({
  shape,
  color,
}: {
  readonly shape: PracticeIconShape;
  readonly color: ColorValue;
}) {
  switch (shape.type) {
    case "rect":
      return (
        <Rect
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          strokeDasharray={shape.dashed ? PRACTICE_ICON_DASH : undefined}
          fill={shape.filled ? color : "none"}
          stroke={shape.filled ? "none" : color}
        />
      );
    case "dot":
      return (
        <Circle
          cx={shape.cx}
          cy={shape.cy}
          r={shape.r}
          fill={color}
          stroke="none"
        />
      );
    case "path":
      return <Path d={shape.d} />;
  }
}

/**
 * 練習アイコン（web の `icons/PracticeIcon` と同じ図形）
 *
 * 図形は web と共有する `PRACTICE_ICONS`（`@mahjong-scoring/features`）。OS の記号
 * （SF Symbols）には寄せない — 練習ごとの絵は OS に無く、web と同じ絵で練習を
 * 見分けさせるため。昇級試験は帯（`BeltIcon`）。
 */
export function PracticeIcon({
  menuType,
  ...props
}: IconProps & { readonly menuType: PracticeMenuType }) {
  const colors = useColors();
  const icon = PRACTICE_ICONS[menuType];
  if (icon.kind === "belt") return <BeltIcon {...props} />;
  const color = props.color ?? colors.surface700;
  return (
    <Outline {...props}>
      {icon.shapes.map((shape, index) => (
        // 図形の並びは固定のデータなので添字をキーにしてよい
        <PracticeIconShapeView key={index} shape={shape} color={color} />
      ))}
    </Outline>
  );
}

/**
 * Google の「G」のロゴ（Google でログインのボタン。web の `GoogleIcon` と同じ図形と色）
 *
 * Google のブランドの決まりで、ロゴの色と形は変えない（文字色に合わせて塗り直さない）。
 */
export function GoogleLogoIcon({ size = 20 }: { readonly size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  );
}
