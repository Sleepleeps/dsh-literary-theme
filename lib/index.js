/* ============================================================================
 * dsh-literary-theme — 文学写作主题 + 陪伴宠物（官方插件形态）
 * ============================================================================
 * 通过官方缝隙注入，绝不手改 dist：
 *   1. `webServer.tapIndex`：每次 index.html 响应时——
 *      · 在 </head> 前注入主题 <link>（theme.css）与宠物样式（pet.css）；
 *      · 在 </body> 前注入宠物脚本（pet.js，挂载一只安静的墨色小猫）；
 *      · 并顺手摘除 dist 里手改残留的旧 literary-theme.css 链接。
 *   2. `webServer.register({kind:"prefix", path:"/literary-theme"})`：托管
 *      theme.css / pet.css / pet.js。rev 取文件内容 hash，改文件 → 刷新即
 *      生效（无需改版本号、无需清缓存、无需重启服务器）。
 *
 * 样式母版：E:\ds-harness\literary-writing-theme.css（改完复制到本包 theme.css）
 * 依赖：仅 node 内置 + cordis（运行时提供），零 npm 依赖。
 * ========================================================================== */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** 插件包根目录（lib/ 的上一级）。 */
const PKG_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
/** 本插件托管的静态资源路由前缀。 */
const CSS_PREFIX = "/literary-theme";
/** 插件托管的静态资源白名单（路径 → 包内文件 + MIME）。 */
const ASSETS = [
  { path: `${CSS_PREFIX}/theme.css`, file: "theme.css", type: "text/css; charset=utf-8" },
  { path: `${CSS_PREFIX}/pet.css`, file: "pet.css", type: "text/css; charset=utf-8" },
  { path: `${CSS_PREFIX}/pet.js`, file: "pet.js", type: "text/javascript; charset=utf-8" },
  { path: `${CSS_PREFIX}/notify.js`, file: "notify.js", type: "text/javascript; charset=utf-8" },
  { path: `${CSS_PREFIX}/pet.png`, file: "pet.png", type: "image/png", binary: true },
  { path: `${CSS_PREFIX}/pet.jpg`, file: "pet.jpg", type: "image/jpeg", binary: true },
  { path: `${CSS_PREFIX}/pet.jpeg`, file: "pet.jpeg", type: "image/jpeg", binary: true },
  { path: `${CSS_PREFIX}/pet.webp`, file: "pet.webp", type: "image/webp", binary: true },
  { path: `${CSS_PREFIX}/pet.gif`, file: "pet.gif", type: "image/gif", binary: true }
];
/** 摘除 dist 手改残留链接的正则（迁移清理，插件停用后旧链接自然回归）。 */
const LEGACY_LINK_RE = /<link[^>]*literary-theme\.css[^>]*>/gi;

/** 内容短 hash（与官方 client-modules 同款：sha1 前 12 位）。 */
function shortHash(input) {
  return createHash("sha1").update(input).digest("hex").slice(0, 12);
}

/** 读包内文件；缺失时返回 null（降级，不炸页面）。binary 时返回 Buffer。 */
function readAsset(file, binary = false) {
  try {
    const buf = readFileSync(join(PKG_DIR, file));
    return binary ? buf : buf.toString("utf8");
  } catch {
    return null;
  }
}

/** 在 </head> 前注入一个 <link>。 */
function injectHeadLink(html, href, rev) {
  const tag = `<link rel="stylesheet" crossorigin href="${href}?rev=${rev}">`;
  const idx = html.lastIndexOf("</head>");
  if (idx === -1) return `${html}${tag}`;
  return `${html.slice(0, idx)}${tag}${html.slice(idx)}`;
}

/** 在 </body> 前注入一个 <script>。 */
function injectBodyScript(html, src, rev) {
  const tag = `<script src="${src}?rev=${rev}"><\/script>`;
  const idx = html.lastIndexOf("</body>");
  if (idx === -1) return `${html}${tag}`;
  return `${html.slice(0, idx)}${tag}${html.slice(idx)}`;
}

/** cordis 插件入口：仅在 webServer 服务可用后注册路由与 index 变换。 */
function apply(ctx) {
  ctx.inject(["webServer"], (httpCtx) => {
    httpCtx.effect(() => {
      const disposeRoute = httpCtx.webServer.register({
        kind: "prefix",
        path: CSS_PREFIX,
        handler: async (req, res) => {
          if (req.method !== "GET" && req.method !== "HEAD") {
            res.writeHead(405);
            res.end();
            return;
          }
          /* v8 ignore next -- `?? '/'` arm: node:http always sets url on server requests */
          const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
          const asset = ASSETS.find((entry) => entry.path === pathname);
          if (!asset) {
            res.writeHead(404);
            res.end();
            return;
          }
          const content = readAsset(asset.file, asset.binary);
          if (content === null) {
            res.writeHead(404);
            res.end();
            return;
          }
          res.writeHead(200, {
            "content-type": asset.type,
            "cache-control": "no-cache"
          });
          res.end(content);
        }
      });

      const disposeTap = httpCtx.webServer.tapIndex((html) => {
        let out = html.replace(LEGACY_LINK_RE, "");

        const css = readAsset("theme.css");
        if (css !== null) out = injectHeadLink(out, `${CSS_PREFIX}/theme.css`, shortHash(css));

        const petCss = readAsset("pet.css");
        if (petCss !== null) out = injectHeadLink(out, `${CSS_PREFIX}/pet.css`, shortHash(petCss));

        const petJs = readAsset("pet.js");
        if (petJs !== null) out = injectBodyScript(out, `${CSS_PREFIX}/pet.js`, shortHash(petJs));

        const notifyJs = readAsset("notify.js");
        if (notifyJs !== null) out = injectBodyScript(out, `${CSS_PREFIX}/notify.js`, shortHash(notifyJs));

        return out;
      }, "literary-theme: css + companion pet injection");

      return () => {
        disposeRoute();
        disposeTap();
      };
    }, "literary-theme: css + pet route + index tap");
  });
}

export { apply };
export default { apply };
