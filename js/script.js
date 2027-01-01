// ---- browser chrome, overscroll colours and theme fade (lessons from upstreamprogram.org) ----
const isSafari = "GestureEvent" in window; // Safari on Mac, iPhone and iPad
const isMacSafari = isSafari && !(window.CSS && CSS.supports("-webkit-touch-callout", "none"));

// Keep the browser's own tint (phone address bar / top strip) in step with the chosen theme, not the device setting.
function paintBrowserChrome() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    const color = dark ? "#0b1424" : "#faf8f4";
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    document.head.appendChild(meta);
}
paintBrowserChrome();

// Smooth scrolling and the navbar's fade start only after the browser has put a refreshed page back where it was (see html.settled in style.css)
window.addEventListener("load", () => setTimeout(() => document.documentElement.classList.add("settled"), 150));
window.addEventListener("pagehide", () => {
    try { const key = "scrolled:" + location.pathname; if (window.scrollY > 8) sessionStorage.setItem(key, "1"); else sessionStorage.removeItem(key); } catch (e) {}
});

// Colour of the stretched area when the page is pulled past an end: page colour in the top half, footer colour in the bottom half.
// (Safari fills that area with one flat colour taken from html/body, so it is switched as you scroll. Set on just those two: a variable here would restyle the whole page.)
(function () {
    const root = document.documentElement;
    if (isMacSafari) {
        // Safari on Mac colours its top bar from html/body, so there the footer colour past the end comes from a block behind the page
        if (!document.querySelector(".site-footer")) return;
        const block = document.createElement("div");
        block.className = "past-end";
        block.setAttribute("aria-hidden", "true");
        document.body.appendChild(block);
        return;
    }
    let last = false;
    // While the page is pinched, the area around it keeps the page colour the whole time. Zooming changes the scroll numbers, so they would flip the colour
    // halfway. It starts when a second finger lands and ends once the zoom is back to normal and the bounce is over.
    let fingers = false, gesture = false, heldUntil = 0, release;
    const pinched = () => fingers || gesture || performance.now() < heldUntil || Math.abs((window.visualViewport ? window.visualViewport.scale : 1) - 1) > .01;
    const hold = () => { heldUntil = performance.now() + 700; clearTimeout(release); release = setTimeout(setEdge, 720); setEdge(); };
    const setEdge = () => {
        const max = root.scrollHeight - window.innerHeight, left = max - window.scrollY;
        const end = !pinched() && left < max / 2; // early enough that Safari has finished fading to it before anyone reaches the end
        if (end === last) return;
        last = end;
        [root, document.body].forEach((el) => { el.style.backgroundColor = end ? "var(--foot)" : ""; });
    };
    let ticking = false;
    const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; setEdge(); }); } };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("load", setEdge);
    window.addEventListener("pageshow", setEdge);
    const on = (type, fn) => window.addEventListener(type, fn, { passive: true });
    on("touchstart", (e) => { if (e.touches.length > 1) { fingers = true; hold(); } else gesture = false; });
    ["touchend", "touchcancel"].forEach((t) => on(t, (e) => { if (fingers && e.touches.length < 2) { fingers = false; hold(); } }));
    on("gesturestart", () => { gesture = true; hold(); });
    on("gestureend", () => { gesture = false; hold(); });
    if (window.visualViewport) window.visualViewport.addEventListener("resize", () => { if (pinched()) hold(); else setEdge(); });
    setEdge();
})();

// Safari re-reads its top strip colour only when a pinned element is added or removed, so while colours fade, swap one tiny
// invisible pinned element for another on every frame: the strip then follows the fade.
let followRun = 0;
function followFade(ms) {
    if (!isSafari) return;
    const page = document.querySelector("main") || document.body;
    const run = ++followRun, end = performance.now() + ms;
    let dot;
    const step = (now) => {
        if (dot) dot.remove();
        if (run !== followRun) return;
        if (now > end) { paintBrowserChrome(); return; }
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = getComputedStyle(document.querySelector(".backdrop") || document.body).backgroundColor;
        dot = document.createElement("div");
        dot.setAttribute("aria-hidden", "true");
        dot.style.cssText = "position:fixed;left:0;top:50%;width:1px;height:1px;pointer-events:none";
        document.body.appendChild(dot);
        requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

// Marks text that has its parent's colour in both modes (see .shares-colour in style.css). Both modes are read without anything being drawn in between.
function markSharedColours(toDark) {
    const root = document.documentElement, all = [document.body, ...document.body.querySelectorAll("*")];
    const read = () => all.map((el) => getComputedStyle(el).color);
    const set = (dark) => { if (dark) root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme"); };
    root.classList.add("theme-measure");
    const from = read();
    set(toDark);
    const to = read();
    set(!toDark);
    const place = new Map(all.map((el, i) => [el, i]));
    all.forEach((el, i) => {
        const p = place.get(el.parentElement);
        el.classList.toggle("shares-colour", p !== undefined && from[i] === from[p] && to[i] === to[p]);
    });
    void root.offsetWidth;
    root.classList.remove("theme-measure");
}

(() => {
    const header = document.querySelector(".site-header");
    const btn = document.querySelector(".menu-btn");
    const nav = document.querySelector(".site-nav");

    // Mobile menu
    let menuTimer;
    const setMenu = (open, animate = true) => {
        clearTimeout(menuTimer);
        nav.classList.toggle("moving", animate); // fade only when a person opens or closes it, never when the window is resized
        if (animate) menuTimer = setTimeout(() => nav.classList.remove("moving"), 400);
        btn.setAttribute("aria-expanded", String(open));
        nav.classList.toggle("open", open);
    };
    window.matchMedia("(max-width: 760px)").addEventListener("change", () => setMenu(false, false));
    btn.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

    // Header shadow once scrolled
    const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    // Footer year
    document.querySelectorAll(".current-year").forEach((el) => { el.textContent = new Date().getFullYear(); });

    // Scroll reveal: every piece (heading, timeline step, card) fades in as it arrives, wherever it sits in a tall section
    const waiting = new Set(document.querySelectorAll(".reveal"));
    if ("IntersectionObserver" in window) {
        let io, opening = false, last = 0, speed = 0, y = window.scrollY, at = 0;
        window.addEventListener("scroll", () => { // px per millisecond
            const now = performance.now(), to = window.scrollY;
            speed = Math.abs(to - y) / Math.min(Math.max(now - at, 8), 50); y = to; at = now;
        }, { passive: true });
        const show = (entries) => entries.filter((en) => en.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left).forEach((en) => {
            const el = en.target;
            io.unobserve(el); waiting.delete(el);
            // pieces that arrive together follow one another, top to bottom, then left to right. Pieces already scrolled past don't hold up the rest
            // The faster the scroll, the shorter the fade; at a flick, pieces are simply there, so the page never lags behind
            const now = performance.now(), calm = now - at > 120 ? 1 : Math.min(1, Math.max(0, (3 - speed) / 1.8));
            if (opening || calm < .15 || en.boundingClientRect.bottom < 0) { el.classList.remove("reveal"); return; }
            last = Math.min(Math.max(now, last + 40 * calm), now + 160 * calm);
            el.style.transitionDelay = Math.round(last - now) + "ms";
            el.style.transitionDuration = `${.4 * calm}s, ${.55 * calm}s`;
            el.classList.add("in");
            el.addEventListener("transitionend", function done(e) { // finished: back to the piece's own styles
                if (e.target !== el || e.propertyName !== "transform") return;
                el.removeEventListener("transitionend", done);
                el.classList.remove("reveal", "in"); el.style.transitionDelay = el.style.transitionDuration = "";
            });
        });
        // "line" is how far up from the bottom of the screen (in %) a piece must come. Anything above the screen counts as arrived
        const watch = (line) => { if (io) io.disconnect(); io = new IntersectionObserver(show, { rootMargin: `100000px 0px ${-line}% 0px` }); waiting.forEach((el) => io.observe(el)); };
        const page = document.documentElement, atTop = window.scrollY < 5 && page.scrollHeight > window.innerHeight + 100;
        // Home: pieces peeking in under the hero wait for the first scroll, so their fade is seen. Every other page: whatever is on screen as it opens is simply there
        const hero = document.querySelector(".hero");
        opening = atTop && !hero;
        watch(!atTop ? 6 : hero ? 30 : -5);
        if (atTop) window.addEventListener("scroll", () => { opening = false; watch(6); }, { once: true, passive: true });
    } else {
        waiting.forEach((el) => el.classList.add("in"));
    }

    // Count-up stats
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll("[data-count]").forEach((el) => {
        if (reduce || !("IntersectionObserver" in window)) return;
        const target = Number(el.dataset.count);
        const final = el.textContent;
        const suffix = el.dataset.suffix ?? "+";
        const io = new IntersectionObserver(([en]) => {
            if (!en.isIntersecting) return;
            io.disconnect();
            const start = performance.now();
            const tick = (now) => {
                const p = Math.min((now - start) / 1100, 1);
                const v = Math.round(target * (1 - Math.pow(1 - p, 3)));
                el.textContent = p < 1 ? v.toLocaleString() + suffix : final;
                if (p < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        }, { threshold: 0.6, rootMargin: "0px 0px -6% 0px" }); // counts while its card fades in
        io.observe(el);
    });

    // Press strip: its cards are copied from the Media page, so Media is the only place to edit them.
    // The cards already in index.html are the fallback if Media can't be loaded.
    const vp = document.querySelector(".strip-viewport");
    const copyFromMedia = async () => {
        const res = await fetch("/media", { signal: AbortSignal.timeout(4000) });
        if (!res.ok) return;
        const page = new DOMParser().parseFromString(await res.text(), "text/html");
        const shots = [...page.querySelectorAll(".shots .shot")];
        if (shots.length < 3) return;
        const card = (shot, copy) => { // the strip holds the set twice, so it can loop; the second set is hidden from screen readers
            const a = document.createElement("a"), img = shot.querySelector("img").cloneNode(), name = document.createElement("span");
            a.className = "strip-card"; a.href = shot.getAttribute("href"); a.target = "_blank"; a.rel = "noopener";
            name.textContent = shot.querySelector(".cap span").textContent;
            if (copy) { a.setAttribute("aria-hidden", "true"); a.tabIndex = -1; img.alt = ""; }
            a.append(img, name);
            return a;
        };
        const fresh = [...shots.map((s) => card(s, false)), ...shots.map((s) => card(s, true))];
        const key = (els) => els.map((el) => el.href + el.querySelector("img").getAttribute("src") + el.textContent.trim()).join("|");
        const track = vp.querySelector(".strip-track");
        if (key(fresh) !== key([...track.children])) track.replaceChildren(...fresh);
    };
    // Slow auto-scroll; pauses only when you linger on it or scroll it sideways
    const runStrip = () => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        // A third copy of the set keeps very wide screens from reaching the end of the track
        const count = vp.querySelectorAll(".strip-card:not([aria-hidden])").length;
        vp.querySelector(".strip-track").append(...[...vp.querySelectorAll(".strip-card[aria-hidden]")].map((c) => c.cloneNode(true)));
        const cards = vp.querySelectorAll(".strip-card");
        const half = () => cards[count].offsetLeft - cards[0].offsetLeft; // width of one full set
        // Loop around the middle of the track so there is room to swipe back as well as forward; the copies are identical
        const lo = () => Math.max(0, (half() - vp.clientWidth) / 2);
        const wrap = (x, h) => { const l = lo(); if (h > 0) { while (x >= l + h) x -= h; while (x < l) x += h; } return x; };
        // Open with the card named in data-first (index.html) on the left, in line with the name in the header
        const brand = document.querySelector(".brand");
        const inset = () => (brand ? Math.max(0, brand.getBoundingClientRect().left) : 24);
        const first = [...cards].find((c) => c.textContent.trim() === vp.dataset.first) || cards[0];
        let size = half(), width = vp.clientWidth, edge = inset();
        vp.scrollLeft = wrap(first.offsetLeft - cards[0].offsetLeft - edge, size);
        let pos = vp.scrollLeft, set = pos, last = performance.now(), hover = false, hold = 0, dwell = 0;
        // Load both copies of every image before the strip is reached, so a jump between copies never shows an empty card
        const near = new IntersectionObserver((es) => {
            if (!es.some((e) => e.isIntersecting)) return;
            near.disconnect();
            vp.querySelectorAll("img").forEach((img) => { img.decoding = "sync"; img.loading = "eager"; });
        }, { rootMargin: "1200px 0px" });
        near.observe(vp);
        // Hold still until the strip is on screen, so it opens on the first card
        let seen = false;
        new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; }, { threshold: 0.4 }).observe(vp);
        const touch = () => { hold = performance.now() + 1200; };
        // Mouse: pause once the pointer lingers (not when merely passing over), and allow click-drag scrolling
        // Pause shortly after the mouse lands on the strip; leaving it or scrolling the page releases it
        let pending = false;
        const arm = (e) => {
            if (e.pointerType !== "mouse" || hover || pending) return;
            pending = true;
            dwell = setTimeout(() => { pending = false; hover = true; }, 120);
        };
        const release = () => { clearTimeout(dwell); pending = false; hover = false; hold = Math.min(hold, performance.now() + 300); };
        vp.addEventListener("pointerenter", arm);
        vp.addEventListener("pointermove", arm);
        vp.addEventListener("pointerleave", release);
        window.addEventListener("scroll", release, { passive: true });
        window.addEventListener("blur", release);
        let drag = null, moved = false;
        vp.addEventListener("pointerdown", (e) => {
            if (e.pointerType !== "mouse" || e.button) return;
            drag = { x: e.clientX, left: vp.scrollLeft }; moved = false;
        });
        window.addEventListener("pointermove", (e) => {
            if (!drag) return;
            if (Math.abs(e.clientX - drag.x) > 4) moved = true;
            if (moved) { vp.scrollLeft = drag.left - (e.clientX - drag.x); touch(); }
        });
        window.addEventListener("pointerup", () => { if (drag && moved) touch(); drag = null; });
        vp.addEventListener("click", (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
        vp.addEventListener("dragstart", (e) => e.preventDefault());
        vp.addEventListener("keydown", touch);
        const tick = (now) => {
            const dt = Math.min(now - last, 64); last = now;
            // Any scroll we didn't cause (swipe, wheel, momentum, scrollbar) means the visitor is steering
            if (Math.abs(vp.scrollLeft - set) > 1.5) touch();
            const h = half();
            // Window resized: keep the same card on the left
            if (h !== size || vp.clientWidth !== width) {
                if (size > 0) pos = vp.scrollLeft = wrap((vp.scrollLeft + edge) / size * h - inset(), h);
                size = h; width = vp.clientWidth; edge = inset();
            }
            // Keyboard focus pauses too, but a mouse click leaving focus on a card must not freeze it
            const kbd = vp.contains(document.activeElement) && document.activeElement.matches(":focus-visible");
            if (hover || kbd || now < hold || drag || !seen) pos = vp.scrollLeft;
            else pos += dt * 0.04;
            pos = wrap(pos, h);
            if (Math.abs(vp.scrollLeft - pos) > 0.01) vp.scrollLeft = pos;
            set = vp.scrollLeft;
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    };
    if (vp) copyFromMedia().catch(() => {}).then(runStrip);

    // Dark mode toggle (saved choice is applied early by a tiny inline script in each page's <head>)
    (() => {
        const btns = document.querySelectorAll(".theme-toggle, .theme-dock"); // the floating one, and the third circle in the footer
        if (!btns.length) return;
        // only one shows at a time: the floating one steps aside while the footer is on screen
        const float = document.querySelector(".theme-toggle"), foot = document.querySelector(".site-footer");
        if (float && foot && "IntersectionObserver" in window) new IntersectionObserver((en) => float.classList.toggle("docked", en[en.length - 1].isIntersecting)).observe(foot);
        const root = document.documentElement;
        let fadeTimer, lastSwitch;
        const sync = () => {
            const dark = root.getAttribute("data-theme") === "dark";
            btns.forEach((b) => {
                b.setAttribute("aria-pressed", dark);
                b.setAttribute("aria-label", dark ? "Switch to Light Mode" : "Switch to Dark Mode");
            });
        };
        btns.forEach((b) => b.addEventListener("click", () => {
            const dark = root.getAttribute("data-theme") !== "dark";
            try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch (e) {}
            const swap = () => {
                if (dark) root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme");
                sync();
                paintBrowserChrome();
            };
            const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            // A view transition crossfades a picture of the whole page, gradients and images included (plain colour transitions
            // cannot fade gradients, which then pop in halfway). It stops at Safari's bars, so phones and Safari fade the live colours instead.
            const live = isSafari || window.matchMedia("(max-width: 860px)").matches;
            if (!calm && !live && document.startViewTransition) {
                root.classList.add("theme-vt");
                const vt = document.startViewTransition(swap);
                lastSwitch = vt;
                vt.finished.finally(() => { if (lastSwitch === vt) root.classList.remove("theme-vt"); }); // a quick second click keeps it on
            } else if (!calm) {
                markSharedColours(dark);
                root.classList.add("theme-switching");
                void root.offsetWidth; // start from the old colours
                swap();
                followFade(700);
                clearTimeout(fadeTimer);
                fadeTimer = setTimeout(() => root.classList.remove("theme-switching"), 600);
            } else {
                swap();
                followFade(200);
            }
        }));
        const apply = () => {
            let dark = false;
            try { dark = localStorage.getItem("theme") === "dark"; } catch (e) {}
            if (dark) root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme");
            paintBrowserChrome();
            sync();
        };
        window.addEventListener("pageshow", (e) => { if (e.persisted) { apply(); followFade(200); } });
        window.addEventListener("storage", (e) => { if (e.key === "theme") { apply(); followFade(200); } });
        sync();
    })();
})();

// ---- contact form (same behaviour as the UpSTREAM contact page): posts to a Google Apps Script web app that emails the message ----
(function () {
    const form = document.getElementById("contact-form");
    if (!form) return;
    const status = form.querySelector(".form-status");
    const btn = form.querySelector('button[type="submit"]');
    let sending = false;

    form.querySelectorAll("[required]").forEach((f) => { // red asterisk after each required label
        const label = f.closest(".field") && f.closest(".field").querySelector(":scope > label");
        if (!label || label.querySelector(".req")) return;
        const star = document.createElement("span");
        star.className = "req"; star.setAttribute("aria-hidden", "true"); star.textContent = " *";
        label.appendChild(star);
    });

    const mark = (field, bad) => { // an invalid field just gets a red box
        const wrap = field.closest(".field");
        if (wrap && wrap.querySelectorAll("input, textarea").length === 1) wrap.classList.toggle("has-error", bad);
        field.setAttribute("aria-invalid", bad ? "true" : "false");
    };
    const check = (f) => {
        const v = f.value.trim();
        const bad = (f.required && !v) || (v && f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
        mark(f, bad);
        return !bad;
    };
    form.addEventListener("input", (e) => { if (e.target.matches("[aria-invalid=true]")) check(e.target); });
    form.addEventListener("focusout", (e) => { if (e.target.matches("input[required], textarea[required]")) check(e.target); });

    const show = (text, cls) => { status.hidden = false; status.className = "form-status " + cls; status.textContent = text; };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (sending) return;
        let first = null;
        form.querySelectorAll("input[required], textarea[required]").forEach((f) => { if (!check(f) && !first) first = f; });
        if (first) { first.focus(); return; }
        const done = () => { form.reset(); show("Kevin will read your message and get back to you soon.", "is-ok"); };
        if (form.elements.website.value) { done(); return; } // spam trap: visitors never fill this in

        const body = new URLSearchParams();
        body.append("name", [...form.querySelectorAll("[data-join=name]")].map((f) => f.value.trim()).filter(Boolean).join(" "));
        body.append("email", form.elements.email.value.trim());
        body.append("message", form.elements.message.value.trim());
        body.append("website", "");

        sending = true; btn.disabled = true;
        status.hidden = false; status.className = "form-status is-sending";
        status.innerHTML = '<span class="spinner" aria-hidden="true"></span>Sending…';
        // The reply can't be read from another site, so a request that goes out counts as sent; "Sending…" shows for at least 1.25s.
        const request = fetch(form.action, { method: "POST", mode: "no-cors", body, keepalive: true }).then(() => true, () => false);
        const [, ok] = await Promise.all([wait(1250), request]);
        sending = false; btn.disabled = false;
        if (ok) done(); else show("Something went wrong. Please email kevinjxc@berkeley.edu instead.", "is-error");
    });
})();

// ---- home page: the gold shape behind the photo appears with the photo, never before it ----
(function () {
    const hero = document.querySelector(".hero-photo"), img = hero && hero.querySelector("img");
    if (img) img.decode().catch(() => {}).then(() => hero.classList.add("ready"));
})();

// ---- about page: photo carousel (after the UpSTREAM site) and the Short / Medium / Long biography ----
(function () {
    const show = document.querySelector(".bio-photo.slideshow");
    if (show) {
        const slides = [...show.querySelectorAll("img")];
        if (slides.length > 1) {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            let current = 0;
            // the whole photo is one see-through button on top of the deck: click, tap, or use the keyboard. Nothing sits under the photos.
            const next = document.createElement("button");
            next.type = "button";
            next.className = "deck";
            next.setAttribute("aria-label", "Next photo");
            next.addEventListener("click", () => go(current + 1));
            next.addEventListener("keydown", (e) => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step) { e.preventDefault(); go(current + step); } });
            show.appendChild(next);
            const n = slides.length;
            function go(i) {
                const prev = current;
                if (i !== current) show.classList.add("ready"); // clicked before the rest had loaded
                current = (i + n) % n;
                if (!reduce && prev !== current && (prev + 1) % n === current) {
                    const out = slides[prev]; // the top card is dealt off to the side, then slips behind the deck
                    out.style.setProperty("--dir", Math.random() < .5 ? -1 : 1); out.classList.remove("fling"); void out.offsetWidth; out.classList.add("fling");
                }
                const top = slides[current];
                if (top.classList.contains("fling")) { // clicking fast: this photo is still flying off, so it glides back from wherever it is now
                    top.style.transform = getComputedStyle(top).transform; top.style.transition = "none"; top.classList.remove("fling");
                    void top.offsetWidth; top.style.transition = top.style.transform = "";
                }
                slides.forEach((s, k) => {
                    const p = (k - current + n) % n;
                    s.dataset.pos = p;
                    s.classList.toggle("active", p === 0);
                });
            }
            show.addEventListener("animationend", (e) => { if (e.animationName === "bio-fling") e.target.classList.remove("fling"); });
            go(0);
            // show the photos behind the front one only once all of them can be drawn at once (a photo that fails to load doesn't hold up the rest)
            const drawn = (img) => { img.loading = "eager"; return img.decode().catch(() => {}); };
            drawn(slides[0]).then(() => Promise.all(slides.slice(1).map(drawn))).then(() => show.classList.add("ready"));
        }
    }
})();

/* Highlighter: draw each <mark> once it scrolls into view */
(function () {
    const marks = document.querySelectorAll("mark");
    if (!marks.length) return;
    marks.forEach((m) => { const n = m.nextSibling; if (n && /^[,.;:!?)\u2019\u201d]/.test(n.nodeValue || "")) m.classList.add("snug"); }); // the ink stops at the word, never under the comma that follows
    if (!("IntersectionObserver" in window)) { marks.forEach((m) => m.classList.add("lit")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("lit"); io.unobserve(e.target);
    }), { rootMargin: "0px 0px -10% 0px" });
    marks.forEach((m) => io.observe(m));
})();

// ---- no floating last lines: on tablets and up, a paragraph that would end on 1-3 words is narrowed just enough to end on a fuller line ----
(function () {
    const paras = [...document.querySelectorAll("main p, .how dd")].filter((p) => !p.closest(".sheet, .strip-viewport, .visually-hidden, .band-note, form") && !p.querySelector("br, .btn"));
    if (!paras.length) return;
    const wide = window.matchMedia("(min-width: 641px)");
    const range = document.createRange();

    // the last line: how many words it holds, and how much of the paragraph's width it fills
    const lastLine = (p, full) => {
        const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), words = [];
        let open = false, n;
        while ((n = walk.nextNode())) {
            for (const m of n.data.matchAll(/(\s+)|(\S+)/g)) { // a word can span two nodes (a link followed by a full stop)
                if (m[1]) { open = false; continue; }
                range.setStart(n, m.index); range.setEnd(n, m.index + m[2].length);
                const rects = range.getClientRects(), r = rects[rects.length - 1];
                if (!r) continue;
                if (open) words[words.length - 1].right = r.right;
                else words.push({ mid: (r.top + r.bottom) / 2, left: r.left, right: r.right });
                open = true;
            }
        }
        if (words.length < 8) return null;
        const end = words[words.length - 1], line = words.filter((x) => Math.abs(x.mid - end.mid) < 9);
        if (line.length === words.length) return null; // one line only
        return { count: line.length, fill: (end.right - line[0].left) / full };
    };
    const good = (l) => !l || l.count > 3 || l.fill >= .6; // in a narrow card, three long words can still fill the line

    const tidy = () => {
        paras.forEach((p) => { p.style.maxWidth = ""; });
        if (!wide.matches) return;
        paras.filter((p) => p.offsetParent).map((p) => [p, p.clientWidth]).forEach(([p, full]) => {
            let l = lastLine(p, full);
            if (good(l)) return;
            let best = l.fill, pick = "";
            for (let k = .985; k >= .8; k -= .015) {
                p.style.maxWidth = Math.floor(full * k) + "px";
                l = lastLine(p, full);
                if (good(l)) return;
                if (l.fill > best) { best = l.fill; pick = p.style.maxWidth; }
            }
            p.style.maxWidth = pick; // nothing fits perfectly: keep the fullest last line found
        });
    };

    let width = 0, timer;
    const run = () => { width = window.innerWidth; tidy(); };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(run);
    window.addEventListener("load", run);
    window.addEventListener("resize", () => { if (window.innerWidth === width) return; clearTimeout(timer); timer = setTimeout(run, 80); });
})();

// Resizing the window reflows everything above the visible part of the page, which used to push it off screen and leave blank
// background in its place. Remember what is in the middle of the screen and keep it there while the width changes.
(function () {
    const root = document.documentElement, main = document.querySelector("main");
    if (!main) return;
    let el = null, top = 0, width = window.innerWidth, until = 0;
    const remember = () => {
        if (performance.now() < until) return;
        const hit = document.elementFromPoint(window.innerWidth / 2, window.innerHeight * 0.45);
        el = window.scrollY > 40 && hit && main.contains(hit) ? hit.closest(".strip-viewport, p, h1, h2, h3, h4, li, figure, img, a") || hit : null;
        if (el) top = el.getBoundingClientRect().top;
    };
    const hold = () => {
        if (!el || performance.now() > until) return;
        const off = el.getBoundingClientRect().top - top;
        if (Math.abs(off) > 1) window.scrollTo({ top: window.scrollY + off, behavior: "instant" });
    };
    let waiting = 0, calm = 0;
    window.addEventListener("scroll", () => { clearTimeout(waiting); waiting = setTimeout(remember, 60); }, { passive: true });
    window.addEventListener("resize", () => {
        if (window.innerWidth === width) return; // phones change only the height while their toolbar hides
        width = window.innerWidth;
        root.classList.add("resized"); clearTimeout(calm); calm = setTimeout(() => root.classList.remove("resized"), 600);
        until = performance.now() + 500;
        hold();
        clearTimeout(waiting); waiting = setTimeout(remember, 560);
    });
    new ResizeObserver(hold).observe(main);
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach((t) => window.addEventListener(t, () => { until = 0; }, { passive: true }));
})();

// ---- contact cards: the one you picked turns dark, and a second click clears it. The website card points at the form on this very page, so it scrolls there ----
(function () {
    const cards = document.querySelectorAll(".contact-card");
    cards.forEach((c) => c.addEventListener("click", (e) => {
        if (c.pathname === location.pathname && c.host === location.host && !(e.metaKey || e.ctrlKey || e.shiftKey)) {
            e.preventDefault();
            if (!c.classList.contains("is-active")) document.querySelector(".form-card").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }
        cards.forEach((o) => o.classList.toggle("is-active", o === c && !o.classList.contains("is-active")));
    }));
})();
