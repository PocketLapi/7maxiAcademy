(function () {
  let S = window.SITE;
  let $ = (selector, root) => (root || document).querySelector(selector);
  let $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  function esc(text) {
    let map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return String(text).replace(/[&<>"']/g, (c) => map[c]);
  }
  function isGroupLink(url) {
    return /^https:\/\/chat\.whatsapp\.com\/\S+$/.test(url || "");
  }
  function findTrack(id) {
    return S.tracks.find((t) => t.id === id) || null;
  }

  // 1. Fill the text that comes from config.js
  $$("[data-site]").forEach((el) => {
    let value = S[el.getAttribute("data-site")];
    if (value) el.textContent = value;
  });

  // 2. Phone links: support line (call) and WhatsApp chat
  let waText = encodeURIComponent("Hello 7maxi, I would like to ask about ");
  let waLink = "https://wa.me/" + S.supportPhone.replace(/[^0-9]/g, "") + "?text=" + waText;
  $$("a[data-tel]").forEach((a) => { a.href = "tel:" + S.supportPhone; });
  $$("a[data-wa]").forEach((a) => { a.href = waLink; a.target = "_blank"; a.rel = "noopener"; });

  // 3. Scrolling banner
  let marquee = $("#marquee");
  let item =
    '<span class="mq-item"><strong>' + esc(S.marquee) + "</strong> " +
    '<a href="' + waLink + '" target="_blank" rel="noopener">WhatsApp ' + esc(S.supportDisplay) + "</a></span>" +
    '<span class="mq-dot" aria-hidden="true">&bull;</span>';
  let half = "";
  for (let i = 0; i < 4; i++) half += i === 0 ? item : item.replace('class="mq-item"', 'class="mq-item mq-rep"');
  marquee.innerHTML =
    '<div class="mq-track"><div class="mq-half">' + half + '</div>' +
    '<div class="mq-half" aria-hidden="true">' + half + "</div></div>";

  // 4. Photo: the <img> tags live in index.html (change their src there).
  // If an image fails to load, show the initial instead.
  $$(".avatar img").forEach((img) => {
    let fallback = () => { img.parentNode.textContent = img.dataset.initial || "S"; };
    img.addEventListener("error", fallback);
    if (img.complete && img.naturalWidth === 0) fallback();
  });

  // 5. Countdown to the real start date
  let startsAt = new Date(S.startsAt).getTime();
  let countdown = $("#countdown");
  function tick() {
    let diff = startsAt - Date.now();
    if (!startsAt || diff <= 0) { countdown.hidden = true; return false; }
    let pad = (n) => String(n).padStart(2, "0");
    $("#cd-d").textContent = Math.floor(diff / 864e5);
    $("#cd-h").textContent = pad(Math.floor(diff / 36e5) % 24);
    $("#cd-m").textContent = pad(Math.floor(diff / 6e4) % 60);
    $("#cd-s").textContent = pad(Math.floor(diff / 1e3) % 60);
    countdown.hidden = false;
    return true;
  }
  if (tick()) {
    let timer = setInterval(() => { if (!tick()) clearInterval(timer); }, 1000);
  }

  // 6. Dark / light theme
  let root = document.documentElement;
  let themeBtn = $("#theme-toggle");
  function paintThemeButton() {
    let dark = root.getAttribute("data-theme") === "dark";
    themeBtn.textContent = dark ? "☀" : "☾";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }
  themeBtn.addEventListener("click", () => {
    let goDark = root.getAttribute("data-theme") !== "dark";
    if (goDark) root.setAttribute("data-theme", "dark");
    else root.removeAttribute("data-theme");
    try { localStorage.setItem("7maxi-theme", goDark ? "dark" : "light"); } catch (e) {}
    paintThemeButton();
  });
  paintThemeButton();

  // 7. Track cards
  $("#cards").innerHTML = S.tracks.map((t, i) =>
    '<article class="card">' +
      '<div class="card-top">' +
        '<span class="card-label">Track ' + (i + 1) + "</span>" +
        '<h3 class="card-name">' + esc(t.name) + "</h3>" +
      "</div>" +
      '<div class="card-body">' +
        '<p class="card-tag">' + esc(t.tag) + "</p>" +
        '<p class="card-promise">' + esc(t.promise) + "</p>" +
        '<ul class="chips">' + t.meta.map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul>" +
        '<div class="card-foot">' +
          '<div class="price">' + esc(t.price) + "</div>" +
          '<button class="btn btn-blue" data-open-form data-track="' + esc(t.id) + '">Join this track</button>' +
          '<a class="card-link" href="#detail-' + esc(t.id) + '">See what you will learn</a>' +
        "</div>" +
      "</div>" +
    "</article>"
  ).join("");

  // 8. Track detail blocks
  $("#details").innerHTML = S.tracks.map((t) =>
    '<article class="detail" id="detail-' + esc(t.id) + '">' +
      "<h3>" + esc(t.name) + " &middot; " + esc(t.price) + "</h3>" +
      '<div class="detail-cols">' +
        '<div><h4>You will learn to</h4><ul class="ticks">' +
          t.outcomes.map((o) => "<li>" + esc(o) + "</li>").join("") +
        "</ul></div>" +
        '<div><h4>This is for you if</h4><ul class="ticks">' +
          t.forWho.map((o) => "<li>" + esc(o) + "</li>").join("") +
        "</ul></div>" +
      "</div>" +
      '<button class="btn btn-blue" data-open-form data-track="' + esc(t.id) + '">Join this track</button>' +
    "</article>"
  ).join("");

  // 9. Track choices in the form
  let select = $("#f-track");
  select.innerHTML =
    '<option value="">Choose a track…</option>' +
    S.tracks.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.name) + "</option>").join("");

  // 10. "Register interest" and "Join this track" buttons go to the form
  let form = $("#interest");
  let done = $("#done");
  let errorBox = $("#form-error");
  let submitBtn = $("#submit-btn");

  function resetForm() {
    form.hidden = false;
    done.hidden = true;
    errorBox.hidden = true;
    submitBtn.disabled = false;
    submitBtn.textContent = "Join the WhatsApp group";
  }
  function goToForm(trackId) {
    if (!done.hidden) { form.reset(); resetForm(); }
    if (trackId) select.value = trackId;
    $("#register").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $("#f-name").focus({ preventScroll: true }), 450);
  }
  document.addEventListener("click", (e) => {
    let opener = e.target.closest("[data-open-form]");
    if (opener) goToForm(opener.getAttribute("data-track"));
  });
  $("#again-btn").addEventListener("click", () => {
    form.reset();
    resetForm();
    $("#f-name").focus();
  });

  // 11. Submit: check, save the lead, then go to the WhatsApp group
  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let name = $("#f-name").value.trim();
    let digits = $("#f-phone").value.replace(/[^0-9]/g, "");
    let track = findTrack(select.value);

    if (name.length < 2) return showError("Please enter your name.");
    if (digits.length < 8 || digits.length > 15) return showError("Please enter a valid WhatsApp number.");
    if (!track) return showError("Please choose a track.");

    errorBox.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Saving…";

    // Netlify Forms saves the lead. If saving fails, the student still goes to the group.
    let body = new URLSearchParams(new FormData(form)).toString();
    let controller = new AbortController();
    let timer = setTimeout(() => controller.abort(), 5000);
    fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body,
      signal: controller.signal,
    })
      .catch(() => {})
      .then(() => {
        clearTimeout(timer);
        showDone(name, track);
      });
  });

  function showDone(name, track) {
    let first = name.split(/\s+/)[0];
    let link = $("#done-link");
    form.hidden = true;
    done.hidden = false;
    $("#done-title").textContent = "You're in, " + first + "!";

    if (isGroupLink(track.whatsapp)) {
      $("#done-text").textContent = "Taking you to the " + track.name + " WhatsApp group…";
      link.href = track.whatsapp;
      link.hidden = false;
      setTimeout(() => { window.location.href = track.whatsapp; }, 1500);
    } else {
      $("#done-text").textContent =
        "We have saved your interest in " + track.name +
        ". The WhatsApp group link is not ready yet, so we will send it to your number.";
      link.hidden = true;
    }
  }
})();