import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const baseline = JSON.parse(
  readFileSync("qa/evidence/wp101/baseline.json", "utf8"),
);
for (const [path, expected] of Object.entries(baseline.data_hashes)) {
  const observed = createHash("sha256")
    .update(readFileSync(path))
    .digest("hex");
  if (observed !== expected)
    throw new Error(`Held source/derived data changed: ${path}`);
}
for (const path of [
  "data/validated/programs.jsonl",
  "data/validated/announcements.jsonl",
]) {
  for (const line of readFileSync(path, "utf8").trim().split("\n")) {
    const row = JSON.parse(line);
    if (row.publishable !== false || row.reviewStatus !== "review_pending")
      throw new Error(`Data hold broken: ${row.id}`);
    if (path.includes("announcements") && row.rulesComplete !== false)
      throw new Error(`Rules incorrectly approved: ${row.id}`);
  }
}
console.log(
  `PASS ${Object.keys(baseline.data_hashes).length} held data files unchanged; no review/publication release`,
);
