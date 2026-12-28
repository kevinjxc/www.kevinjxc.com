// Experience page: each scene plays as soon as a good part of it is on screen, once. Scrolling past it again leaves it as it was.
(function () {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
    const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (k) => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
    // calls step(0..1) every frame for ms milliseconds, unless the scene was left
    const tween = (ms, live, step) => new Promise((done) => {
        if (still) { step(1); return done(); }
        const t0 = performance.now();
        (function f(now) { if (!live()) return done(); const k = clamp((now - t0) / ms); step(k); k < 1 ? requestAnimationFrame(f) : done(); })(t0);
    });
    const run = async (live, steps) => { for (const s of steps) { if (!live()) return; await (typeof s === "number" ? wait(s) : s()); } };
    const add = (el, c) => () => el.classList.add(c);
    const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // same layout every visit

    const scenes = {
        due(el) {
            return { play: (live) => run(live, [250, add(el, "s1"), 1300, add(el, "s2"), 650, add(el, "s3"), 1700, add(el, "s4")]), reset: () => el.classList.remove("s1", "s2", "s3", "s4") };
        },

        shark(el) {
            // 1,500 dots, one per student. They arrive one by one, then all at once, and make the shark. Under the pointer, and only there, each dot grows into a person.
            const [halo, cv] = el.querySelectorAll("canvas"), cx = cv.getContext("2d"), hx = halo.getContext("2d"), num = el.parentNode.querySelector("figcaption b"), end = num.textContent;
            const PITCH = 8.98, GROW = 2, rand = rnd(23), colors = ["#6f9bff", "#a9c3ff", "#b9ec62", "#dcf7ad", "#ffffff", "#ffc93c", "#3a66e6", "#0c0c0c"]; // the last two are the belly spots and the smile
            const person = (c) => { const s = document.createElement("canvas"); s.width = s.height = 64; const p = s.getContext("2d"); p.fillStyle = c; p.beginPath(); p.arc(32, 17, 12.5, 0, 7); p.fill(); p.beginPath(); p.moveTo(10, 61); p.lineTo(10, 50); p.bezierCurveTo(10, 28, 54, 28, 54, 50); p.lineTo(54, 61); p.fill(); return s; }, people = colors.map(person);
            const inked = (c, k) => { const s = "#" + [1, 3, 5].map((i) => Math.round(parseInt(colors[c].slice(i, i + 2), 16) * (1 - k) + 22 * k).toString(16).padStart(2, "0")).join(""); if (!colors.includes(s)) { colors.push(s); people.push(person(s)); } return colors.indexOf(s); }; // the eye and the gills: a dot is only as dark as the share of it the logo's ink covers
            let dots = [], W = 0, S = 0, O = 0, t = 0, last = 0, frame = 0, on = false, begun = false, seen = true, shown = -1, mouse = null, lens = { x: 0, y: 0, vx: 0, vy: 0, on: 0 }, lean = [0, 0];
            const load = fetch(el.dataset.src).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then((b) => {
                const d = new Uint16Array(b); for (let i = 0; i < d.length; i += 3) { const g = d[i] & 1, x = (d[i] >> 1) / 32, y = d[i + 1] / 32, plain = (x > 480 && x < 610 && y > 490 && y < 550) || (x > 670 && x < 760 && y > 340 && y < 480) || (x > 540 && x < 640 && y > 320 && y < 385), q = plain ? 1 : rand(); dots.push({ x, y, n: d[i + 2] > 32767 ? [(d[i + 2] >> 4 & 15) / 7.5 - 1, (d[i + 2] & 15) / 7.5 - 1] : 0, c: d[i + 2] > 32767 ? 7 : d[i + 2] ? inked(g ? 2 : 0, d[i + 2] / 255) : !g && x > 480 && x < 610 && y > 490 && y < 550 ? 6 : q < .03 ? 5 : q < .13 ? 4 : (g ? 2 : 0) + (q < .3 ? 1 : 0) }); }
                for (let i = dots.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [dots[i], dots[j]] = [dots[j], dots[i]]; }
                dots.forEach((o, i) => { o.at = GROW * Math.log(i + 1) / Math.log(dots.length); o.big = i < 14 ? 7 : i < 120 ? 4.5 : 2.4; o.turn = rand() * 6.283; });
            }).catch(() => {});
            const ring = Array.from({ length: 300 }, (_, i) => { const a = i / 300 * Math.PI * 2, x = 500 + Math.cos(a) * 324, y = 503.5 + Math.sin(a) * 324; return { x, y, px: x, py: y, vx: 0, vy: 0 }; }); // the ring is a loop of points on springs, so it bends out of the way and wobbles back
            const place = () => dots.forEach((o) => { o.px = 500 + Math.cos(o.turn) * 640; o.py = 500 + Math.sin(o.turn) * 640; o.vx = o.vy = 0; o.m = o.big; }); // everyone starts outside the picture
            const size = () => { W = el.clientWidth; const w = W * 1.4, d = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = Math.round(w * d); halo.width = halo.height = Math.round(w / 5); S = W / 940; O = W * .2 - 30 * S; cx.setTransform(d * S, 0, 0, d * S, d * O, d * O); };
            const paint = (dt) => {
                if (!W) return; // no room to draw yet
                cx.clearRect(-O / S, -O / S, W * 1.4 / S, W * 1.4 / S);
                const R = 165, swim = clamp((t - GROW) / 1.5), L = lens;
                // where the lens is: the pointer, or one slow pass from tail to nose after everyone arrives
                let gx = L.x, gy = L.y;
                if (mouse) [gx, gy] = mouse;
                if (mouse && L.on < .02) { L.x = gx; L.y = gy; }
                const near = 1 - Math.exp(-dt * 14), nx = L.x + (gx - L.x) * near, ny = L.y + (gy - L.y) * near; L.vx = (nx - L.x) / dt; L.vy = (ny - L.y) / dt; L.x = nx; L.y = ny;
                L.on += ((mouse ? 1 : 0) - L.on) * (1 - Math.exp(-dt * 6));
                const slow = 1 - Math.exp(-dt * 2.5); lean[0] += ((mouse ? (L.x - 500) * .07 : 0) - lean[0]) * slow; lean[1] += ((mouse ? (L.y - 500) * .07 : 0) - lean[1]) * slow;
                // the ring goes all the way around, and passes behind whoever is in front of it
                let bent = false; const push = Math.hypot(L.x - 500, L.y - 503.5) < 324 ? 34 : -62; // from inside it bulges out a little, from outside it gives way a lot, and it snaps like a string when the pointer crosses
                const off = ring.map((o) => [o.px - o.x, o.py - o.y]);
                ring.forEach((o, i) => {
                    const q = Math.hypot(o.x - L.x, o.y - L.y) / 190, w = q < 1 ? (1 - q * q) ** 2 * L.on : 0, X = lean[0] * .5 + (o.x - 500) / 324 * push * w, Y = lean[1] * .5 + (o.y - 503.5) / 324 * push * w;
                    if (still) { o.px = o.x; o.py = o.y; return; }
                    const [u, v] = off[i], a = off[(i + 299) % 300], b = off[(i + 1) % 300]; // each point also pulls on its neighbors, so a bump spreads out smoothly
                    o.vx += ((X - u) * 150 + (a[0] + b[0] - 2 * u) * 600 - o.vx * 8 + L.vx * w * 2) * dt; o.vy += ((Y - v) * 150 + (a[1] + b[1] - 2 * v) * 600 - o.vy * 8 + L.vy * w * 2) * dt; o.px += o.vx * dt; o.py += o.vy * dt;
                    if (Math.abs(u) + Math.abs(v) > 2) bent = true;
                });
                cx.lineWidth = 6.4; cx.lineJoin = "round"; cx.strokeStyle = "#dfe7f7"; cx.beginPath(); ring.forEach((o, i) => { const n = ring[(i + 1) % ring.length], mx = (o.px + n.px) / 2, my = (o.py + n.py) / 2; i ? cx.quadraticCurveTo(o.px, o.py, mx, my) : cx.moveTo(mx, my); }); cx.quadraticCurveTo(ring[0].px, ring[0].py, (ring[0].px + ring[1].px) / 2, (ring[0].py + ring[1].py) / 2); cx.closePath(); cx.stroke(); cx.globalCompositeOperation = "destination-out";
                for (const o of dots) { if (!still && t < o.at + .6) continue; const s = PITCH * o.m * 1.35; if (bent || Math.abs(Math.hypot(o.px - 500, o.py - 503.5) - 324) < s + 4) cx.fillRect(o.px - s / 2, o.py - s / 2, s, s); }
                cx.globalCompositeOperation = "source-over"; let here = 0; const smile = [];
                for (const o of dots) {
                    if (!still && t < o.at) continue; here++;
                    const age = t - o.at, u = clamp((o.x - 215) / 640), tail = (1 - u) ** 1.5;
                    let x = o.x + lean[0], y = o.y + lean[1] + swim * (Math.sin(t * 2.2 + u * 3.6) * (3.5 + 18 * tail) + Math.sin(t * .8) * 3), m = 1, w = 0; // the tail beats, the nose barely moves
                    if (L.on > .01) { const dx = x - L.x, dy = y - L.y, q = Math.hypot(dx, dy); if (q < R) { const r = q / R, D = 3.8 * L.on, k = (D + 1) / (D * r + 1); x = L.x + dx * k; y = L.y + dy * k; m = (D + 1) / (D * r + 1) ** 2; w = (1 - r) * L.on; } } // a fisheye: people spread out as they grow, so nobody overlaps
                    if (still) { o.px = x; o.py = y; o.m = 1; } else {
                        const settled = age > 1, k = settled ? 170 : 34, c = settled ? 20 : 9.5, dx = x - o.px, dy = y - o.py;
                        o.vx += (dx * k - o.vx * c + L.vx * w * 4) * dt; o.vy += (dy * k - o.vy * c + L.vy * w * 4) * dt; o.px += o.vx * dt; o.py += o.vy * dt;
                        const far = settled ? 0 : clamp(Math.hypot(dx, dy) / 330); o.m += (Math.max(m, 1 + (o.big - 1) * far) - o.m) * (1 - Math.exp(-dt * 12));
                    }
                    cx.globalAlpha = still ? 1 : clamp(age * 3);
                    if (o.m > 1.5) { const s = PITCH * o.m * .86; cx.drawImage(people[o.c], o.px - s / 2, o.py - s / 2, s, s); } else if (o.n) { const s = PITCH * o.m * .66; cx.fillStyle = colors[2]; cx.fillRect(o.px - s / 2, o.py - s / 2, s, s); smile.push(o); } // the smile is a thin black line, so its dots are small and sit on green
                    else { const s = PITCH * o.m * .66; cx.fillStyle = colors[o.c]; cx.fillRect(o.px - s / 2, o.py - s / 2, s, s); }
                }
                cx.globalAlpha = 1; cx.fillStyle = colors[7]; for (const o of smile) { const p = PITCH * o.m, s = p * .54; cx.fillRect(o.px + o.n[0] * p - s / 2, o.py + o.n[1] * p - s / 2, s, s); }
                hx.clearRect(0, 0, halo.width, halo.height); hx.imageSmoothingQuality = "high"; hx.drawImage(cv, 0, 0, halo.width, halo.height);
                if (here !== shown) { shown = here; num.textContent = here >= dots.length ? end : here.toLocaleString("en-US"); }
            };
            const loop = (now) => { if (!on) { frame = 0; return; } const dt = Math.min(.033, Math.max(.001, (now - last) / 1000)); last = now; t += dt; paint(dt); frame = requestAnimationFrame(loop); };
            const aim = (e) => { if (still) return; const b = el.getBoundingClientRect(); mouse = [(e.clientX - b.left) / S + 30, (e.clientY - b.top) / S + 30]; };
            size(); new ResizeObserver(() => { if (el.clientWidth !== W) { size(); if (!on && t) paint(.016); } }).observe(el);
            el.addEventListener("pointermove", aim); el.addEventListener("pointerdown", (e) => { // a press sends everyone nearby leaping
                aim(e); if (!mouse) return; for (const o of [...dots, ...ring]) { const dx = o.px - mouse[0], dy = o.py - mouse[1], q = Math.hypot(dx, dy) || 1, f = 2600 * Math.exp(-q / 170); o.vx += dx / q * f; o.vy += dy / q * f; }
            });
            ["pointerleave", "pointercancel"].forEach((n) => el.addEventListener(n, () => { mouse = null; }));
            return {
                async play(live) { await load; if (!live() || !dots.length) return; place(); if (still) { t = 99; paint(.016); return; } begun = true; this.look(seen); },
                look(v) { seen = v; if (!begun) return; on = v; last = performance.now(); if (on && !frame) frame = requestAnimationFrame(loop); }, // swims only while it is on screen, and picks up where it stopped
                reset() { on = false; t = 0; ring.forEach((o) => { o.px = o.x; o.py = o.y; o.vx = o.vy = 0; }); mouse = null; shown = -1; lens.on = 0; lean = [0, 0]; cx.clearRect(-O / S, -O / S, W * 1.4 / S, W * 1.4 / S); hx.clearRect(0, 0, halo.width, halo.height); num.textContent = end; }
            };
        },

        essay(el) {
            const cut = el.querySelector("s"), best = el.querySelector(".hl"), note = el.querySelector(".essay-n");
            return { play: (live) => run(live, [350, add(cut, "on"), 1300, add(best, "on"), 900, add(note, "on")]), reset: () => [cut, best, note].forEach((n) => n.classList.remove("on")) };
        },

        poll(el) {
            // 24 people answer, sit down in four groups, question the experts, and answer again
            const svg = el.querySelector("svg"), steps = [...el.querySelectorAll(".poll-steps li")], NS = "http://www.w3.org/2000/svg", rand = rnd(11);
            const make = (n, at, text) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; svg.append(e); return e; };
            const X = (c) => 92 + c * 54, spots = (counts, base) => counts.flatMap((n, c) => Array.from({ length: n }, (_, i) => [X(c), base - 9 - i * 19, c, i]));
            const before = spots([5, 4, 2, 1, 2, 5, 5], 104), after = spots([1, 1, 2, 3, 5, 7, 5], 318), body = "M0-9a4 4 0 1 0 .01 0ZM-7.4 8.4V6.6C-7.4-1.2 7.4-1.2 7.4 6.6V8.4Z";
            // most people move a little, a few move a lot, some not at all
            const order = after.map((_, i) => [i + (rand() - .5) * 9, i]).sort((a, b) => a[0] - b[0]).map((p) => p[1]), to = before.map((_, i) => after[order[i]]);
            [[104, "Before", ""], [318, "After", "after"]].forEach(([y, t, c]) => { make("path", { class: "rail " + c, d: `M66 ${y}H440` }); make("text", { x: 0, y: y - 4, class: c }, t); });
            [["Oppose", 66, "start"], ["Unsure", 254, "middle"], ["Support", 440, "end"]].forEach(([t, x, a]) => make("text", { x, y: 341, "text-anchor": a }, t));
            before.forEach(([x, y, , i], n) => { const [u, v] = to[n], a = x + (i - 2) * 2.4; make("path", { class: "path", pathLength: 1, d: `M${a} 108C${a} 170 ${u} 160 ${u} ${v - 11}` }); });
            before.forEach(([x, y]) => make("path", { class: "was", d: body, transform: `translate(${x} ${y})` }));
            const hosts = [0, 1, 2, 3].map(() => make("path", { class: "one host", d: body })), all = before.map(() => make("path", { class: "one", d: body }));
            const put = (e, x, y, o = 1) => { e.style.transform = `translate(${x}px,${y}px)`; e.style.opacity = o; };
            const seat = (g, s) => { const a = s / 7 * 6.283 - 1.571; return [92 + g * 108 + Math.cos(a) * 33, 212 + Math.sin(a) * 33]; }, now = (n) => steps.forEach((s, i) => { s.classList.toggle("now", i === n); if (i === n) s.firstChild.classList.add("on"); });
            const mixed = before.map((_, i) => i).sort(() => rand() - .5); // sit with people who answered differently
            const poll1 = () => { now(0); all.forEach((e, i) => put(e, before[i][0], before[i][1])); }, groups = () => { now(1); el.classList.add("moved"); hosts.forEach((e, g) => put(e, ...seat(g, 0))); mixed.forEach((p, i) => put(all[p], ...seat(i % 4, 1 + (i >> 2)))); };
            const experts = () => { now(2); hosts.forEach((e, g) => put(e, 209 + g * 30, 150)); mixed.forEach((p, i) => put(all[p], 149 + (i % 8) * 30 + (i >> 3 & 1) * 0, 200 + (i >> 3) * 26)); }, poll2 = () => { now(3); hosts.forEach((e, g) => put(e, 209 + g * 30, 150, 0)); all.forEach((e, i) => put(e, to[i][0], to[i][1])); };
            return { play: (live) => run(live, [0, poll1, 1100, groups, 2200, experts, 2200, poll2, 700, add(el, "drawn")]),
                reset() { el.classList.remove("moved", "drawn"); steps.forEach((s) => { s.classList.remove("now"); s.firstChild.classList.remove("on"); }); hosts.forEach((e, g) => put(e, 209 + g * 30, 150, 0)); all.forEach((e, i) => put(e, before[i][0], before[i][1] - 14, 0)); } };
        },

        desk(el) {
            // the question comes in, someone looks up the order, and each system answers in its own time
            const rows = [...el.querySelectorAll(".trace li")], hit = el.querySelector(".hl"), q = el.querySelector(".win-q"), text = q.textContent;
            return { play: (live) => run(live, [0, add(el, "asked"), 600, () => tween(750, live, (k) => { q.textContent = text.slice(0, Math.round(text.length * k)); }), 250, add(el, "looked"), 650, ...[0, 2, 1].flatMap((i) => [add(rows[i], "on"), 330]), 300, add(rows[3], "on"), 300, add(hit, "on"), 900, add(rows[4], "on"), 250, add(el, "fixed")]),
                reset() { el.classList.remove("asked", "looked", "fixed"); rows.forEach((r) => r.classList.remove("on")); hit.classList.remove("on"); q.textContent = ""; } };
        },

        ridge(el) {
            // For each country, how much better B is than A. Few visitors: wide and jumpy. Many: a sharp peak. Move across it to replay it.
            const cv = el.querySelector("canvas"), cx = cv.getContext("2d"), names = [...el.querySelectorAll(".hl")], lean = [.36, -.4, .5, .03, -.32], rand = rnd(5);
            const wob = lean.map(() => [rand() * 6, rand() * 6, 5 + rand() * 4, 11 + rand() * 6]); let W = 0, H = 0, at = 0, ready = false;
            const paint = (k) => {
                at = k; if (!W) return; cx.clearRect(0, 0, W, H); const css = getComputedStyle(el), dark = document.documentElement.dataset.theme === "dark", A = dark ? "#6fa8f0" : "#1d5fae", B = dark ? "#fdc23f" : "#f0a400", li = el.querySelectorAll("li"), top = cv.getBoundingClientRect().top, mid = W / 2;
                const n = Math.max(.012, k), sd = Math.min(.62, .105 / Math.sqrt(n)), tall = Math.min(1, .105 / sd);
                lean.forEach((m, r) => {
                    const base = li[r].getBoundingClientRect().bottom - top - 5, [a, b, f, g] = wob[r], mean = m + (Math.sin(a + n ** .4 * f * 2) + Math.sin(b + n ** .4 * g * 2) * .6) * sd * .75 * (1 - k), up = (16 + 58 * tall ** .75) * (.92 + .08 * Math.sin(a));
                    const line = new Path2D(); for (let x = 0; x <= W; x += 1.5) { const z = ((x - mid) / mid / .92 - mean) / sd, y = base - up * Math.exp(-z * z / 2); x ? line.lineTo(x, y) : line.moveTo(x, y); }
                    const area = new Path2D(line); area.lineTo(W, base); area.lineTo(0, base); area.closePath();
                    cx.globalCompositeOperation = "destination-out"; cx.globalAlpha = .86; cx.fill(area); cx.globalCompositeOperation = "source-over";
                    [[A, 0, mid], [B, mid, mid]].forEach(([c, x, w]) => { cx.save(); cx.beginPath(); cx.rect(x, 0, w, H); cx.clip(); cx.fillStyle = cx.strokeStyle = c; cx.globalAlpha = dark ? .5 : .42; cx.fill(area); cx.globalAlpha = 1; cx.lineWidth = 1.8; cx.stroke(line); cx.restore(); });
                    names[r].classList.toggle("on", k > .2 && Math.abs(mean) > 2.4 * sd);
                });
                cx.globalAlpha = .55; cx.strokeStyle = css.color; cx.setLineDash([3, 4]); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(mid, 0); cx.lineTo(mid, H); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1;
            };
            const size = () => { W = cv.clientWidth; H = cv.clientHeight; const d = Math.min(3, Math.max(2, devicePixelRatio || 1)); cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); if (at) paint(at); };
            size(); new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== H) size(); }).observe(cv);
            new MutationObserver(() => { if (at) paint(at); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
            let back = 0; const glide = () => { cancelAnimationFrame(back); (function f() { paint(Math.min(1, at + Math.max(.004, (1 - at) * .06))); if (at < 1) back = requestAnimationFrame(f); })(); };
            cv.addEventListener("pointermove", (e) => { if (!ready) return; cancelAnimationFrame(back); const b = cv.getBoundingClientRect(); paint(Math.max(.012, clamp((e.clientX - b.left) / b.width / .94) ** 1.8)); });
            ["pointerleave", "pointercancel"].forEach((n) => cv.addEventListener(n, () => { if (ready && at < 1) glide(); }));
            return { async play(live) { paint(.012); await tween(4800, live, (k) => paint(Math.max(.012, k ** 1.7))); if (live()) ready = true; }, reset() { cancelAnimationFrame(back); ready = false; at = 0; cx.clearRect(0, 0, W, H); names.forEach((n) => n.classList.remove("on")); } };
        },

        chat(el) {
            // typed on one phone, scrambled on the way, readable again on the other
            const box = el.querySelector(".phones"), [sent, got] = el.querySelectorAll(".new"), draft = el.querySelector(".type span"), text = sent.textContent, glyphs = "x7#qk4&zr9%v2wj8?n5g";
            const fly = [..."z9qw?k#x5w7n2r4"].map((c) => { const i = document.createElement("i"); i.className = "fly"; i.textContent = c; box.append(i); return i; });
            const mix = (k, t) => [...text].map((c, i) => c === " " || i < k * text.length ? c : glyphs[(i * 7 + t) % glyphs.length]).join("");
            const cross = (live) => { // each letter leaves the first bubble and lands in the second
                const o = box.getBoundingClientRect(), a = sent.getBoundingClientRect(), b = got.getBoundingClientRect(), n = fly.length;
                return tween(1900, live, (k) => { fly.forEach((f, i) => { const p = clamp(k * 1.75 - i / n * .75), e = ease(p), x0 = a.right - o.left - 14, y0 = a.top - o.top + a.height / 2, x1 = b.left - o.left + 14, y1 = b.top - o.top + b.height / 2, lift = Math.sin(e * 3.14) * (34 + (i % 5) * 13);
                    f.style.transform = `translate(${x0 + (x1 - x0) * e}px,${y0 + (y1 - y0) * e - lift - 8}px)`; f.style.opacity = p <= 0 || p >= 1 ? 0 : Math.min(1, Math.sin(p * 3.14) * 2.2); if (p < .85) f.textContent = glyphs[(i * 5 + Math.floor(k * 34)) % glyphs.length]; }); });
            };
            return { play: (live) => run(live, [0, () => tween(1100, live, (k) => { draft.textContent = text.slice(0, Math.round(text.length * k)).slice(-15); }), 350, () => { draft.textContent = ""; sent.classList.add("on"); }, 500, () => cross(live), () => { got.classList.add("on", "code"); got.textContent = mix(0, 3); }, 550, () => tween(1100, live, (k) => { got.textContent = mix(k, Math.floor(k * 22)); }), () => { got.classList.remove("code"); got.textContent = text; }]),
                reset() { draft.textContent = ""; sent.classList.remove("on"); got.classList.remove("on", "code"); got.textContent = text; fly.forEach((f) => { f.style.opacity = 0; }); } };
        },

        city(el) {
            // Seattle on an 80-meter grid. A square lights up where people have marked corners, in the order they marked them. Pointing at a neighborhood picks it out and shows its own counts.
            const [halo, cv, pick] = el.querySelectorAll("canvas"), [hx, cx, px] = [halo, cv, pick].map((c) => c.getContext("2d")), names = el.querySelector(".places"), fact = el.parentNode.querySelector(".fact");
            const C = 154, R = 287, tones = [["#4a74d6", "#6f9bff", "#9dbdff", "#d3e1ff"], ["#d9582b", "#ff7a45", "#ff9a63", "#ffc19a"]];
            // [name, kind, column %, row %, length of its line]
            names.innerHTML = [["Ballard", "left", 11, 24.9, 10], ["University<br>District", "right", 70, 28.3, 27], ["Downtown", "left", 47, 55, 9], ["West<br>Seattle", "left", 5, 69.5, 6], ["Beacon<br>Hill", "right", 68, 72, 29], ["Rainier<br>Beach", "right", 91, 94.6, 8]].map(([n, k, x, y, r]) => `<span class="${k}" style="left:${x}%;top:${y}%${r ? `;--reach:${r}cqw` : ""}">${n}</span>`).join("");
            let d = null, hoods = [], at = 0, u = 0, H = 0, now = -1, done = false; const grid = new Int16Array(C * R).fill(-1);
            const load = Promise.all([fetch(el.dataset.src).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status)), fetch(el.dataset.names).then((r) => r.ok ? r.json() : Promise.reject(r.status))]).then(([b, n]) => { d = new Uint8Array(b); hoods = n; for (let i = 0; i < d.length; i += 4) grid[(d[i + 1] | (d[i + 2] & 1) << 8) * C + d[i]] = d[i + 3]; }).catch(() => {});
            const say = (h) => { if (!h) { fact.textContent = ""; return; } const [n, a, b] = h; fact.innerHTML = `<b>${n}</b>: ${Math.round(a / (a + b) * 100)}% of Spots Have a Ramp`; };
            const square = (x, i) => { const s = Math.max(1, Math.round(u * .7)), f = d[i * 4 + 2]; x.fillStyle = tones[f >> 1 & 1][f >> 2 & 3]; x.fillRect(d[i * 4] * u, (d[i * 4 + 1] | (f & 1) << 8) * u, s, s); };
            const glow = () => { hx.clearRect(0, 0, halo.width, halo.height); hx.drawImage(cv, 0, 0, halo.width, halo.height); };
            const paint = (to) => { if (!d) return; const n = d.length / 4; for (; at < to; at++) square(cx, at); glow(); };
            const clear = () => { cx.clearRect(0, 0, cv.width, cv.height); hx.clearRect(0, 0, halo.width, halo.height); at = 0; };
            const size = () => { const n = at, r = Math.min(3, Math.max(2, devicePixelRatio || 1)); H = el.clientHeight; u = Math.max(1, Math.floor(H * r / R)); [halo, cv, pick, names].forEach((c) => { c.style.width = C * u / r + "px"; c.style.height = R * u / r + "px"; }); [cv, pick].forEach((c) => { c.width = C * u; c.height = R * u; }); halo.width = C; halo.height = R; clear(); now = -1; el.classList.remove("picking"); if (n) paint(n); };
            const over = (e) => {
                if (!done) return; const b = cv.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * C), y = Math.floor((e.clientY - b.top) / b.height * R); let hit = -1, best = 50;
                for (let j = -7; j < 8; j++) for (let i = -7; i < 8; i++) { const X = x + i, Y = y + j, q = i * i + j * j; if (X >= 0 && Y >= 0 && X < C && Y < R && q < best && grid[Y * C + X] >= 0) { best = q; hit = grid[Y * C + X]; } }
                if (hit === now) return; now = hit; el.classList.toggle("picking", hit >= 0); if (hit < 0) return say();
                px.clearRect(0, 0, pick.width, pick.height); for (let i = 0; i < d.length / 4; i++) if (d[i * 4 + 3] === hit) square(px, i); say(hoods[hit]);
            };
            const leave = () => { if (now < 0) return; now = -1; el.classList.remove("picking"); say(); };
            size(); new ResizeObserver(() => { if (el.clientHeight !== H) size(); }).observe(el);
            el.addEventListener("pointermove", over); el.addEventListener("pointerdown", over); el.addEventListener("pointerleave", leave);
            return { async play(live) { await load; if (!d || !live()) return; names.classList.add("on"); await tween(3800, live, (k) => paint(Math.round(d.length / 4 * k ** 1.5))); if (live()) { done = true; say(); } }, reset() { clear(); leave(); done = false; names.classList.remove("on"); say(); } };
        }
    };

    document.querySelectorAll("[data-scene]").forEach((el) => {
        let s, played = false;
        try { s = scenes[el.dataset.scene](el); s.reset(); } catch (err) { console.warn(err); return; } // one scene failing never stops the others
        new IntersectionObserver((es) => {
            const e = es[es.length - 1], seen = e.intersectionRatio >= .25 || e.intersectionRect.height >= innerHeight * .3;
            if (!played && seen) { played = true; s.play(() => true); }
            if (s.look) s.look(e.isIntersecting);
        }, { threshold: [0, .1, .15, .2, .25, .4, .8] }).observe(el);
    });
})();
