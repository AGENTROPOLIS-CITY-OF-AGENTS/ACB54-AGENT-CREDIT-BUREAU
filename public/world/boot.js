(function () {
  var log = document.getElementById("bootlog"), box = document.getElementById("boot"), done = false, t0 = Date.now();
  function line(msg, err) { var li = document.createElement("li"); li.textContent = msg + "  (" + ((Date.now() - t0) / 1000).toFixed(1) + " s)"; if (err) li.className = "err"; log.appendChild(li); }
  function fail(msg) { if (done) return; done = true; line(msg, true); line("Please send a screenshot of this screen.", true); box.className = "failed"; document.body.classList.add("no3d"); }
  window.ACB54_BOOT = { log: function (m) { if (!done) line(m); }, fail: fail, ready: function () { if (done) return; done = true; document.body.classList.add("ready"); } };
  window.addEventListener("error", function (e) { fail("Script error: " + (e.message || "unknown") + (e.filename ? " in " + e.filename.split("/").pop() + ":" + e.lineno : "")); });
  window.addEventListener("unhandledrejection", function (e) { fail("Error: " + (e.reason && e.reason.message ? e.reason.message : String(e.reason))); });
  setTimeout(function () { if (!done) fail("Still starting after 25 seconds."); }, 25000);
  document.getElementById("retry").onclick = function () { location.reload(); };
  document.getElementById("retry-lite").onclick = function () { try { location.hash = "lite"; } catch (e) {} location.reload(); };
  function load(src, next) {
    var s = document.createElement("script"); s.src = src;
    s.onload = next; s.onerror = function () { fail("Could not load " + src + "."); };
    document.body.appendChild(s);
  }
  function start() {
    line("Loading the 3D engine");
    load("three-bundle.js", function () {
      if (!window.THREE) { fail("The 3D engine loaded but did not start."); return; }
      line("Engine ready (three.js r" + window.THREE.REVISION + ")");
      setTimeout(function () { load("world.js", function () {}); }, 30);
    });
  }
  /* let the page paint first, as the old bureau page did */
  if (window.requestAnimationFrame) requestAnimationFrame(function () { setTimeout(start, 60); }); else setTimeout(start, 60);
})();
