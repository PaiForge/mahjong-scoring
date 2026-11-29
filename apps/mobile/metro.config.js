/* eslint-disable @typescript-eslint/no-require-imports */
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// モノレポ全体（packages/* の共有コード）を監視対象にする
config.watchFolders = [workspaceRoot];

// pnpm の node_modules をアプリ → ワークスペースルートの順で引く
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

/** 正規表現の中でパスを文字どおりに扱う */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Claude Code が .claude/worktrees/ に作る別ブランチのチェックアウトを Metro から外す。
// watchFolders がワークスペースルート全体を含むため、外さないと別ブランチの
// 作業中のコードを解決して dev サーバーに混ぜてしまう。外すのはこのチェックアウトの
// 直下の .claude/worktrees/ だけ — パスのどこかに .claude/worktrees/ を含むもの、で
// 外すと、worktree の中でビルドしたときにアプリ自身が外れて入口が解決できない
config.resolver.blockList = [
  ...[config.resolver.blockList].flat().filter(Boolean),
  new RegExp(
    `^${escapeRegExp(path.join(workspaceRoot, ".claude", "worktrees"))}/.*`,
  ),
  /\/apps\/web\/\.next\/.*/,
];

module.exports = config;
