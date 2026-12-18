#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
node scripts/build.mjs
node --test tests/sea.test.mjs tests/rogue.test.mjs
if ! node -e 'require("playwright");require("sharp")' >/dev/null 2>&1; then
    echo "完整测试需要开发依赖，请先运行 npm ci。" >&2
    exit 1
fi
node tests/web.cjs
node tests/studio.cjs
node tests/scenes.cjs
node tests/extension.cjs
if [ "$(uname -s)" = Darwin ]; then
    swiftc -swift-version 5 -typecheck src/native/*.swift
    swiftc -swift-version 5 src/native/WindowOverlay.swift tests/window-order/*.swift -o .build/window-order-test
    .build/window-order-test
    swiftc -swift-version 5 src/native/SceneLibrary.swift tests/library/main.swift -o .build/library-test
    .build/library-test
fi
