// Serve all four PasarKu sites at once, on the four loopback origins in
// PEER-CONFIG.md. Usage: node scripts/serve-all.mjs
//
//   Hub         http://127.0.0.1:8080/   (open this one)
//   Sayur Segar http://localhost:8081/
//   Roti Pagi   http://[::1]:8082/
//   Antar Cepat http://localhost:8083/
//
// Four different origins on one machine, like the Marrow Point example:
// the browser treats them as different sites, so the hub's consent cards
// appear before any peer contact. Stop with Ctrl-C. For production URLs,
// see PEER-CONFIG.md — these localhost addresses must be replaced there.
import { spawn } from "node:child_process";

const SITES = [
  { dir: "sites/pasarku-hub", port: 8080, host: "127.0.0.1" },
  { dir: "sites/sayur-segar", port: 8081, host: "localhost" },
  { dir: "sites/roti-pagi", port: 8082, host: "::1" },
  { dir: "sites/antar-cepat", port: 8083, host: "localhost" },
];

const children = SITES.map((site) => {
  const child = spawn(
    "node",
    ["scripts/serve.mjs", site.dir, "--port", String(site.port), "--host", site.host],
    { stdio: "inherit" },
  );
  child.on("error", (error) => {
    console.error(`Failed to serve ${site.dir}: ${error.message}`);
    process.exit(1);
  });
  return child;
});

console.log("PasarKu is serving on four origins. Open http://127.0.0.1:8080/ — try ?demo=zero-key for the no-key demo.");
console.log("Stop with Ctrl-C.");

const stop = () => {
  for (const child of children) {
    child.kill();
  }
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
