#!/bin/bash
# Build locally and install for this user, without launching another app.
set -euo pipefail
cd "$(dirname "$0")/.."
app='浅海 · Codex.app'
folder="${SHALLOWS_INSTALL_DIR:-$HOME/Applications}"
dest="$folder/$app"
if [[ "$folder" != /* || "$folder" == "/" ]]; then
    echo "安装目录需要是绝对路径，且不能是根目录。" >&2
    exit 1
fi
if [[ -L "$dest" ]] || { [[ -e "$dest" ]] && [[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$dest/Contents/Info.plist" 2>/dev/null || true)" != local.codexocean.shallows ]]; }; then
    echo "目标目录中存在其他同名文件，已保留原文件。" >&2
    exit 1
fi
if [[ -d "$dest" ]] && pgrep -x Shallows >/dev/null 2>&1; then
    echo "请从菜单栏小鱼选择「退出浅海」，然后重新运行安装命令。无需退出 Codex。" >&2
    exit 1
fi
mkdir -p "$folder"
if [[ "$(cd "$folder" && pwd -P)" == "$(pwd -P)" ]]; then
    echo "安装目录与项目目录相同。请直接使用 bash scripts/build.sh。" >&2
    exit 1
fi
bash scripts/build.sh
work="$(mktemp -d "$folder/.shallows-install.XXXXXXXX")"
cleanup() {
    if [[ -e "$work/previous.app" && ! -e "$dest" ]]; then mv "$work/previous.app" "$dest" || return; fi
    rm -rf "$work"
}
trap cleanup EXIT
ditto "$app" "$work/next.app"
codesign --verify --strict --deep "$work/next.app"
if [[ -e "$dest" ]]; then mv "$dest" "$work/previous.app"; fi
mv "$work/next.app" "$dest"
printf '已安装到 %s\n请在“应用程序”中打开「浅海 · Codex」。\n' "$dest"
