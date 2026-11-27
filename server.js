import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = 5173;
const waitlistFile = path.join(root, "data", "waitlist.json");

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

function readWaitlist() {
  try {
    const parsed = JSON.parse(fs.readFileSync(waitlistFile, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);

  if (url.pathname === "/api/waitlist" && req.method === "GET") {
    sendJson(res, 200, readWaitlist());
    return;
  }

  if (url.pathname === "/api/waitlist" && req.method === "POST") {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 100000) req.destroy();
    });
    req.on("end", () => {
      let body;
      try {
        body = JSON.parse(raw || "{}");
      } catch {
        sendJson(res, 400, { error: "The list could not be read." });
        return;
      }

      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const email = String(body.email || "").trim();
      const items = Array.isArray(body.items) ? body.items : [];
      const clean = items
        .map((item) => ({
          design: String(item.design || "").trim(),
          color: String(item.color || "").trim(),
          size: String(item.size || "").trim(),
          qty: Math.max(1, Math.min(10, Number(item.qty) || 1)),
        }))
        .filter((item) => item.design && item.color && item.size);

      if (!name || !phone || clean.length === 0) {
        sendJson(res, 400, { error: "A name, a phone number, and a size are required." });
        return;
      }

      const entries = readWaitlist();
      const entry = {
        id: `WL-${Date.now().toString().slice(-6)}`,
        name,
        phone,
        email,
        items: clean,
        createdAt: new Date().toISOString(),
      };
      entries.push(entry);
      fs.mkdirSync(path.dirname(waitlistFile), { recursive: true });
      fs.writeFileSync(waitlistFile, JSON.stringify(entries, null, 2));
      sendJson(res, 201, entry);
    });
    return;
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  if (pathname === "/data" || pathname.startsWith("/data/")) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const file = path.normalize(path.join(root, pathname));
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(file);
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(port, () => {
  console.log(`ZAVERA LUXURY  http://localhost:${port}`);
});
