/* ============================================================================
 * 「批准 / 提问提醒」— 桌面通知（notify.js）
 * ============================================================================
 * 由插件 tapIndex 注入到 </body> 前。当页面出现"需要你批准"或"我要问你问题"
 * 的界面时，发一条桌面通知（浏览器 Notification），让你不在页面也能被提醒。
 *   1. 请求通知权限（加载时 + 首次点击时兜底再请求一次）；
 *   2. MutationObserver 监听 [data-approval-key] 与 [data-question-key] 的出现；
 *   3. 每个新请求只通知一次，通知 15 秒后自动收起。
 * 零依赖；不支持 / 未授权通知时静默降级（不影响页面）。
 * ========================================================================== */
(function () {
  "use strict";

  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (window.__dshApprovalNotifier) return;
  window.__dshApprovalNotifier = true;

  var supported = "Notification" in window;

  function requestPermission() {
    if (!supported) return;
    if (window.Notification.permission !== "default") return;
    try {
      var p = window.Notification.requestPermission();
      if (p && typeof p.then === "function") p.catch(function () {});
    } catch (e) {
      try { window.Notification.requestPermission(); } catch (e2) {}
    }
  }
  requestPermission();

  // 部分浏览器要求用户手势才能请求权限：首次交互时兜底再请求一次
  document.addEventListener("pointerdown", function onFirst() {
    document.removeEventListener("pointerdown", onFirst, true);
    requestPermission();
  }, true);

  function notify(title, body, tag) {
    if (!supported || window.Notification.permission !== "granted") return;
    try {
      var n = new window.Notification(title, { body: body, tag: tag, requireInteraction: true });
      window.setTimeout(function () { try { n.close(); } catch (e) {} }, 15000);
    } catch (e) {}
  }

  function textOf(el, selector) {
    var node = el.querySelector(selector);
    var t = node ? node.textContent : el.textContent;
    t = (t || "").replace(/\s+/g, " ").trim();
    return t.length > 140 ? t.slice(0, 140) + "…" : t;
  }

  var seen = {};
  function scan() {
    var list = document.querySelectorAll("[data-approval-key], [data-question-key]");
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var approvalKey = el.getAttribute("data-approval-key");
      var questionKey = el.getAttribute("data-question-key");
      var key = approvalKey || questionKey;
      if (!key || seen[key]) continue;
      seen[key] = true;

      if (approvalKey) {
        var reason = textOf(el, "[data-approval-scroll]");
        notify("🛡️ 需要你的批准", reason || "有一个操作请求更宽的权限，请回到页面确认。", "dsh-approval-" + key);
      } else {
        var q = textOf(el, '[id^="question-"]') || textOf(el, "[data-question-scroll]");
        notify("💬 想问你一个问题", q || "我在等你回答，请回到页面看看。", "dsh-question-" + key);
      }
    }
  }

  scan();
  if (window.MutationObserver) {
    var mo = new window.MutationObserver(scan);
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
