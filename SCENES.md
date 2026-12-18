# 给浅海增加一个场景

如果只想换成自己拍的照片，在主界面点「导入图片」即可。下面用一个可直接运行的「晨雾」示例，演示怎样给场景库增加不同的动画和点击行为。全程可以在独立预览中完成，无需打开 Codex。

[回到安装说明](README.md) · [示例配置](examples/mist/scene.json) · [示例代码](examples/mist/scene.mjs) · [播放器](src/web/engine.mjs)

## 1. 运行示例

在仓库根目录执行以下命令。已有同名目录时，第一行会保留原文件。

```bash
test -e src/scenes/mist || cp -R examples/mist src/scenes/mist
swift -swift-version 5 scripts/assemble.swift
open 场景库.html
```

在场景库向右翻页，选择「晨雾」。雾气会随风移动，单击后有一束光短暂亮起。把「雾气浓度」切到稀疏，再关闭点击微光，确认两个控件分别生效。

也可以通过 Node.js 工具创建独立副本。以下命令会创建 `src/scenes/morning-mist/`，目录已存在时会拒绝覆盖。两种方式任选一种即可。

```bash
node scripts/new-scene.mjs morning-mist 晨雾
node scripts/build.mjs
```

## 2. 改名字和控件

每个内置场景独占一个目录，构建器会扫描 `src/scenes/`。先打开 [scene.json](examples/mist/scene.json)。

```json
{
  "id": "mist",
  "order": 100,
  "name": "晨雾",
  "description": "薄雾在远山上缓缓流动。",
  "densityLabel": "雾气浓度",
  "action": "点击微光",
  "hint": "单击远山，点亮雾里的一束光。"
}
```

| 字段 | 写法 |
| --- | --- |
| `id` | 必须和目录同名。小写英文字母开头，后续可用小写字母、数字和连字符，最多 36 个字符。偏好通过它关联，发布后尽量保持稳定。 |
| `order` | 整数，越小越靠前。现有九个内置场景使用 10 至 90。新场景建议从 100 起，按 10 递增。 |
| `name`、`description` | 预览标题和一句话说明。 |
| `densityLabel` | 三档密度控制的名称。 |
| `action`、`hint` | 互动开关名称和点击说明。 |
| `densityIcon` | 可选，取 `fish`、`birds` 或 `stars`。 |
| `asset` | 可选，填写 `assets/` 下的文件名，如 `mist.jpg`。支持 .png、.jpg 和 .webp。只接收文件名。 |

`photo` 和它的 `template` 字段用于本地图片。增加内置场景时不设置 `template`。

## 3. 改画面

在 [scene.mjs](examples/mist/scene.mjs) 的 `paint(uv)` 里找到雾色。把它从冷青色改成杏色，只要替换这一行。

```glsl
color=mix(color,vec3(1.,.80,.62),density*fog*exp(-square((uv.y-.68)*3.5)));
```

把 `-.042*clock` 改成 `-.018*clock` 会减慢雾的横移。每次保存后执行 `swift -swift-version 5 scripts/assemble.swift`，刷新已经打开的「场景库.html」就能看见变化。

如果要用一张自己的背景图，在 `assets/` 放入有权分发的 `mist.jpg`，在配置中加入 `"asset": "mist.jpg"`，然后将场景代码换成这一段。它会保持图片比例，叠加轻雾和点击光点。

```js
const shader = `
vec3 paint(vec2 uv) {
  vec3 photo = texture(scenery, (uv - .5) * photoAspect + .5).rgb;
  float fog = haze(vec2(uv.x * 3. - .03 * clock, uv.y * 12.));
  vec3 c = mix(photo, vec3(.84, .94, 1.), .27 * density * fog);
  if (tap.z < 1.4) {
    float light = exp(-length(norm(uv - tap.xy)) * 18.);
    c += vec3(.8, .62, .31) * light * (1. - smoothstep(.1, 1.4, tap.z));
  }
  return c;
}
`;
export function create(env) {
  return sceneryLayer(env, env.image, shader);
}
```

共享工具 [sceneryLayer](src/web/landscape.mjs) 会自动处理透明窗口与应用内背景的亮度。输入 `uv` 左上角为 (0, 0)，右下角为 (1, 1)。`clock` 随动画速度变化，`density` 对应 0.38、0.68、1 三档。`tap.xy` 是点击位置，`tap.z` 是点击后经过的实际秒数。用 `norm` 修正长宽比可让光斑保持圆形。

## 4. 编写独立的三维场景

无需自己启动定时器或监听全局鼠标。每个文件通过 `export function create(env)` 或其 async 版本接入，构建器将各个场景包装到独立作用域中。场景文件不使用外部 import。环境包含共享的 WebGL 2 画布 `canvas`、CSS 像素尺寸 `width` 和 `height`，以及可选的解码底图 `image`。

| 返回的方法 | 责任 |
| --- | --- |
| `resize(width, height)` | 重新计算画面布局和投影。 |
| `configure(prefs)` | 接收密度和速度等设置。 |
| `step(dt, speed)` | 每步最多 1/30 秒。自然运动按 `dt * speed` 推进，点击反馈按 `dt` 计时。 |
| `tap(x, y)` | 接收完成的主键单击，位置以画布左上角为原点，单位为 CSS 像素。 |
| `clear()` | 取消残留的互动，保留场景本身。 |
| `draw(prefs)` | 绘制一帧。模式 0 是原景，1 是透明窗口，2 是应用内背景。 |
| `destroy()` | 释放本场景的纹理、缓冲区和着色器，保留共享画布。 |
| `stats()` | 可选，返回可供测试检查的简短状态。 |

参考 [珊瑚浅海入口](src/scenes/shallows/scene.mjs)、[鱼群模拟](src/web/world.mjs)和[三维渲染](src/web/render.mjs)。[统一播放器](src/web/engine.mjs)负责暂停、节能帧率、窗口大小、点击判定和切换时的资源释放。

## 5. 检验并安装

1. 测试原景及浅色、深色 Codex 效果。拖动、长按、滚动都应保持安静，只有完成的点击触发效果。
2. 调整密度、速度、点击开关、暂停，反复切换场景。检查缩放和窄窗口，确认旧场景没有留下动画。
3. 使用 `bash scripts/build.sh` 编译项目内应用。要更新个人应用程序目录中的版本，先从小鱼菜单退出浅海，再运行 `bash scripts/install.sh`。
4. 提交前可运行下面的开发命令。若环境没有 Chrome，先使用 `npx playwright install chromium` 安装测试浏览器。

```bash
npm ci
npm run build
npm run covers
npm test
```

缺少封面时场景库会自动绘制缩略图。运行 `node scripts/readme.cjs --covers-only mist` 可以单独生成 `docs/preview/mist.gif`，用于 README 的动态预览。发布新场景时建议提交 `assets/covers/<id>.jpg`，并检查没有夹带个人图片或其他场景的无关变化。[扩展测试](tests/extension.cjs) 会在临时副本中生成独立场景、验证自动发现并检查点击行为。

场景代码随应用运行，贡献时请说明素材来源和授权，避免读取宿主的聊天内容或发起外部请求。来自他人的代码应先审查再构建。需要展示自己的照片时，使用主界面导入即可，无需把私人图片放进源码目录。
