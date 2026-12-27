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

// Colour of the stretched area when the page is pulled past an end: page colour in the top half, footer colour in the bottom half.
// (Safari fills that area with one flat colour taken from <html>, so the variable is switched as you scroll.)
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
    let last = "";
    const setEdge = () => {
        const max = Math.max(1, root.scrollHeight - window.innerHeight);
        const v = (window.scrollY / max) > 0.5 ? "var(--foot)" : "var(--bg)";
        if (v !== last) { root.style.setProperty("--edge", v); last = v; }
    };
    let ticking = false;
    const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; setEdge(); }); } };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("load", setEdge);
    window.addEventListener("pageshow", setEdge);
    setEdge();
})();

// Fade the fixed backdrop out while the page is pulled past its bottom so only the footer's colour shows when the page is pulled past its end.
(function () {
    const root = document.documentElement;
    let on = false, ticking = false;
    const check = () => {
        ticking = false;
        const near = window.scrollY + window.innerHeight >= root.scrollHeight - 2; // at the very bottom (Chrome never reports the stretch past it, Safari does)
        if (near !== on) { on = near; root.classList.toggle("at-end", near); }
        // fade by distance, not by a timer: a fast swipe reaches the bottom before any timed fade could finish
        const left = root.scrollHeight - (window.scrollY + window.innerHeight);
        const t = Math.max(0, Math.min(1, left / Math.max(260, window.innerHeight * .45)));
        root.style.setProperty("--bd", t.toFixed(3));
    };
    const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("load", check);
    window.addEventListener("pageshow", check);
    check();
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
        if (meta) meta.content = getComputedStyle(document.body).backgroundColor;
        dot = document.createElement("div");
        dot.setAttribute("aria-hidden", "true");
        dot.style.cssText = "position:fixed;left:0;top:50%;width:1px;height:1px;pointer-events:none";
        document.body.appendChild(dot);
        requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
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

    // Scroll reveal
    const reveals = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
        }, { threshold: 0.12 });
        reveals.forEach((el) => io.observe(el));
    } else {
        reveals.forEach((el) => el.classList.add("in"));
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
        }, { threshold: 0.6 });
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
        const btn = document.querySelector(".theme-toggle");
        if (!btn) return;
        const root = document.documentElement;
        let fadeTimer;
        const sync = () => {
            const dark = root.getAttribute("data-theme") === "dark";
            btn.setAttribute("aria-pressed", dark);
            btn.setAttribute("aria-label", dark ? "Switch to Light Mode" : "Switch to Dark Mode");
        };
        btn.addEventListener("click", () => {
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
                vt.finished.finally(() => root.classList.remove("theme-vt"));
            } else if (!calm) {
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
        });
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

// ---- about page: photo carousel (after the UpSTREAM site) and the Short / Medium / Long biography ----
(function () {
    const show = document.querySelector(".bio-photo.slideshow");
    if (show) {
        const slides = [...show.querySelectorAll("img")];
        if (slides.length > 1) {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const delay = 5000;
            let current = 0, timer;
            const dots = document.createElement("div");
            dots.className = "dots";
            dots.style.setProperty("--dur", delay + "ms");
            const buttons = slides.map((_, i) => {
                const b = document.createElement("button");
                b.type = "button";
                b.setAttribute("aria-label", "Show photo " + (i + 1));
                b.addEventListener("click", () => { go(i); restart(); });
                dots.appendChild(b);
                return b;
            });
            show.appendChild(dots);
            [["prev", "Previous photo", "M26 10H2M10 2L2 10l8 8", -1], ["next", "Next photo", "M2 10h24M18 2l8 8-8 8", 1]].forEach(([cls, label, path, step]) => {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "slide-nav " + cls;
                b.setAttribute("aria-label", label);
                b.innerHTML = '<svg viewBox="0 0 28 20" aria-hidden="true"><path d="' + path + '"/></svg>';
                b.addEventListener("click", () => { go(current + step); restart(); });
                show.appendChild(b);
            });
            const n = slides.length;
            function go(i) {
                const prev = current;
                current = (i + n) % n;
                if (!reduce && prev !== current && (prev + 1) % n === current) {
                    const out = slides[prev]; // the top card is dealt off to the side, then slips behind the deck
                    out.style.setProperty("--dir", Math.random() < .5 ? -1 : 1); out.classList.remove("fling"); void out.offsetWidth; out.classList.add("fling");
                    out.addEventListener("animationend", () => out.classList.remove("fling"), { once: true });
                }
                slides.forEach((s, k) => {
                    const p = (k - current + n) % n;
                    s.dataset.pos = p;
                    s.classList.toggle("active", p === 0);
                });
                buttons.forEach((b, k) => {
                    b.classList.remove("active");
                    b.classList.toggle("seen", k < current);
                    if (k === current) { void b.offsetWidth; b.classList.add("active"); } // restarts the progress fill
                });
            }
            function restart() {
                clearInterval(timer);
                // no autoplay: the deck only shuffles when clicked
            }
            slides[0].parentNode.addEventListener("click", e => { if (e.target.closest("button")) return; go(current + 1); restart(); });
            go(0);
            restart();
        }
    }
})();

// ---- easter egg: every mention of Berkeley is clickable and throws confetti (also: type "gobears", or the Konami code) ----
(function () {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = (a, b) => a + Math.random() * (b - a);

    // confetti: navy, gold and sky pieces fall from the top of the screen. Every call adds a fresh burst to the same canvas, so it never refuses.
    const colors = ["#003262", "#0b4a8f", "#fdb515", "#d9a227", "#d9e8f7", "#ffffff", "#7fb0e6"];
    let cv, ctx, bits = [], dpr = 1, raf = 0;
    function confetti() {
        if (reduce) return;
        if (!cv) {
            cv = document.createElement("canvas");
            cv.className = "confetti";
            cv.setAttribute("aria-hidden", "true");
            ctx = cv.getContext("2d");
            document.body.appendChild(cv);
        }
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (cv.width !== innerWidth * dpr || cv.height !== innerHeight * dpr) { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
        const w = cv.width, h = cv.height;
        for (let i = 0; i < 130; i++) {
            bits.push({
                x: rand(0, w), y: rand(-h * .5, -10 * dpr), s: rand(6, 11) * dpr, vy: rand(2.2, 4.6) * dpr, vx: rand(-.9, .9) * dpr,
                r: rand(0, 6.28), vr: rand(-.14, .14), c: colors[(Math.random() * colors.length) | 0], p: rand(0, 6.28)
            });
        }
        if (!raf) raf = requestAnimationFrame(frame);
    }
    function frame() {
        const w = cv.width, h = cv.height;
        ctx.clearRect(0, 0, w, h);
        bits = bits.filter((b) => b.y < h + 20);
        bits.forEach((b) => {
            b.y += b.vy; b.x += b.vx + Math.sin(b.p += .4) * .7 * dpr; b.r += b.vr;
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.r);
            ctx.scale(1, Math.cos(b.r * 1.7));
            ctx.fillStyle = b.c;
            ctx.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66);
            ctx.restore();
        });
        if (bits.length) raf = requestAnimationFrame(frame);
        else { raf = 0; cv.remove(); cv = null; }
    }

    // wrap every "Berkeley", "UC Berkeley" and "University of California" in the page text so it looks and acts like a link
    const nameRe = /(?:UC\s+|University of California,?\s*)?Berkeley|University of California/gi;
    const skip = /^(A|BUTTON|SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT|SELECT|TITLE|CANVAS|SVG)$/i;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
            const p = n.parentElement;
            if (!p || skip.test(p.tagName) || p.closest("a, button, .berk, svg")) return NodeFilter.FILTER_REJECT;
            nameRe.lastIndex = 0;
            return nameRe.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
        const text = n.nodeValue, frag = document.createDocumentFragment();
        let last = 0, m;
        nameRe.lastIndex = 0;
        while ((m = nameRe.exec(text))) {
            if (text[m.index - 1] === "@") continue; // an email address does not count
            frag.append(text.slice(last, m.index));
            const s = document.createElement("span");
            s.className = "berk";
            s.tabIndex = 0;
            s.setAttribute("role", "button");
            s.setAttribute("title", "Go Bears!");
            s.textContent = m[0];
            frag.append(s);
            last = m.index + m[0].length;
        }
        frag.append(text.slice(last));
        n.replaceWith(frag);
    });
    document.addEventListener("click", (e) => {
        if (e.target.closest && e.target.closest(".berk")) confetti();
    });
    document.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("berk")) { e.preventDefault(); confetti(); }
    });

    // type "gobears" anywhere (outside form fields) or the Konami code
    const secrets = [
        { keys: "gobears".split(""), at: 0 },
        { keys: ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"], at: 0 }
    ];
    addEventListener("keydown", (e) => {
        if (/^(input|textarea|select)$/i.test(e.target.tagName) || e.target.isContentEditable) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        secrets.forEach((s) => {
            s.at = k === s.keys[s.at] ? s.at + 1 : (k === s.keys[0] ? 1 : 0);
            if (s.at === s.keys.length) { s.at = 0; confetti(); }
        });
    });
})();

/* Highlighter: draw each <mark> once it scrolls into view */
(function () {
    const marks = document.querySelectorAll("mark");
    if (!marks.length) return;
    if (!("IntersectionObserver" in window)) { marks.forEach((m) => m.classList.add("lit")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("lit"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -10% 0px" });
    marks.forEach((m) => io.observe(m));
})();

// ---- no floating last lines: on tablets and up, a paragraph that would end on 1-3 words is narrowed just enough to end on a fuller line ----
(function () {
    const paras = [...document.querySelectorAll("main p")].filter((p) => !p.closest(".sheet, .strip-viewport, .visually-hidden, .band-note, form") && !p.querySelector("br, .btn"));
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
    let waiting = 0;
    window.addEventListener("scroll", () => { clearTimeout(waiting); waiting = setTimeout(remember, 60); }, { passive: true });
    window.addEventListener("resize", () => {
        if (window.innerWidth === width) return; // phones change only the height while their toolbar hides
        width = window.innerWidth;
        root.classList.add("resized");
        until = performance.now() + 500;
        hold();
        clearTimeout(waiting); waiting = setTimeout(remember, 560);
    });
    new ResizeObserver(hold).observe(main);
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach((t) => window.addEventListener(t, () => { until = 0; }, { passive: true }));
})();
