const http = require("node:http");
const os = require("node:os");

const PORT = Number(process.env.PORT) || 3000;
const APP_VERSION = process.env.APP_VERSION || "1.0.0";
const IMAGE_TAG = process.env.IMAGE_TAG || "latest";
const REGISTRY = process.env.REGISTRY || "Docker Hub (Multi-Registry Sync)";
const POD_NAME = process.env.HOSTNAME || os.hostname();

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>gitaction-node | DevSecOps & GitOps</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0b1120; color: #f8fafc; margin: 0; padding: 36px 20px; text-align: center; }
    .wrap { max-width: 780px; margin: auto; }
    .badge { display: inline-block; background: #064e3b; color: #6ee7b7; padding: 4px 12px; border-radius: 99px; font-size: 12px; font-weight: 600; }
    h1 { font-size: 28px; margin: 14px 0 6px; }
    p { color: #94a3b8; margin-bottom: 22px; font-size: 14px; }
    .env-bar { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; margin-bottom: 28px; }
    .pill { background: #1e293b; border: 1px solid #334155; padding: 6px 12px; border-radius: 8px; font-size: 12px; color: #cbd5e1; font-family: monospace; }
    .pill b { color: #38bdf8; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; text-align: left; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 18px; }
    .card small { color: #38bdf8; font-family: monospace; font-weight: 600; font-size: 11px; }
    .card h3 { margin: 4px 0 6px; font-size: 15px; color: #fff; }
    .card span { font-size: 12.5px; color: #94a3b8; line-height: 1.5; display: block; }
  </style>
</head>
<body>
  <div class="wrap">
    <span class="badge">● GITOPS PIPELINE ACTIVE</span>
    <h1>gitaction-node CI/CD Dashboard</h1>
    <p>Node.js 22 · Trivy Security Scans · Multi-Registry Push · ArgoCD Sync</p>

    <div class="env-bar">
      <div class="pill"><b>POD:</b> ${POD_NAME}</div>
      <div class="pill"><b>VERSION:</b> v${APP_VERSION}</div>
      <div class="pill"><b>SHA TAG:</b> ${IMAGE_TAG.slice(0, 7)}</div>
      <div class="pill"><b>ACTIVE REGISTRY:</b> ${REGISTRY}</div>
    </div>

    <div class="grid">
      <div class="card">
        <small>JOBS 0 – 2 · DEVSECOPS</small>
        <h3>Test, Build &amp; Trivy Scan</h3>
        <span>ESLint, unit tests, Trivy FS scan, Docker build, and Trivy image vulnerability scan.</span>
      </div>
      <div class="card">
        <small>JOBS 3 – 5 · REGISTRIES</small>
        <h3>3-Way Image Push</h3>
        <span>Synced to Docker Hub, GitHub Container Registry (GHCR), and AWS ECR (ap-southeast-2).</span>
      </div>
      <div class="card">
        <small>JOB 6 · GITOPS DEPLOY</small>
        <h3>Helm &amp; ArgoCD Sync</h3>
        <span>Auto-commits SHA tag to <code>helm/values.yaml</code> and syncs to Amazon EKS (<code>argo</code>).</span>
      </div>
    </div>
  </div>
</body>
</html>`;

function createServer() {
  return http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          status: "ok",
          app: "gitaction-node",
          pod: POD_NAME,
          version: APP_VERSION,
          tag: IMAGE_TAG,
          registry: REGISTRY,
        })
      );
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`gitaction-node v${APP_VERSION} running on port ${PORT} (${POD_NAME})`);
  });
}

module.exports = { createServer };
