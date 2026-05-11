import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");

assert.equal(
  html.includes('type="module"'),
  false,
  "index.html should be double-click friendly and not depend on file:// ES modules",
);
assert.equal(
  html.includes('from "./calc.js"'),
  false,
  "index.html should inline its browser logic instead of importing calc.js",
);

console.log("ok - index.html is self-contained for file:// use");
