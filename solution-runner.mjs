#!/usr/bin/env node
/**
 * IEEEXtreme Solution Runner — zero-dependency Node server.
 *
 * Endpoints (all JSON unless noted):
 *   GET  /                      the runner UI (solution-runner.html)
 *   GET  /api/problems          problems, solutions, tests, docker availability
 *   POST /api/build             docker build for one solution   (NDJSON stream)
 *   POST /api/run               compile+run selected tests      (NDJSON stream)
 *   POST /api/abort             abort a running run
 *   POST /api/report            save a report + failing artifacts
 *
 * Run modes:
 *   docker  — persistent container per run: --network none, --memory, --cpus,
 *             --pids-limit, no-new-privileges; source mounted read-only.
 *             Uses the solution's Dockerfile image when present, else a pinned
 *             base image. DEFAULT.
 *   direct  — host execution (needs local toolchains). NO sandbox. Opt-in.
 *
 * Start:  node solution-runner.mjs [--open]      (env: PORT, default 8787)
 */
import http from "node:http";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { existsSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const PROBLEMS_DIR = path.join(ROOT, "problems");
const UI_FILE = path.join(ROOT, "solution-runner.html");
const PORT = Number(process.env.PORT) || 8787;
const OUT_CAP = 400_000;   // captured per-test output cap (bytes)
const LOG_CAP = 200_000;   // captured per-log cap (bytes)
const COMPILE_TIMEOUT_MS = 120_000;

/* ---------- language registry (mirrors docs/ARCHITECTURE.md adapters) ---------- */
const BASE_IMAGES = {
  c: "gcc:13-bookworm",
  cpp: "gcc:13-bookworm",
  java: "eclipse-temurin:21-jdk",
  rust: "rust:1.86-slim",
  go: "golang:1.24-bookworm",
  python: "python:3.12-slim",
};
const SRC_EXTS = { cpp: [".cpp", ".cc", ".cxx"], c: [".c"], java: [".java"], rust: [".rs"], go: [".go"], python: [".py"] };
const LANG_ALIASES = { c: "c", cpp: "cpp", "c++": "cpp", java: "java", rust: "rust", go: "go", golang: "go", python: "python", python3: "python" };

/* ---------- utils ---------- */
const safeTag = (s) => String(s).toLowerCase().replace(/[^a-z0-9_.-]+/g, "-").replace(/^-+|-+$/g, "") || "x";
const ident = (s) => (/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(String(s)) ? String(s) : null);

async function readBodyJSON(req, cap = 32_000_000) {
  const chunks = []; let n = 0;
  for await (const c of req) { chunks.push(c); n += c.length; if (n > cap) throw new Error("request body too large"); }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

/** spawn with args array (no shell). Resolves {code, stdout, stderr, timedOut, spawnErr} */
function proc(cmd, args, { input = null, cwd = undefined, timeoutMs = 0, onSpawn = null } = {}) {
  return new Promise((resolve) => {
    let child;
    try { child = spawn(cmd, args, { cwd, stdio: ["pipe", "pipe", "pipe"], shell: false }); }
    catch (e) { resolve({ code: null, stdout: "", stderr: "", spawnErr: String(e) }); return; }
    if (onSpawn) onSpawn(child);
    let out = Buffer.alloc(0), err = Buffer.alloc(0);
    const killTree = () => {
      try {
        if (process.platform === "win32") spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", shell: false });
        else child.kill("SIGKILL");
      } catch {}
    };
    let timedOut = false, done = false;
    const finish = (code) => { if (done) return; done = true; clearTimeout(timer); resolve({ code, stdout: out.toString("utf8"), stderr: err.toString("utf8"), timedOut, spawnErr: null, killTree }); };
    const timer = timeoutMs ? setTimeout(() => { timedOut = true; killTree(); }, timeoutMs) : null;
    child.stdout.on("data", (d) => { const b = Buffer.isBuffer(d) ? d : Buffer.from(String(d), "utf8"); if (out.length < OUT_CAP) out = Buffer.concat([out, b]).subarray(0, OUT_CAP); });
    child.stderr.on("data", (d) => { const b = Buffer.isBuffer(d) ? d : Buffer.from(String(d), "utf8"); if (err.length < LOG_CAP) err = Buffer.concat([err, b]).subarray(0, LOG_CAP); });
    child.on("error", () => finish(null));
    child.on("close", (code) => finish(code));
    child.stdin.on("error", () => {});
    if (input != null) child.stdin.end(typeof input === "string" ? Buffer.from(input) : input);
    else child.stdin.end();
  });
}

function dockerCLI(args, opts = {}) {
  return proc("docker", args, opts);
}

/* ---------- inventory ---------- */
async function detectSolution(dir) {
  const info = { dir: dir, name: path.basename(dir), lang: null, dockerfile: false, mainClass: "Main", entry: null, sourceFiles: [] };
  try {
    const manifest = JSON.parse(await fsp.readFile(path.join(dir, "manifest.json"), "utf8"));
    if (typeof manifest.language === "string") { const l = LANG_ALIASES[manifest.language.toLowerCase()]; if (l) info.lang = l; }
    if (typeof manifest.main_class === "string") { const mc = ident(manifest.main_class); if (mc) info.mainClass = mc; }
    if (typeof manifest.entry === "string") { const en = ident(manifest.entry); if (en) info.entry = en; }
  } catch { /* manifest optional */ }

  let files = [];
  try { files = (await fsp.readdir(dir)).filter((f) => !f.startsWith(".")); } catch {}
  if (files.includes("Dockerfile")) info.dockerfile = true;

  if (info.lang) {
    info.sourceFiles = files.filter((f) => SRC_EXTS[info.lang].includes(path.extname(f).toLowerCase()));
  } else {
    outer: for (const [lang, exts] of Object.entries(SRC_EXTS)) {
      const hits = files.filter((f) => exts.includes(path.extname(f).toLowerCase()));
      if (hits.length) { info.lang = lang; info.sourceFiles = hits; break outer; }
    }
  }
  if (info.lang === "python" && !info.entry && info.sourceFiles.length) info.entry = info.sourceFiles[0];
  if (info.lang === "rust" && info.sourceFiles.length) {
    // prefer a main.rs / root crate file
    info.entry = info.sourceFiles.find((f) => /(^|\/)(main|main\.rs)$/i.test(f)) || info.sourceFiles.find((f) => /^main\.rs$/i.test(f)) || info.sourceFiles[0];
  }
  return info;
}

async function collectTests(problemDir) {
  const testsDir = path.join(problemDir, "tests");
  if (!existsSync(testsDir)) return [];
  const out = [];
  async function walk(rel) {
    const abs = path.join(testsDir, rel);
    let entries;
    try { entries = await fsp.readdir(abs, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const relp = path.join(rel, e.name);
      if (e.isDirectory()) { await walk(relp); continue; }
      if (!e.name.toLowerCase().endsWith(".in") || e.name.startsWith(".")) continue;
      const dirRel = path.dirname(relp);
      const base = e.name.slice(0, -3);
      let expected = null;
      for (const cand of [".out", ".ans", ".sol", ".expected"]) {
        const p = path.join(testsDir, dirRel, base + cand);
        if (existsSync(p)) { expected = p; break; }
      }
      const relPosix = relp.split(path.sep).join("/");
      out.push({
        group: relPosix.includes("/") ? relPosix.split("/")[0] : "tests",
        name: relPosix.replace(/\.in$/i, ""),
        inputPath: path.join(testsDir, relp),
        expectedPath: expected,
        inputRel: "tests/" + relPosix,
        expectedRel: expected ? "tests/" + path.relative(testsDir, expected).split(path.sep).join("/") : null,
      });
    }
  }
  await walk("");
  return out;
}

async function problemConfig(problemDir) {
  const cfg = { timeLimitSec: null, memoryMB: null };
  try {
    const text = await fsp.readFile(path.join(problemDir, "config.yaml"), "utf8");
    const grab = (re) => { const m = text.match(re); const v = m ? Number(m[1]) : null; return Number.isFinite(v) ? v : null; };
    cfg.timeLimitSec = grab(/^\s*(?:time_limit_seconds|wall_clock_timeout_seconds):\s*([0-9.]+)\s*(?:#.*)?$/m);
    cfg.memoryMB = grab(/^\s*memory_limit_mb:\s*([0-9.]+)\s*(?:#.*)?$/m);
  } catch { /* optional */ }
  return cfg;
}

async function dockerInfo() {
  const r = await dockerCLI(["version", "--format", "{{.Server.Version}}"], { timeoutMs: 8_000 });
  return { available: r.code === 0, version: r.stdout.trim() || null };
}

async function listProblems() {
  let ids = [];
  try {
    ids = (await fsp.readdir(PROBLEMS_DIR, { withFileTypes: true }))
      .filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name);
  } catch { /* problems dir missing */ }
  const problems = [];
  for (const id of ids) {
    const pdir = path.join(PROBLEMS_DIR, id);
    let solDirs = [];
    try {
      solDirs = (await fsp.readdir(pdir, { withFileTypes: true }))
        .filter((e) => e.isDirectory() && /^solution\d+$/i.test(e.name)).map((e) => e.name);
    } catch {}
    const solutions = (await Promise.all(solDirs.map((s) => detectSolution(path.join(pdir, s)))))
      .sort((a, b) => path.basename(a.dir).localeCompare(path.basename(b.dir), undefined, { numeric: true }));
    problems.push({ id, dir: pdir, solutions, tests: await collectTests(pdir), config: await problemConfig(pdir) });
  }
  return { docker: await dockerInfo(), problems };
}

/* ---------- run orchestration ---------- */
const activeRuns = new Map(); // runId -> { aborted, killFns: [fn] }

function emit(res, obj) { try { res.write(JSON.stringify(obj) + "\n"); } catch { void 0; } }

function normalize(s, opt = {}) {
  let v = String(s ?? "");
  if (opt.crlf !== false) v = v.replace(/\r\n/g, "\n");
  if (opt.trailingSpace) v = v.split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n");
  if (opt.trailingNL) v = v.replace(/\n+$/, "");
  return v;
}

async function ensureImage(send, problemId, solName, solDir, lang, hasDockerfile) {
  const pinnedTag = `iexs/${safeTag(problemId)}/${safeTag(solName)}:latest`;
  if (hasDockerfile) {
    const inspect = await dockerCLI(["image", "inspect", pinnedTag], { timeoutMs: 10_000 });
    if (inspect.code === 0) return pinnedTag;
    send({ type: "stage", msg: `building image ${pinnedTag} from solution Dockerfile…` });
    const build = await dockerCLI(["build", "-t", pinnedTag, solDir], {
      timeoutMs: COMPILE_TIMEOUT_MS,
      onSpawn: (c) => {
        c.stdout.on("data", (d) => send({ type: "build", line: String(d) }));
        c.stderr.on("data", (d) => send({ type: "build", line: String(d) }));
      },
    });
    if (build.code === 0) return pinnedTag;
    send({ type: "build", line: `build exit ${build.code} — falling back to pinned base image` });
    if (build.stderr) send({ type: "build", line: build.stderr.slice(-4000) });
  }
  const base = BASE_IMAGES[lang];
  if (!base) { send({ type: "error", message: `no pinned base image for language "${lang}"` }); return null; }
  return base;
}

function dockerCompileCmd(lang, entry) {
  const S = "/app/src", W = "/app/work";
  switch (lang) {
    case "cpp":  return `mkdir -p ${W} && find ${S} -type f \\( -name '*.cpp' -o -name '*.cc' -o -name '*.cxx' \\) -exec g++ -O2 -std=c++17 -o ${W}/sol {} +`;
    case "c":    return `mkdir -p ${W} && find ${S} -type f -name '*.c' -exec gcc -O2 -o ${W}/sol {} +`;
    case "java": return `mkdir -p ${W} && javac -d ${W} ${S}/*.java`;
    case "rust": { const src = `${S}/${entry || "main.rs"}`; return `mkdir -p ${W} && rustc -O --edition 2021 -o ${W}/sol ${src}`; }
    case "go":   return `mkdir -p ${W}/src && cp -r ${S}/. ${W}/src/ && cd ${W}/src && (test -f go.mod || go mod init iexrun >/dev/null 2>&1) && go build -o ${W}/sol .`;
    case "python": return null; // interpreted
  }
  return null;
}

function dockerRunCmd(lang, entry) {
  const S = "/app/src", W = "/app/work";
  switch (lang) {
    case "cpp": case "c": case "rust": case "go": return `${W}/sol`;
    case "python": return `python3 ${S}/${entry || "main.py"}`;
  }
  return null;
}

function classify(pass, r) {
  if (pass === true) return "PASS";
  if (r.timedOut) return "TIMEOUT";
  if (pass === false) return r.code === 0 ? "FAIL" : "FAIL";
  if (r.code !== 0) return `RUNTIME-ERROR(exit ${r.code ?? "?"})`;
  return "NO-EXPECTED";
}

async function handleRun(req, res, body) {
  const runId = "r" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
  const reg = { aborted: false, killFns: [] };
  activeRuns.set(runId, reg);
  const stopAll = () => { reg.aborted = true; for (const k of reg.killFns) { try { k(); } catch {} } };
  res.on("close", stopAll);

  res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Run-Id": runId });
  const send = (o) => emit(res, o);
  send({ type: "hello", runId, mode: body.mode || "docker" });

  try {
    const { problemId, solutionName } = body;
    const mode = body.mode === "direct" ? "direct" : "docker";
    const timeoutMs = Math.max(1_000, Math.min(600_000, Number(body.timeoutMs) || 10_000));
    const memoryMB = Math.max(64, Math.min(8192, Number(body.memoryMB) || 512));
    const cpus = String(Math.max(0.1, Math.min(16, Number(body.cpus) || 1)));
    const compare = body.compare || {};

    const pdir = path.join(PROBLEMS_DIR, safeTag(problemId));
    if (!problemId || !existsSync(pdir) || path.resolve(pdir) !== path.resolve(path.join(PROBLEMS_DIR, problemId))) {
      send({ type: "error", message: `problem "${problemId}" not found` }); return res.end();
    }
    const solDir = path.join(pdir, String(solutionName || ""));
    if (!solutionName || !existsSync(solDir) || path.resolve(solDir).indexOf(path.resolve(pdir) + path.sep) !== 0) {
      send({ type: "error", message: `solution "${solutionName}" not found` }); return res.end();
    }
    const info = await detectSolution(solDir);
    const lang = info.lang;
    if (!lang) { send({ type: "error", message: "could not infer language from solution files" }); return res.end(); }
    send({ type: "stage", msg: `[${mode}] ${problemId}/${solutionName} · language=${lang}${info.dockerfile ? " · Dockerfile=yes" : ""}` });

    // test selection
    const testList = [];
    if (body.stdinOverride !== null && body.stdinOverride !== undefined) {
      testList.push({ group: "manual", name: "stdin", inputPath: null, expectedPath: null, inputRel: null, expectedRel: null });
    } else {
      for (const t of (Array.isArray(body.tests) ? body.tests : [])) {
        if (!t || typeof t.inputRel !== "string" || !t.inputRel.startsWith("tests/")) continue;
        const inAbs = path.join(pdir, t.inputRel);
        if (path.resolve(inAbs).indexOf(path.resolve(pdir) + path.sep) !== 0) continue;
        const expAbs = t.expectedRel ? path.join(pdir, t.expectedRel) : null;
        testList.push({ group: String(t.group || "tests"), name: String(t.name), inputPath: inAbs, expectedPath: expAbs, inputRel: t.inputRel, expectedRel: t.expectedRel || null });
      }
    }
    if (!testList.length) { send({ type: "error", message: "no tests selected" }); return res.end(); }

    const runOne = async (i, t, r) => {
      const actual = (r.stdout ?? "").slice(0, OUT_CAP);
      let expected = null, pass = null;
      if (t.expectedPath) {
        try { expected = (await fsp.readFile(t.expectedPath, "utf8")).slice(0, OUT_CAP); } catch { expected = null; }
        if (expected != null) {
          pass = normalize(actual, compare) === normalize(expected, compare) && r.code === 0 && !r.timedOut;
        }
      }
      const verdict = reg.aborted ? "ABORTED" : pass === true ? "PASS" : r.timedOut ? "TIMEOUT" : pass === false ? "FAIL" : r.code !== 0 ? `RUNTIME-ERROR(exit ${r.code ?? "?"})` : "NO-EXPECTED";
      if (pass === true) passedCount++;
      send({ type: "test", index: i, group: t.group, name: t.name, inputRel: t.inputRel, expectedRel: t.expectedRel, pass, verdict, durationMs: r.durationMs,
             exitCode: r.code, timedOut: !!r.timedOut, actual, expected, stderr: (r.stderr || "").slice(0, LOG_CAP) });
    };
    let passedCount = 0;

    if (mode === "docker") {
      const image = await ensureImage(send, problemId, solutionName, solDir, lang, info.dockerfile);
      if (!image || reg.aborted) { if (!reg.aborted) send({ type: "error", message: "image unavailable" }); return res.end(); }
      send({ type: "stage", msg: `image: ${image}` });

      // Two image styles are supported:
      //  (a) entrypoint-solver image — Dockerfile bakes the compiled binary in
      //      and sets ENTRYPOINT; run it one-shot per test (no inline compile).
      //  (b) toolchain image — persistent container + inline compile via bash.
      let entrypointMode = false;
      const ci = await dockerCLI(["image", "inspect", image], { timeoutMs: 10_000 });
      if (ci.code === 0) {
        try {
          const arr = JSON.parse(ci.stdout);
          const cfg = Array.isArray(arr) ? (arr[0] && arr[0].Config) || {} : {};
          entrypointMode = Array.isArray(cfg.Entrypoint) && cfg.Entrypoint.length > 0;
        } catch { /* inspect unreadable — fall back to toolchain mode */ }
      }
      send({ type: "stage", msg: entrypointMode
        ? "image defines ENTRYPOINT — compiled solver runs one-shot per test"
        : "toolchain image — persistent container + inline compile" });

      if (entrypointMode) {
        for (let i = 0; i < testList.length; i++) {
          if (reg.aborted) { send({ type: "aborted" }); return res.end(); }
          const t = testList[i];
          const oname = `iexone-${runId}-${i}`;
          reg.killFns.push(() => dockerCLI(["rm", "-f", oname], { timeoutMs: 20_000, shell: false }).catch?.(() => {}));
          send({ type: "test-start", index: i, group: t.group, name: t.name, inputRel: t.inputRel });
          const input = t.inputPath ? await fsp.readFile(t.inputPath, "utf8") : String(body.stdinOverride ?? "");
          const t0 = Date.now();
          const r = await dockerCLI([
            "run", "--rm", "--name", oname,
            "--network", "none",
            "--memory", `${memoryMB}m`, "--memory-swap", `${memoryMB}m`,
            "--cpus", cpus, "--pids-limit", "256",
            "--security-opt", "no-new-privileges",
            "-i", image,
          ], { timeoutMs, input });
          r.durationMs = Date.now() - t0;
          await runOne(i, t, r);
          dockerCLI(["rm", "-f", oname], { timeoutMs: 20_000 }); // timeouts/orphans cleanup
        }
        if (reg.aborted) { send({ type: "aborted" }); return res.end(); }
        send({ type: "done", summary: { total: testList.length, passed: passedCount, compiled: true } });
        return res.end();
      }

      const cname = `iex-run-${runId}`;
      const start = await dockerCLI([
        "run", "-d", "--name", cname,
        "--network", "none",
        "--memory", `${memoryMB}m`, "--memory-swap", `${memoryMB}m`,
        "--cpus", cpus, "--pids-limit", "256",
        "--security-opt", "no-new-privileges",
        "--volume", `${solDir}:/app/src:ro`,
        image, "sleep", "infinity",
      ], { timeoutMs: 60_000 });
      if (start.code !== 0 || !start.stdout.trim()) {
        send({ type: "error", message: "docker run failed: " + (start.stderr.slice(0, 4000) || "(no stderr)") });
        return res.end();
      }
      const killContainer = () => { dockerCLI(["rm", "-f", cname], { timeoutMs: 20_000 }); };
      reg.killFns.push(killContainer);

      const cCmd = dockerCompileCmd(lang, info.entry);
      if (cCmd) {
        send({ type: "stage", msg: "compiling in container…" });
        const c = await dockerCLI(["exec", "-i", cname, "bash", "-c", cCmd], { timeoutMs: COMPILE_TIMEOUT_MS });
        send({ type: "compile", ok: c.code === 0, exitCode: c.code, timedOut: !!c.timedOut, stdout: c.stdout, stderr: c.stderr });
        if (c.code !== 0) { killContainer(); send({ type: "done", summary: { total: 0, passed: 0, compiled: false } }); return res.end(); }
      } else {
        send({ type: "compile", ok: true, exitCode: 0, stdout: "", stderr: "" });
      }

      for (let i = 0; i < testList.length; i++) {
        if (reg.aborted) { send({ type: "aborted" }); killContainer(); return res.end(); }
        const t = testList[i];
        send({ type: "test-start", index: i, group: t.group, name: t.name, inputRel: t.inputRel });
        const input = t.inputPath ? await fsp.readFile(t.inputPath, "utf8") : String(body.stdinOverride ?? "");
        const rCmd = dockerRunCmd(lang, info.entry);
        if (!rCmd) { send({ type: "error", message: "no run command for " + lang }); killContainer(); return res.end(); }
        const t0 = Date.now();
        const r = await dockerCLI(["exec", "-i", cname, "bash", "-c", rCmd], { timeoutMs, input });
        r.durationMs = Date.now() - t0;
        await runOne(i, t, r);
      }
      if (reg.aborted) { send({ type: "aborted" }); killContainer(); return res.end(); }
      send({ type: "stage", msg: "removing container…" });
      killContainer();
      send({ type: "done", summary: { total: testList.length, passed: passedCount, compiled: true } });
      return res.end();
    }

    if (mode === "direct") {
      send({ type: "stage", msg: "⚠ DIRECT MODE — running on host without a sandbox" });
      const work = path.join(os.tmpdir(), `iex-direct-${runId}`);
      mkdirSync(work, { recursive: true });
      reg.killFns.push(() => { fsp.rm(work, { recursive: true, force: true }).catch(() => {}); });

      let exe = null;
      if (lang !== "python") {
        send({ type: "stage", msg: "compiling on host…" });
        const exeName = process.platform === "win32" ? "sol.exe" : "sol";
        const srcAbs = info.sourceFiles.map((f) => path.join(solDir, f));
        let comp;
        if (lang === "cpp") comp = await proc("g++", ["-O2", "-std=c++17", "-o", path.join(work, exeName), ...srcAbs], { timeoutMs: COMPILE_TIMEOUT_MS });
        else if (lang === "c") comp = await proc("gcc", ["-O2", "-o", path.join(work, exeName), ...srcAbs], { timeoutMs: COMPILE_TIMEOUT_MS });
        else if (lang === "java") comp = await proc("javac", ["-d", work, ...srcAbs], { timeoutMs: COMPILE_TIMEOUT_MS });
        else if (lang === "rust") comp = await proc("rustc", ["-O", "--edition", "2021", "-o", path.join(work, exeName), path.join(solDir, info.entry || "main.rs")], { timeoutMs: COMPILE_TIMEOUT_MS });
        else if (lang === "go") {
          await fsp.cp(solDir, work, { recursive: true, filter: (s) => !s.includes("node_modules") });
          try { await fsp.access(path.join(work, "go.mod")); } catch { await fsp.writeFile(path.join(work, "go.mod"), "module iexrun\n\ngo 1.21\n", "utf8"); }
          comp = await proc("go", ["build", "-o", path.join(work, exeName), "."], { cwd: work, timeoutMs: COMPILE_TIMEOUT_MS });
        }
        send({ type: "compile", ok: comp.code === 0, exitCode: comp.code, timedOut: !!comp.timedOut, stdout: comp.stdout, stderr: comp.stderr });
        if (comp.code !== 0) { send({ type: "done", summary: { total: 0, passed: 0, compiled: false } }); return res.end(); }
        exe = path.join(work, exeName);
      }

      for (let i = 0; i < testList.length; i++) {
        if (reg.aborted) { send({ type: "aborted" }); return res.end(); }
        const t = testList[i];
        send({ type: "test-start", index: i, group: t.group, name: t.name });
        const input = t.inputPath ? await fsp.readFile(t.inputPath, "utf8") : String(body.stdinOverride ?? "");
        let args, cmd;
        if (lang === "python") { cmd = "python"; args = [path.join(solDir, info.entry || "main.py")]; }
        else if (lang === "java") { cmd = "java"; args = ["-cp", work, info.mainClass]; }
        else { cmd = exe; args = []; }
        const t0 = Date.now();
        const r = await proc(cmd, args, { input, cwd: work, timeoutMs, onSpawn: (c) => {} });
        r.durationMs = Date.now() - t0;
        await runOne(i, t, r);
      }
      if (reg.aborted) { send({ type: "aborted" }); return res.end(); }
      send({ type: "done", summary: { total: testList.length, passed: passedCount, compiled: true } });
      return res.end();
    }

    send({ type: "error", message: "unknown mode" });
    res.end();
  } catch (e) {
    send({ type: "error", message: "internal: " + String(e && e.message || e) });
    res.end();
  }
}

/* ---------- build / abort / report ---------- */
async function handleBuild(req, res, body) {
  const solDir = path.join(PROBLEMS_DIR, safeTag(body.problemId), String(body.solutionName || ""));
  if (!body.problemId || !existsSync(solDir)) { res.writeHead(404); return res.end(JSON.stringify({ error: "solution not found" })); }
  res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" });
  const tag = `iexs/${safeTag(body.problemId)}/${safeTag(body.solutionName)}:latest`;
  emit(res, { type: "stage", msg: "building " + tag });
  const child = spawn("docker", ["build", "-t", tag, solDir], { stdio: ["pipe", "pipe", "pipe"], shell: false });
  child.stdout.setEncoding("utf8"); child.stderr.setEncoding("utf8");
  child.stdout.on("data", (d) => emit(res, { type: "build", line: d }));
  child.stderr.on("data", (d) => emit(res, { type: "build", line: d }));
  child.on("error", (e) => emit(res, { type: "error", message: String(e) }));
  child.on("close", (code) => emit(res, { type: "done", ok: code === 0, tag }) || res.end());
}

async function handleAbort(req, res, body) {
  const reg = activeRuns.get(String(body.runId));
  if (!reg) { res.writeHead(404); return res.end(JSON.stringify({ stopped: false })); }
  reg.aborted = true;
  for (const k of reg.killFns) { try { k(); } catch {} }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ stopped: true }));
}

async function handleReport(req, res, body) {
  const pdir = path.join(PROBLEMS_DIR, safeTag(body.problemId));
  if (!existsSync(pdir)) { res.writeHead(404); return res.end(JSON.stringify({ error: "problem not found" })); }
  const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const repDir = path.join(pdir, "reports");
  mkdirSync(repDir, { recursive: true });
  const repPath = path.join(repDir, `run-${ts}.md`);
  await fsp.writeFile(repPath, String(body.md ?? ""), "utf8");

  const artifacts = [];
  const fails = Array.isArray(body.failures) ? body.failures : [];
  if (fails.length) {
    const artDir = path.join(pdir, "artifacts", `run-${ts}`);
    for (const [i, f] of fails.entries()) {
      if (!f.inputRel || !String(f.inputRel).startsWith("tests/")) continue;
      const sub = path.join(artDir, `${i + 1}-${safeTag(f.name || "case")}`);
      mkdirSync(sub, { recursive: true });
      try { await fsp.copyFile(path.join(pdir, f.inputRel), path.join(sub, "input.txt")); artifacts.push(path.relative(pdir, path.join(sub, "input.txt"))); } catch {}
      if (f.expectedRel) { try { await fsp.copyFile(path.join(pdir, f.expectedRel), path.join(sub, "expected.txt")); artifacts.push(path.relative(pdir, path.join(sub, "expected.txt"))); } catch {} }
      if (typeof f.actual === "string") { await fsp.writeFile(path.join(sub, "actual.txt"), f.actual, "utf8"); artifacts.push(path.relative(pdir, path.join(sub, "actual.txt"))); }
    }
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true, reportPath: repPath, artifacts }));
}

/* ---------- http ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(await fsp.readFile(UI_FILE, "utf8"));
    }
    if (req.method === "GET" && url.pathname === "/api/problems") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify(await listProblems()));
    }
    if (req.method === "POST" && url.pathname === "/api/run") return await handleRun(req, res, await readBodyJSON(req));
    if (req.method === "POST" && url.pathname === "/api/build") return await handleBuild(req, res, await readBodyJSON(req));
    if (req.method === "POST" && url.pathname === "/api/abort") return await handleAbort(req, res, await readBodyJSON(req));
    if (req.method === "POST" && url.pathname === "/api/report") return await handleReport(req, res, await readBodyJSON(req));
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  } catch (e) {
    try { res.writeHead(500, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: String(e && e.message || e) })); } catch {}
  }
});
server.listen(PORT, () => {
  console.log(`candidate runner: http://localhost:${PORT}   (workspace: ${ROOT})`);
  if (process.argv.includes("--open") && process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", `http://localhost:${PORT}`], { shell: false, stdio: "ignore" });
  }
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => {
  console.log("\nstopping — aborting active runs…");
  for (const r of activeRuns.values()) { r.aborted = true; for (const k of r.killFns) { try { k(); } catch {} } }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500);
});
process.on("uncaughtException", (e) => {
  console.error("[survived] uncaught:", e && (e.stack || e.message || e));
});
