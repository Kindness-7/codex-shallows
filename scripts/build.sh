#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(uname -s)" != "Darwin" ]]; then
    echo "Mac 应用只能在 macOS 上构建。其他系统可用 node scripts/build.mjs 生成网页预览。" >&2
    exit 1
fi
if ! xcode-select -p >/dev/null 2>&1 || ! xcrun --sdk macosx --find swiftc >/dev/null 2>&1; then
    echo "需要 Apple 命令行工具。请先运行 xcode-select --install，安装完成后再试。" >&2
    exit 1
fi
export MACOSX_DEPLOYMENT_TARGET=14.0
export SDKROOT
SDKROOT="$(xcrun --sdk macosx --show-sdk-path)"
app='浅海 · Codex.app'
id='local.codexocean.shallows'
if [[ -L "$app" ]] || { [[ -e "$app" ]] && [[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Contents/Info.plist" 2>/dev/null || true)" != "$id" ]]; }; then
    echo "已有同名文件，已停止构建以避免覆盖。" >&2
    exit 1
fi
mkdir -p .build
work="$(mktemp -d "$PWD/.build/package.XXXXXXXX")"
trap 'rm -rf "$work"' EXIT
stage="$work/$app"
mkdir -p "$stage/Contents/MacOS" "$stage/Contents/Resources" "$stage/Contents/Helpers" "$work/Shallows.iconset"

echo "正在生成场景…"
xcrun swift -swift-version 5 scripts/assemble.swift
cp src/native/Info.plist "$stage/Contents/Info.plist"
cp 浅海.html "$stage/Contents/Resources/Shallows.html"
cp 场景库.html "$stage/Contents/Resources/Studio.html"
cp .build/scenes.json .build/background.js LICENSE "$stage/Contents/Resources/"
xcrun swift -swift-version 5 scripts/icon.swift "$work/Shallows.iconset"
iconutil -c icns "$work/Shallows.iconset" -o "$stage/Contents/Resources/Shallows.icns"

echo "正在编译本机应用…"
xcrun clang -Wall -Wextra -Werror -Os src/native/OceanSession.c -o "$stage/Contents/Helpers/OceanSession"
xcrun swiftc -O -swift-version 5 src/native/*.swift -o "$stage/Contents/MacOS/Shallows"

# A dash requests an ad-hoc signature. Do not search the keychain for a
# certificate or contact a timestamp server on the user's machine.
codesign --force --sign - --timestamp=none "$stage/Contents/Helpers/OceanSession"
codesign --force --sign - --timestamp=none "$stage"
codesign --verify --strict --deep "$stage"
if [[ -e "$app" ]]; then mv "$app" "$work/previous.app"; fi
if ! mv "$stage" "$app"; then
    if [[ -e "$work/previous.app" ]]; then mv "$work/previous.app" "$app";fi
    exit 1
fi
printf '已构建 %s/%s\n' "$PWD" "$app"
