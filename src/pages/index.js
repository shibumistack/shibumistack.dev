// Home hero: a terminal demo of `bun create shibumi@latest` then `bun ship`. The demo animates itself:
// running steps shimmer, finished steps draw a check that settles into clack's diamond, and the live URL throws confetti.
// The rows follow the real transcripts of create-shibumi and scripts/ship.ts, shortened where a line ran long.
(() => {
    const cli = document.querySelector(".hero .cli");
    const typed = cli?.querySelector("#typed");
    const cursor = cli?.querySelector("#cursor");
    const out = cli?.querySelector(".cli-output");
    const replay = cli?.querySelector(".hero-replay");
    const shipNow = cli?.querySelector(".hero-ship-now");
    if (!cli || !typed || !cursor || !out || !replay || !shipNow) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const SHIP_WAIT = 7000; // long enough to read the receipts and the Next line
    let generation = 0;

    const glyph = (shape, cls = "") => '<svg class="home-clack-glyph ' + cls + '"><use href="#home-clack-' + shape + '"/></svg>';
    // A finished line draws a check, which then settles into clack's diamond:
    // hollow for a spinner that stopped, filled for log.success.
    const done = (text, filled) => glyph("check", "demo-check" + (filled ? " is-fill" : "")) + '<div class="demo-done">' + text + "</div>";
    const spin = (text, steps, classes = "", effect) => [classes, done(text, false), effect, steps];
    const success = (text) => ["demo-receipt", done(text, true), null, null, 260];

    // Row: [row classes, html, effect on reveal, in-progress steps [text, ms], hold ms]
    const acts = [
        {
            command: "bun create shibumi@latest",
            rows: [
                ["home-clack-brand", glyph("elbow") + "<strong>渋み shibumi</strong>"],
                ["home-clack-prompt", glyph("diamond", "home-clack-submit") + '<div><div class="cli-question">Project name?</div><div class="cli-muted cli-option" data-project-name>quiet-bamboo</div></div>', null, null, 1000],
                ["home-clack-prompt home-clack-select", glyph("diamond", "home-clack-active home-clack-filled") + '<div><div class="cli-question">What are you shipping?</div><div class="cli-muted cli-option" data-pick>○ Bun full-stack app (recommended)</div><div class="cli-muted cli-option">○ Blog with RSS, sitemap, SEO</div><div class="cli-muted cli-option">○ Static site: any framework\'s output</div></div>', null, null, 1700],
                ["home-clack-prompt", glyph("diamond", "home-clack-submit") + '<div><div class="cli-question">Deploy to a VPS now?</div><div class="cli-selected cli-option"><span class="cli-dot">●</span> Later</div></div>', null, null, 800],
                spin("Created quiet-bamboo", [["Creating project", 500], ["Initializing git", 450], ["Installing dependencies", 900]], "demo-created"),
                success("Template copied"),
                success("Git initialized"),
                success("Dependencies installed"),
                success("Deploy script added (scripts/ship.ts)"),
                ["home-clack-done demo-outro", glyph("elbow") + '<div><b>Next:</b> cd quiet-bamboo &amp;&amp; bun dev</div>'],
            ],
        },
        {
            command: "bun ship",
            rows: [
                ["home-clack-brand", glyph("elbow") + "<strong>渋み&nbsp; ship</strong>"],
                spin("1 commit ready to push", [["Fetching origin/main", 600]]),
                spin("test passed", [["Running bun run test", 650]]),
                spin("check passed", [["Running bun run check", 650]]),
                spin("Built and uploaded a1b2c3d (45 MiB, 7818747847bb)", [
                    ["Building linux/amd64 image from a1b2c3d", 1000],
                    ["Packing image for SSH upload", 700],
                    ["Uploading image to deploy@example-vps", 1300],
                ]),
                ["", done("Pushed main to origin", true)],
                spin("Deployment complete", [["Waiting for deployment", 500], ["preflight…", 450], ["image…", 550], ["health…", 650]]),
                spin('Shipped in 15 seconds <span class="cli-muted">(--rollback if needed)</span>', [["Finishing ship", 400]], "demo-created"),
                ["home-clack-done", glyph("elbow") + '<div><span class="demo-live">https://example.com</span></div>', "confetti"],
            ],
        },
    ];

    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reduced ? 0 : ms));

    function railTo(rail, row) {
        const mark = row.querySelector(".home-clack-glyph");
        rail.style.height = (row.offsetTop + mark.getBoundingClientRect().height / 2 - parseFloat(getComputedStyle(rail).top)) + "px";
    }

    // The pause before bun ship: the Ship it underline counts it down, and a click skips it.
    function waitForShip(alive) {
        if (reduced) return Promise.resolve();
        return new Promise((resolve) => {
            let over = false;
            const finish = () => {
                if (over) return;
                over = true;
                clearTimeout(timer);
                shipNow.removeEventListener("click", finish);
                shipNow.classList.remove("is-ready");
                resolve();
            };
            const timer = setTimeout(finish, SHIP_WAIT);
            shipNow.style.setProperty("--ms", SHIP_WAIT + "ms");
            shipNow.addEventListener("click", finish);
            if (alive()) shipNow.classList.add("is-ready");
            else finish();
        });
    }

    // Confetti with real depth: each piece gets a launch velocity in x, y and z, falls under gravity and tumbles on its own axis.
    function confetti(from) {
        if (reduced) return;
        const box = from.getBoundingClientRect(), x0 = box.left + box.width / 2, y0 = box.top + box.height / 2;
        const layer = document.createElement("div");
        layer.className = "demo-confetti";
        layer.style.perspectiveOrigin = x0 + "px " + y0 + "px";
        document.body.append(layer);
        const style = getComputedStyle(document.documentElement);
        const colors = ["--orange", "--orange", "--terminal-success", "--terminal-success", "--ink", "--terminal-info"].map((name) => style.getPropertyValue(name));
        let longest = 0;
        for (let i = 0; i < 90; i++) {
            const piece = document.createElement("i");
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, speed = 420 + Math.random() * 520;
            const vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed, vz = (Math.random() - 0.5) * 900, gravity = 1300;
            const axis = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5].map((n) => n.toFixed(2)).join(","), turns = 2 + Math.random() * 5;
            const seconds = 1.7 + Math.random() * 1.1, frames = [];
            for (let k = 0; k <= 12; k++) {
                const t = (k / 12) * seconds, drag = 1 - 0.18 * (k / 12);
                frames.push({
                    transform: "translate3d(" + (x0 + vx * t * drag) + "px," + (y0 + vy * t * drag + (gravity * t * t) / 2) + "px," + vz * t * drag + "px) rotate3d(" + axis + "," + turns * 360 * (k / 12) + "deg)",
                    opacity: k < 9 ? 1 : (12 - k) / 3,
                });
            }
            piece.style.background = colors[i % colors.length];
            if (i % 5 === 0) piece.style.borderRadius = "50%", piece.style.height = "8px";
            layer.append(piece);
            piece.animate(frames, { duration: seconds * 1000, delay: Math.random() * 120, easing: "linear", fill: "both" });
            longest = Math.max(longest, seconds * 1000 + 150);
        }
        setTimeout(() => layer.remove(), longest);
    }

    async function play() {
        const current = ++generation;
        const alive = () => current === generation && cli.isConnected;
        replay.classList.remove("is-ready");
        shipNow.classList.remove("is-ready");
        document.querySelectorAll(".demo-confetti").forEach((el) => el.remove());
        // The markup ships the finished first act for no-JS readers; the demo replaces it.
        out.innerHTML = "";
        typed.textContent = "";
        await wait(700);
        for (const [index, act] of acts.entries()) {
            if (!alive()) return;
            out.innerHTML = '<span class="home-clack-rail" aria-hidden="true"></span>';
            const rail = out.firstChild;
            typed.textContent = "";
            cursor.classList.remove("done");
            for (const character of act.command) {
                if (!alive()) return;
                typed.textContent += character;
                await wait(40 + Math.random() * 30);
            }
            cursor.classList.add("done");
            await wait(350);
            for (const [classes, html, effect, steps, hold] of act.rows) {
                if (!alive()) return;
                const row = document.createElement("div");
                row.className = "cli-step home-clack-row " + classes;
                row.innerHTML = steps ? glyph("diamond", "home-clack-active hero-working") + "<div></div>" : html;
                out.append(row);
                requestAnimationFrame(() => row.classList.add("visible"));
                railTo(rail, row);
                // a running step shimmers, and its hairline fills for exactly as long as the step takes
                for (const [text, ms] of steps ?? []) {
                    if (!alive()) return;
                    row.lastChild.innerHTML = '<div class="cli-muted demo-working">' + text + '<i class="demo-bar" style="--ms:' + ms + 'ms"></i></div>';
                    await wait(ms);
                }
                if (steps) { row.innerHTML = html; railTo(rail, row); }
                // the check mark is the moment of success; it then settles into clack's green diamond
                const mark = row.querySelector(".demo-check");
                if (mark) setTimeout(() => {
                    if (mark.isConnected) mark.outerHTML = glyph("diamond", "home-clack-submit demo-diamond" + (mark.classList.contains("is-fill") ? " home-clack-filled" : ""));
                }, reduced ? 0 : 1000);
                // the project name is typed in
                const name = row.querySelector("[data-project-name]");
                if (name && !reduced) {
                    const text = name.textContent;
                    name.textContent = "";
                    name.classList.add("is-typing");
                    await wait(300);
                    for (const character of text) {
                        if (!alive()) return;
                        name.textContent += character;
                        await wait(45);
                    }
                    name.classList.remove("is-typing");
                }
                // the template question sits unanswered for a second, then the first option is picked
                const pick = row.querySelector("[data-pick]");
                if (pick) {
                    await wait(1000);
                    if (!alive()) return;
                    pick.className = "cli-selected cli-option";
                    pick.innerHTML = '<span class="cli-dot">●</span>' + pick.textContent.slice(1);
                    row.classList.add("is-picked");
                }
                if (effect === "confetti") confetti(row.querySelector(".demo-live"));
                await wait(hold ?? (steps ? 300 : 500));
            }
            if (index < acts.length - 1) await waitForShip(alive);
        }
        if (alive()) replay.classList.add("is-ready");
    }

    replay.addEventListener("click", play);
    play();
})();
