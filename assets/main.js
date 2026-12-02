/* 白屿小站 · 交互脚本（零依赖） */
(function () {
  "use strict";

  /* ---------- 主题切换 ---------- */
  var btn = document.getElementById("theme-btn");
  if (btn) {
    btn.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("site-theme", next); } catch (e) {}
    });
  }

  /* ---------- 首页搜索 ---------- */
  var input = document.getElementById("search");
  if (input) {
    var items = Array.prototype.slice.call(document.querySelectorAll(".post-item"));
    var groups = Array.prototype.slice.call(document.querySelectorAll(".year-group"));
    var noResult = document.getElementById("no-result");

    function filter() {
      var q = input.value.trim().toLowerCase();
      var shown = 0;
      items.forEach(function (el) {
        var hit = !q || (el.getAttribute("data-search") || "").indexOf(q) > -1;
        el.style.display = hit ? "" : "none";
        if (hit) shown++;
      });
      groups.forEach(function (g) {
        var any = Array.prototype.some.call(g.querySelectorAll(".post-item"), function (el) {
          return el.style.display !== "none";
        });
        g.style.display = any ? "" : "none";
      });
      if (noResult) noResult.hidden = !(q && shown === 0);
    }

    input.addEventListener("input", filter);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.activeElement === input) {
        input.value = "";
        filter();
        input.blur();
      }
    });
  }
})();
