(function () {
  "use strict";
  var DATA = globalThis.WattchData;
  var input = document.getElementById("kwh");
  var status = document.getElementById("status");
  var built = document.getElementById("built");
  var def = (DATA && DATA.defaultKwh) || 1100;
  if (DATA) built.textContent = DATA.readOn;

  chrome.storage.local.get({ kwh: def }, function (v) { input.value = v.kwh; });

  document.getElementById("f").addEventListener("submit", function (e) {
    e.preventDefault();
    var n = Math.round(Number(input.value));
    if (!isFinite(n) || n < 100 || n > 5000) {
      status.textContent = "Pick a number from 100 to 5,000.";
      return;
    }
    chrome.storage.local.set({ kwh: n }, function () {
      status.textContent = "Saved. Prices on the page now use " + n.toLocaleString("en-US") + " kWh.";
    });
  });
})();
