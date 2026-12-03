// Vérifie, après « vite build », que le serveur démarre en production et
// sert le frontend : GET / renvoie index.html, un asset est servi, une
// route React renvoie index.html, /api/v1/health répond (200 si la base
// est joignable, 503 sinon : le build ne dépend pas de MySQL).
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";

const PORT = Number(process.env.CHECK_PORT) || 12099;
const BASE = `http://127.0.0.1:${PORT}`;

if (!existsSync("client/dist/index.html")) {
  console.error("client/dist/index.html introuvable : lancer d'abord le build du frontend.");
  process.exit(1);
}

const server = spawn(process.execPath, ["index.js"], {
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(PORT),
    // Clé temporaire : la vérification ne doit pas dépendre du .env
    PRIVATE_TOKEN_KEY: process.env.PRIVATE_TOKEN_KEY || randomBytes(32).toString("hex"),
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
server.stdout.on("data", (d) => (logs += d));
server.stderr.on("data", (d) => (logs += d));

async function waitForServer(timeoutMs = 10000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (server.exitCode !== null)
      throw new Error(`le serveur s'est arrêté (code ${server.exitCode})`);
    try {
      return await fetch(`${BASE}/api/v1/health`);
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error("le serveur ne répond pas");
}

function check(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`  ✔ ${message}`);
}

let failed = false;
try {
  const health = await waitForServer();
  const body = await health.json();
  check(
    [200, 503].includes(health.status),
    `/api/v1/health répond ${health.status} (base : ${body.database})`,
  );

  const home = await fetch(`${BASE}/`);
  const html = await home.text();
  check(home.ok && html.includes('<div id="root">'), "GET / renvoie index.html");

  const script = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  check(Boolean(script), "index.html référence un bundle JavaScript");
  const asset = await fetch(BASE + script);
  check(
    asset.ok && /immutable/.test(asset.headers.get("cache-control") || ""),
    `${script} servi avec un cache long`,
  );

  const spa = await fetch(`${BASE}/statistiques`);
  check(
    spa.ok && (await spa.text()).includes('<div id="root">'),
    "route React /statistiques : fallback SPA",
  );

  const api404 = await fetch(`${BASE}/api/v1/inexistante`);
  check(
    api404.status === 404 && /json/.test(api404.headers.get("content-type")),
    "route d'API inconnue : 404 JSON",
  );

  const csp = home.headers.get("content-security-policy") || "";
  check(!csp.includes("unsafe-eval"), "CSP sans 'unsafe-eval'");
  console.log("Démarrage en production vérifié.");
} catch (err) {
  failed = true;
  console.error(`✖ Vérification du démarrage échouée : ${err.message}`);
  console.error(logs);
} finally {
  const exited = new Promise((resolve) => server.once("exit", resolve));
  server.kill();
  await exited;
}
process.exitCode = failed ? 1 : 0;
