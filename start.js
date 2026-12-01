#!/usr/bin/env node
/**
 * Runs the client (Next.js) and server (Express) dev servers together.
 *
 *   node start.js        or   npm start
 *
 * Output from each app is prefixed with its name. Ctrl+C stops both.
 * If either app exits, the other is stopped too.
 */
const { spawn, spawnSync } = require("node:child_process");

const apps = [
  { name: "server", color: "\x1b[36m" }, // cyan
  { name: "client", color: "\x1b[35m" }, // magenta
];
const reset = "\x1b[0m";
const isWindows = process.platform === "win32";

const children = [];
let shuttingDown = false;

function prefixLines(name, color, stream, target) {
  let buffered = "";
  stream.on("data", (chunk) => {
    buffered += chunk.toString();
    const lines = buffered.split(/\r?\n/);
    buffered = lines.pop();
    for (const line of lines) target.write(`${color}[${name}]${reset} ${line}\n`);
  });
  stream.on("end", () => {
    if (buffered) target.write(`${color}[${name}]${reset} ${buffered}\n`);
  });
}

function stopAll(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    if (isWindows) {
      // npm on Windows runs through cmd.exe, so kill the whole process tree.
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  }
  process.exitCode = exitCode;
}

// Both apps import the compiled shared/ package, so build it first (takes a second or two).
const shared = spawnSync("npm run build --workspace shared", { cwd: __dirname, shell: true, stdio: "inherit" });
if (shared.status !== 0) {
  console.error("Building shared/ failed, so the apps weren't started.");
  process.exit(shared.status ?? 1);
}

for (const { name, color } of apps) {
  // A single command string: on Windows npm is a .cmd file and must run through a shell.
  const child = spawn(`npm run dev --workspace ${name}`, {
    cwd: __dirname,
    shell: true,
    env: { ...process.env, FORCE_COLOR: "1" },
  });
  children.push(child);

  prefixLines(name, color, child.stdout, process.stdout);
  prefixLines(name, color, child.stderr, process.stderr);

  child.on("exit", (code) => {
    if (!shuttingDown) {
      console.log(`${color}[${name}]${reset} exited with code ${code ?? 0}, stopping the other app`);
      stopAll(code ?? 0);
    }
  });
}

console.log("Starting server (port 4000) and client (port 3000, or the next free port). Press Ctrl+C to stop.\n");

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
