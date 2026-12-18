# 浅海 · Codex Shallows

给 macOS 上的 Codex 添一片浅海。鱼群会沿着珊瑚礁巡游，鼠标移过时水面保持平静。单击一下，水波散开，附近的小鱼就会游过来。

[从源码安装](#从源码安装) · [场景库](#切换场景) · [两种显示方式](#两种显示方式) · [开发新场景](SCENES.md) · [MIT 许可](LICENSE)

![浅海在浅色 Codex 窗口中的动态预览，单击后出现一圈涟漪，小鱼随之靠近](docs/preview/codex-shallows.gif)

**窗口模式 · 浅色**　动画由浅海实时渲染，窗口中的项目和对话均为虚构示例。

[单独看动图](docs/preview/codex-shallows.gif) · [浅色高清图](docs/preview/codex-light.jpg) · [深色高清图](docs/preview/codex-dark.jpg)

| 珊瑚浅海 | 极光之夜 | 日落山岚 |
| :---: | :---: | :---: |
| ![珊瑚浅海，银鱼与海龟在礁石间穿行](docs/preview/shallows.gif) | ![极光之夜，流星划过雪山上空](docs/preview/aurora.gif) | ![日落山岚，飞鸟穿过落日下的薄雾](docs/preview/evening.gif) |
| 单击水面，小鱼游向涟漪 | 单击夜空，流星飞过雪峰 | 单击山间，飞鸟振翅而起 |

| 月白潮生 | 杏沙长风 | 星环来信 |
| :---: | :---: | :---: |
| ![月白潮生，白月照亮海面](docs/preview/tide.gif) | ![杏沙长风，细沙沿着沙脊流动](docs/preview/dunes.gif) | ![星环来信，冰蓝星球和环形星带](docs/preview/orbit.gif) |
| 单击泛起银色波纹 | 单击扬起一缕金沙 | 单击点亮十字星 |

| 鸭力山大 | 猫面包机 | 牛顿请假 |
| :---: | :---: | :---: |
| ![鸭力山大，海浪上的墨镜鸭](docs/preview/quack.gif) | ![猫面包机，格纹桌布上的猫吐司](docs/preview/toast.gif) | ![牛顿请假，飞碟和奶牛](docs/preview/moo.gif) |
| 单击召唤小黄鸭 | 单击让猫吐司翻面，撒出面包屑 | 单击让飞碟吸走奶牛，两秒后送回 |

这是一个独立的社区项目，与 OpenAI 没有隶属关系。仓库只发布源码，应用由你在自己的 Mac 上编译。无需 Apple 开发者账号、Developer ID 证书、API Key 或付费服务。

## 从源码安装

需要 **macOS 14 或更新版本**、[Apple 命令行工具](https://developer.apple.com/documentation/xcode/installing-the-command-line-tools)和支持 WebGL 2 的图形环境。已在 Apple 芯片 Mac 上验证。安装脚本按当前 Mac 架构构建，Intel Mac 尚未实机测试。

1. 没装过 Xcode 或命令行工具时，在“终端”运行下面的命令。等系统安装完成后继续。

   ```bash
   xcode-select --install
   ```

2. 下载并安装。安装脚本会在本地编译，使用临时签名，然后复制到当前用户的应用程序目录。无需 `sudo`，也不依赖 Node.js 或 Homebrew。

   ```bash
   git clone https://github.com/sokuse/codex-shallows.git
   cd codex-shallows
   bash scripts/install.sh
   ```

   也可以在 GitHub 点 **Code → Download ZIP**。解压后，在含有本 README 的目录打开终端，只运行 `bash scripts/install.sh`。

3. 先打开 ChatGPT / Codex 桌面客户端，再打开浅海。

   ```bash
   open "$HOME/Applications/浅海 · Codex.app"
   ```

   点击场景缩略图，再点「在 Codex 中查看」。关闭场景库后背景会继续运行。点菜单栏小鱼可重新打开场景库、换景、暂停或退出。

只想试用场景、不启动客户端时，可以在源码目录运行下面两条命令。全景和场景库均为本地网页。

```bash
swift -swift-version 5 scripts/assemble.swift
open 场景库.html
```

## 浅海游乐场

打开场景库，点右上角「小游戏」。两款游戏都在本地运行，每局五波，升级时从三项随机能力中选择一项。击败第五波首领即可通关。生命耗尽后重开，装备和能力随本局结束而清空。

- **一口一个**　你是黄色小鱼。吃薄荷色小鱼长大，躲开比自己大的鱼。第五波先绕开戴皇冠的鱼王，等体型超过它再一口吞掉。
- **发芽小队**　武器自动瞄准最近的果冻。靠近绿色材料即可拾取，积累经验和购买力。前四波每波坚持 20 秒，波间可以买武器、叠加属性或刷新商品，最多同时装备六把武器。第五波躲开弹幕，打败果冻王。

按 WASD、方向键或按住画面拖动来移动，空格冲刺，P 暂停或继续，数字键 1–3 选升级。切出窗口会暂停战斗。游戏只在场景库中接收操作，不影响 Codex 输入。关闭游戏面板后可在同一窗口重新打开并继续，退出浅海不会保存对局。

## 切换场景

场景库内置 **9 张动态壁纸**。用缩略图上方的左右箭头翻页，或从菜单栏小鱼的「切换场景」直接选择。预览右上角的「原景」和「Codex 效果」可以用来对比画面色彩与文字可读性。

![场景库的本地预览，选中星环来信，第二页显示月白潮生、杏沙长风和星环来信](./主界面.png)

- **减少干扰**　移动鼠标、滚动、长按和拖动选字不会掀起水波。「珊瑚浅海」单击松开后出现一圈约 1.2 秒的涟漪，连续点击不会叠加。可单独关闭当前场景的点击效果。
- **调节画面**　背景浓度、动画速度、密度和点击开关按场景保存。节能模式将目标帧率从 30 降到 15。
- **使用照片**　选择「导入图片」，支持 30 MB 以内的 JPEG、PNG、HEIC、WebP。照片会配上轻微浮动的光点。移出场景库时只删除浅海保存的副本，原图保留。浏览器预览的导入仅在当前页面有效。

## 两种显示方式

| 方式 | 进入方法 | 适用情况 |
| --- | --- | --- |
| 窗口模式 | 先打开 Codex，再打开浅海 | 无需重启，颜色较轻。透明窗口允许点击穿透，切换到其他应用时隐藏。 |
| 应用内背景 | 完全退出 ChatGPT / Codex 后，从菜单栏小鱼选择「以原色背景启动 Codex」，或直接启动浅海 | 颜色更浓，画布位于文字和输入框后方。依赖桌面客户端的页面结构，版本更新可能影响兼容性。 |

窗口模式按应用标识和窗口尺寸识别前台客户端，因此也可能出现在同一客户端的其他主视图。**点击原来的按钮仍会执行其操作**，请在预览画面或空白处试互动。

![应用内背景的深色预览，浅海鱼群从半透明对话框后方游过](docs/preview/codex-dark.jpg)

### 权限和数据

- 窗口模式读取窗口尺寸、鼠标位置和按键事件计数来判断单击，不抓取屏幕像素，不监听键盘。应用内背景会检查页面结构和主题，不保存对话文本。
- **启动前请注意**，当 Codex 未运行时，启动浅海会尝试通过本机私有 DevTools 管道启动桌面客户端并载入场景。该管道具备控制页面的能力，不开放 TCP 调试端口。它不改写官方应用或其签名。只应编译你信任的代码。
- 如只想使用独立的透明窗口，先启动 Codex，或者运行 `open "$HOME/Applications/浅海 · Codex.app" --args --overlay-only`。这个参数禁止浅海在本次启动时自动拉起 Codex。
- 先退出浅海时，应用内场景会被移除。辅助进程 `OceanSession` 会保留管道，直到那次 Codex 会话结束，以免关闭连接时一并退出客户端。
- 浅海在本机渲染，不需要联网加载场景。照片副本在 `~/Library/Application Support/Shallows/Scenes/`，偏好域为 `local.codexocean.shallows`。不会设置开机启动。

## 开发新场景

可以先复制可运行的 [晨雾示例](examples/mist)，在源码目录执行以下命令。复制命令只需执行一次，已有同名目录时会跳过。

```bash
test -e src/scenes/mist || cp -R examples/mist src/scenes/mist
swift -swift-version 5 scripts/assemble.swift
open 场景库.html
```

每个场景都有两个入口文件。用 [scene.json](examples/mist/scene.json) 设置名称、顺序和控件文案，用 [scene.mjs](examples/mist/scene.mjs) 编写绘制和点击逻辑。构建时自动发现新目录，场景库和菜单栏会同步更新。满意后退出浅海，重新运行 `bash scripts/install.sh`。

[完整扩展指南](SCENES.md)包含从零创建、修改雾色、使用底图、动画接口、生成缩略图和提交前检查。

## 更新与卸载

- **更新**　从小鱼菜单退出浅海。在源码目录运行 `git pull --ff-only`，再运行 `bash scripts/install.sh`。通过 ZIP 下载的用户可在新解压的目录中执行安装命令。导入图片和设置独立保留。
- **临时关闭**　取消「启用背景」或选择「退出浅海」。下次从官方图标启动 Codex 即可使用默认外观。
- **卸载**　退出浅海，把 `~/Applications/浅海 · Codex.app` 移到废纸篓。若要清理数据，可先在场景库移出照片，再按需清理上面的数据目录和偏好域。

### 常见问题

| 遇到的情况 | 处理方法 |
| --- | --- |
| 只想编译，暂不安装 | 在项目根目录执行 `bash scripts/build.sh`。产物位于当前目录。 |
| 出现 `xcrun` 或 SDK 错误 | 运行 `xcode-select -p` 和 `xcrun --sdk macosx --show-sdk-path` 检查开发工具。缺失时先安装或更新 Apple 命令行工具。 |
| 场景没有动 | 检查小鱼菜单里的暂停状态、系统「减少动态效果」与 WebGL 2 支持。切回目标窗口后才恢复渲染。 |
| 背景很淡或没出现 | 检查「启用背景」、浓度及 Codex 是否位于前台。窗口模式会自动淡化文本区域。 |
| 想报告兼容问题 | 在 Issues 中附上 macOS 版本、芯片、客户端版本、场景及显示方式。请先遮住聊天内容和账号信息。 |

## 运行测试

以下依赖仅供开发使用。使用 Node.js 22 或 24 和 npm，在源码目录执行以下命令。

```bash
npm ci
npm test
```

测试会优先使用 `CHROME_PATH` 指定的可执行文件或 Mac 上的 Google Chrome。缺少浏览器时，先运行 `npx playwright install chromium`。完整 macOS 窗口测试需要有图形桌面的登录会话。测试使用临时目录、模拟对话和独立的偏好域。

| 命令 | 用途 |
| --- | --- |
| `npm run build` | 在有 Node.js 的系统上生成独立 HTML 和应用内脚本 |
| `npm run test:unit` | 只测游动与点击逻辑 |
| `npm run scene -- morning-mist 晨雾` | 创建一个独立的场景目录 |
| `npm run covers` | 由实际渲染器生成场景缩略图 |
| `npm run preview:readme` | 在离线演示窗口中录制 README 动图和高清图，不读取实际对话 |
| `node scripts/preview.cjs` | 生成 10 秒本地浅海演示，不录制桌面 |

## 许可与致谢

感谢 [@Kindness-7](https://github.com/Kindness-7) 贡献[月夜、沙丘和星环](https://github.com/sokuse/codex-shallows/pull/1)以及[小黄鸭、猫吐司和飞碟奶牛](https://github.com/sokuse/codex-shallows/pull/2)六个场景。

按 [MIT License](LICENSE) 发布。再分发时请保留版权与许可声明。浅海底图由图像生成工具制作，[生成说明和完整提示词](assets/ARTWORK.md)随仓库提供。其他内置风景、动物网格、互动效果与应用图标由程序绘制。

设计和技术调研参考了 [Code-Codex](https://github.com/Rice-dog/code-codex)、[Codex Dynamic Skin](https://github.com/CCDawn/Codex-Dynamic-Skin)、[Oceanic](https://github.com/ProximaD/oceanic)、[Fishtank](https://github.com/wayneyip/fishtank) 和 [codex-more-details](https://github.com/Mygod/codex-more-details)。
