// Home hero: a terminal demo of `bun create shibumi@latest` then `bun ship`.
// On wide screens each line also triggers a beat in the 3D stack (public/hero-stack.js).
(() => {
    const cli = document.querySelector(".hero .cli");
    const typed = cli?.querySelector("#typed");
    const cursor = cli?.querySelector("#cursor");
    const out = cli?.querySelector(".cli-output");
    const replay = cli?.querySelector(".hero-replay");
    if (!cli || !typed || !cursor || !out || !replay) return;

    const hero = cli.closest(".hero");
    const stage = hero.querySelector(".hero-stage");
    const canvas = stage?.querySelector("canvas");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = matchMedia("(min-width: 821px)");
    let scene = null;
    let generation = 0;

    const glyph = (shape, cls = "") => `<svg class="home-clack-glyph ${cls}"><use href="#home-clack-${shape}"/></svg>`;
    const done = glyph("diamond", "home-clack-submit home-clack-filled");
    const ok = (text, beat, steps) => ["", `${done}<div>${text}</div>`, beat, steps];

    // Row: [row classes, html, beat on reveal, in-progress steps [text, ms, beat], hold ms]
    const acts = [
        {
            command: "bun create shibumi@latest",
            rows: [
                ["home-clack-brand", `${glyph("elbow")}<strong>渋み&nbsp; shibumi</strong>`, "footprint"],
                ["home-clack-prompt", `${glyph("diamond", "home-clack-submit")}<div><div class="cli-question">Project name?</div><div class="cli-muted cli-option" data-project-name>quiet-bamboo</div></div>`, "named"],
                ["home-clack-prompt home-clack-select", `${glyph("diamond", "home-clack-active home-clack-filled")}<div><div class="cli-question">What are you shipping?</div><div class="cli-selected cli-option"><span class="cli-dot">●</span> Bun full-stack app (recommended)</div><div class="cli-muted cli-option">○ Blog with RSS, sitemap, SEO</div><div class="cli-muted cli-option">○ Static site: any framework's output</div></div>`, "drop", null, 2900],
                ["home-clack-prompt", `${glyph("diamond", "home-clack-submit")}<div><div class="cli-question">Deploy to a VPS now?</div><div class="cli-selected cli-option"><span class="cli-dot">●</span> Later</div></div>`],
                ["", `${glyph("circle", "home-clack-info home-clack-filled")}<div class="cli-muted">Template copied, dependencies installed, deploy script added (scripts/ship.ts)</div>`, "installed"],
                ["home-clack-done", `${glyph("elbow")}<div><strong>Created quiet-bamboo</strong><span class="home-clack-next"><b>Next:</b> cd quiet-bamboo &amp;&amp; bun dev</span></div>`, "seal"],
            ],
        },
        {
            command: "bun ship",
            rows: [
                ["home-clack-brand", `${glyph("elbow")}<strong>渋み&nbsp; ship</strong>`, "shipStart"],
                ok("1 commit ready to push", null, [["Fetching origin/main", 600, "fetch"]]),
                ok("test passed", "passed", [["Running bun run test", 550, "test"]]),
                ok("check passed", "passed", [["Running bun run check", 550, "check"]]),
                ok("Built and uploaded a1b2c3d (45 MiB, 7818747847bb)", null, [
                    ["Building linux/amd64 image from a1b2c3d", 1000, "buildImage"],
                    ["Packing image for SSH upload", 700, "pack"],
                    ["Uploading image to deploy@example-vps", 1300, "upload"],
                ]),
                ok("Pushed main to origin", "pushed"),
                ok("Deployment complete", null, [
                    ["Waiting for deployment", 500, "waiting"],
                    ["preflight…", 450, "preflight"],
                    ["image…", 550, "verifyImage"],
                    ["health…", 650, "land"],
                ]),
                ["home-clack-done", `${glyph("elbow")}<div><strong>Shipped in 15 seconds <span class="cli-muted">(--rollback if needed)</span></strong><span class="home-clack-next">https://example.com</span></div>`, "live"],
            ],
        },
    ];

    // The markup ships the finished first act for no-JS readers; the demo replaces it.
    typed.textContent = "";
    out.innerHTML = "";

    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reduced ? 0 : ms));
    const beat = (name) => name && scene?.beats[name]?.();

    function railTo(rail, row) {
        const mark = row.querySelector(".home-clack-glyph");
        rail.style.height = `${row.offsetTop + mark.getBoundingClientRect().height / 2 - parseFloat(getComputedStyle(rail).top)}px`;
    }

    async function loadScene() {
        if (!canvas || !wide.matches) return null;
        try {
            // Added from script so it also works when main.js swaps this page in without a full load.
            if (!document.querySelector('script[type="importmap"]')) {
                const map = document.createElement("script");
                map.type = "importmap";
                map.textContent = JSON.stringify({ imports: { three: "/vendor/three/build/three.module.min.js", "three/addons/": "/vendor/three/examples/jsm/" } });
                document.head.append(map);
            }
            const { createStack } = await import("/hero-stack.js");
            return createStack({
                canvas,
                stage,
                reduced,
                light: document.documentElement.dataset.theme === "light",
                nameSource: () => out.querySelector("[data-project-name]"),
            });
        } catch {
            stage.hidden = true; // no WebGL or the module failed: the terminal demo stands alone
            return null;
        }
    }

    async function play() {
        const current = ++generation;
        const alive = () => current === generation && cli.isConnected;
        replay.classList.remove("is-ready");
        scene?.reset();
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
                row.className = `cli-step home-clack-row ${classes}`;
                row.innerHTML = steps ? `${glyph("diamond", "home-clack-active hero-working")}<div class="cli-muted"></div>` : html;
                out.append(row);
                requestAnimationFrame(() => row.classList.add("visible"));
                railTo(rail, row);
                for (const [text, ms, effect] of steps ?? []) {
                    if (!alive()) return;
                    row.lastChild.textContent = text;
                    beat(effect);
                    await wait(ms);
                }
                if (steps) row.innerHTML = html;
                beat(effect);
                await wait(scene && hold ? hold : steps ? 250 : 500);
            }
            if (index < acts.length - 1) await wait(2400);
        }
        if (alive()) replay.classList.add("is-ready");
    }

    async function start() {
        generation++;
        scene?.dispose();
        scene = null;
        if (!cli.isConnected) return themeWatcher.disconnect(); // main.js swapped the page out
        scene = await loadScene();
        play();
    }

    replay.addEventListener("click", play);
    // The scene bakes its palette per theme, so a theme switch rebuilds it and restarts the demo.
    const themeWatcher = new MutationObserver(start);
    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    start();
})();
