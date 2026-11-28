import fs from "node:fs";
import path from "node:path";

const out = "dist";
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);

for (const item of ["index.html", "sizes.html", "src", "public"]) {
  fs.cpSync(item, path.join(out, item), { recursive: true });
}
