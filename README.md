（所有文件由dsh生成，本地windows使用，未进行人工复核，未进行跨平台尝试）
# dsh-literary-theme

文学写作主题（Literary writing theme）for DeepSeek Harness Web GUI.

通过官方 `webServer.tapIndex` 缝隙注入主题 CSS，并从自有路由 `/literary-theme/*` 托管资源 —— **零 npm 依赖、零构建、不改 dist**，DSH 升级后依然生效。附带右下角陪伴小猫（自定义 PNG + 摸摸互动）和桌面通知提醒（批准/提问）。

## 安装（手动，推荐）

1. 把整个 `dsh-literary-theme` 文件夹放入 `$DSH_HOME/profiles/node_modules/` 下
   （`$DSH_HOME` 默认是 `~/.dsh`，即 Windows `C:\Users\<你>\.dsh`，macOS `/Users/<你>/.dsh`）：
   ```
   ~/.dsh/profiles/node_modules/dsh-literary-theme/
   ```
2. 编辑 `~/.dsh/profiles/web/cordis.patch.yml`，加入一行：
   ```yaml
   - insert: [- id: literary-theme, name: 'dsh-literary-theme']
   ```
3. 重启 `dsh web`，浏览器强制刷新（Ctrl+F5 / macOS Cmd+Shift+R）。
4. 验证：打开 `http://127.0.0.1:3080/literary-theme/theme.css` 应返回 200 + CSS。

> 原理：cordis loader 以 profile 目录为 baseUrl 向上找 `node_modules`，
> 所以 `profiles/node_modules/dsh-literary-theme` 会被直接 `import` 解析，完全绕过 pnpm。

## 从 git 安装（供他人使用）

把本仓库 clone 下来，按上面手动方式拷贝 `dsh-literary-theme` 文件夹即可。
也可以让用户自己在 profile 里通过 pnpm 安装（需要本机有 pnpm）：

```sh
dsh plugin --profile web add 'github:<你的用户名>/<仓库名>'
# 或
dsh plugin --profile web add 'git+https://github.com/<你的用户名>/<仓库名>.git'
```

## 自定义

- 改主题色/字体：编辑 `theme.css` → 浏览器刷新即生效（rev 按内容 hash 自动破缓存，无需重启）。
- 换宠物图：覆盖包内 `pet.png` / `pet.jpg` / `pet.jpeg` / `pet.webp` / `pet.gif`
  （按此顺序尝试，全缺时回退内联 SVG；透明底 PNG/WebP 效果最佳）。
- 改通知文案：编辑 `notify.js`。
- 只有改 `lib/index.js` 的注入逻辑才需要重启 dsh web。

## 兼容性

- 纯 Node 内置模块 + cordis 运行时，跨平台（Windows / macOS / Linux）。
- 建议两端 DSH 版本接近（当前按 0.1.x 的 `webServer.tapIndex` 缝隙编写）。
- 只对包含 web profile 的浏览器界面生效。
