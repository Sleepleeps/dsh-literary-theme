/* ============================================================================
 * 「陪伴宠物」— 墨色小猫（pet.js）
 * ============================================================================
 * 由插件 tapIndex 注入到 </body> 前。纯原生、零依赖：
 *   1. 优先加载 /literary-theme/pet.png；未提供时回退 SVG 占位；
 *   2. 默认在右下角来回"行走"（左右交替倾斜 + 每步轻微起伏的步态）；小猫始终朝移动方向转身（水平翻转）；
 *   3. 点小猫 = 停止 / 继续溜达（并给摸头反应：弹一下 + 心心 + 一句话）；
 *   4. 右下角一个小图标 = 召唤 / 收起小猫（状态持久化到 localStorage）；
 *   5. 不挡写作（只有小猫本体与图标可点，气泡 / 爱心完全穿透）。
 * 幂等：重复注入 / 重复加载都不会生成第二只。
 * ========================================================================== */
(function () {
  "use strict";

  if (typeof document === "undefined") return;
  if (document.getElementById("dsh-companion-pet")) return;

  var PET_CANDIDATES = ["pet.png", "pet.jpg", "pet.jpeg", "pet.webp", "pet.gif"];

  var SVG_FALLBACK =
    '<svg class="pet-figure" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" role="presentation">' +
      '<g class="pet-tail">' +
        '<path d="M92 92 C116 90 118 70 108 60" fill="none" stroke="var(--pet-fur)" stroke-width="9" stroke-linecap="round"/>' +
      '</g>' +
      '<g class="pet-body">' +
        '<ellipse class="pet-body-shape" cx="64" cy="96" rx="32" ry="25"/>' +
        '<path class="pet-ear" d="M40 38 L34 14 L62 33 Z"/>' +
        '<path class="pet-ear" d="M88 38 L94 14 L66 33 Z"/>' +
        '<ellipse class="pet-head" cx="64" cy="56" rx="26" ry="24"/>' +
        '<g class="pet-face">' +
          '<ellipse class="pet-eye" cx="52" cy="54" rx="4" ry="6"/>' +
          '<ellipse class="pet-eye" cx="76" cy="54" rx="4" ry="6"/>' +
          '<ellipse class="pet-cheek" cx="44" cy="64" rx="6" ry="3.5"/>' +
          '<ellipse class="pet-cheek" cx="84" cy="64" rx="6" ry="3.5"/>' +
          '<path class="pet-nose" d="M60 60 L68 60 L64 65 Z"/>' +
        '</g>' +
      '</g>' +
    '</svg>';

  var STOP_PHRASES = ["好～我乖乖待着", "那我坐着陪你", "不动啦～"];
  var GO_PHRASES = ["走咯～", "继续溜达～", "来啦来啦～"];

  /* localStorage 助手（隐私模式下降级为不持久化） */
  function storageGet(key, def) {
    try {
      var v = window.localStorage.getItem(key);
      return v === null ? def : v === "1";
    } catch (e) { return def; }
  }
  function storageSet(key, val) {
    try { window.localStorage.setItem(key, val ? "1" : "0"); } catch (e) {}
  }

  var host = document.createElement("div");
  host.id = "dsh-companion-pet";
  host.className = "dsh-pet";
  host.setAttribute("data-dsh-companion", "cat");

  var mover = document.createElement("div");
  mover.className = "pet-mover";
  mover.setAttribute("role", "button");
  mover.setAttribute("tabindex", "0");
  mover.setAttribute("aria-label", "摸摸小猫（停止 / 继续溜达）");

  var flipper = document.createElement("div");
  flipper.className = "pet-flipper";

  var img = document.createElement("img");
  img.className = "pet-img pet-figure";
  img.alt = "";
  img.draggable = false;
  var petIdx = 0;
  img.onerror = function () {
    petIdx += 1;
    if (petIdx < PET_CANDIDATES.length) {
      img.src = "/literary-theme/" + PET_CANDIDATES[petIdx];
    } else {
      flipper.innerHTML = SVG_FALLBACK; // 所有格式都缺失时回退占位
    }
  };
  flipper.appendChild(img);
  img.src = "/literary-theme/" + PET_CANDIDATES[0];

  mover.appendChild(flipper);
  host.appendChild(mover);

  var stopIdx = 0, goIdx = 0;

  function spawnHearts() {
    var glyphs = ["♥", "✦", "♥", "·", "♥"];
    for (var i = 0; i < 5; i++) {
      var s = document.createElement("span");
      s.className = "dsh-heart";
      s.textContent = glyphs[i % glyphs.length];
      s.style.setProperty("--dx", String(Math.round(Math.random() * 56 - 28)) + "px");
      s.style.animationDelay = (Math.random() * 0.12).toFixed(2) + "s";
      mover.appendChild(s);
      (function (el) {
        window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1500);
      })(s);
    }
  }

  function showBubble(text) {
    var old = mover.querySelector(".dsh-bubble");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var b = document.createElement("span");
    b.className = "dsh-bubble";
    b.textContent = text;
    mover.appendChild(b);
    (function (el) {
      window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2000);
    })(b);
  }

  function react(message) {
    host.classList.remove("is-petted");
    void host.offsetWidth; // 触发 reflow，让弹跳动画可以重新播放
    host.classList.add("is-petted");
    window.setTimeout(function () { host.classList.remove("is-petted"); }, 600);
    spawnHearts();
    showBubble(message);
  }

  /* --- 溜达引擎 --- */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var wander = reduceMotion ? null : createWander(mover, flipper);

  function createWander(mover, flipper) {
    var maxWander = Math.min(140, Math.max(60, window.innerWidth * 0.12));
    var minX = -maxWander;
    var baseX = 0, dir = -1;
    var speed = 24, stepFreq = 2.0, rockAmp = 5, bobAmp = 4; // 前进速度 / 步频 / 左右摇摆幅度(°) / 每步起伏(px)
    var last = null, elapsed = 0;
    var paused = false, rafPending = true;

    function loop(now) {
      rafPending = false;
      if (paused) return;
      var dt = last === null ? 0 : (now - last) / 1000;
      last = now;
      if (dt > 0.1) dt = 0.1; // 切后台回来防大跳
      elapsed += dt;

      baseX += dir * speed * dt;
      if (baseX <= minX) { baseX = minX; dir = 1; }
      else if (baseX >= 0) { baseX = 0; dir = -1; }

      // 行走步态：左右交替倾斜（rock，绕脚底摆动）+ 每步轻微起伏（bob）
      var phase = elapsed * stepFreq * Math.PI * 2;
      var rock = Math.sin(phase) * rockAmp;
      var bob = -Math.abs(Math.sin(phase)) * bobAmp;

      mover.style.transform =
        "translate3d(" + baseX.toFixed(2) + "px," + bob.toFixed(2) + "px,0) rotate(" + rock.toFixed(2) + "deg)";
      // 朝移动方向转身：往左走就镜像翻转（原图歪头朝右）
      flipper.style.transform = dir === 1 ? "scaleX(1)" : "scaleX(-1)";

      rafPending = true;
      requestAnimationFrame(loop);
    }

    function setPaused(p) {
      paused = p;
      if (p) {
        mover.style.transform = "translate3d(" + baseX.toFixed(2) + "px,0,0)"; // 坐正、落地
      } else if (!rafPending) {
        last = null;
        rafPending = true;
        requestAnimationFrame(loop);
      }
    }

    requestAnimationFrame(loop);
    return { setPaused: setPaused };
  }

  /* --- 点小猫：停止 / 继续溜达 + 摸头反应 --- */
  var paused = storageGet("dsh-pet-paused", false);
  if (wander && paused) wander.setPaused(true);

  function handlePet() {
    paused = !paused;
    storageSet("dsh-pet-paused", paused);
    if (wander) wander.setPaused(paused);
    if (paused) react(STOP_PHRASES[stopIdx++ % STOP_PHRASES.length]);
    else react(GO_PHRASES[goIdx++ % GO_PHRASES.length]);
  }

  mover.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    handlePet();
  });
  mover.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handlePet();
    }
  });

  /* --- 召唤 / 收起 的小图标 --- */
  var toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "dsh-pet-toggle";
  toggle.textContent = "🐈‍⬛";

  var hidden = storageGet("dsh-pet-hidden", false);
  function applyHidden() {
    host.classList.toggle("is-hidden", hidden);
    toggle.classList.toggle("is-hidden", hidden);
    toggle.setAttribute("aria-label", hidden ? "召唤小猫" : "收起小猫");
    toggle.title = hidden ? "召唤小猫" : "收起小猫";
    if (wander) wander.setPaused(hidden ? true : paused);
  }
  applyHidden();

  toggle.addEventListener("click", function () {
    hidden = !hidden;
    storageSet("dsh-pet-hidden", hidden);
    applyHidden();
  });

  (document.body || document.documentElement).appendChild(host);
  (document.body || document.documentElement).appendChild(toggle);
})();
