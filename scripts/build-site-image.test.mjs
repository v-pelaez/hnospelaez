import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

// Only the argument checks and the missing-tools message: a real build needs skopeo and
// tar, which are checked in CI. Skipped where bash is not available.
const commit = "0123456789abcdef0123456789abcdef01234567";
const script = join(process.cwd(), "scripts", "build-site-image.sh").replaceAll("\\", "/");

function findBash() {
  const candidates =
    process.platform === "win32" ? ["C:\\Program Files\\Git\\bin\\bash.exe", "bash"] : ["bash"];
  for (const candidate of candidates) {
    const check = spawnSync(candidate, ["-c", 'test -f "$1"', "--", script], {
      encoding: "utf8",
    });
    if (check.status === 0) return candidate;
  }
  return null;
}

const bash = findBash();
const canRun = bash !== null;
// On a machine that has skopeo installed there is no "missing tool" to see
const hasSkopeo =
  canRun && spawnSync(bash, ["-c", "command -v skopeo"], { encoding: "utf8" }).status === 0;

describe("build-site-image.sh", { skip: !canRun }, () => {
  let dir;

  before(() => {
    dir = mkdtempSync(join(tmpdir(), "build-site-image-"));
    mkdirSync(join(dir, "context", "site"), { recursive: true });
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  });

  const run = (args) => spawnSync(bash, [script, ...args], { cwd: dir, encoding: "utf8" });

  it("needs three arguments", () => {
    const result = run(["context"]);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Usage/);
  });

  it("rejects a commit that is not a full sha", () => {
    const result = run(["context", "abc123", "out"]);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /40-character/);
  });

  it("rejects a context without a site folder", () => {
    const result = run(["missing", commit, "out"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no site\/ folder/);
  });

  // The arguments are valid here, so this only fails on the tool check
  it("says which tool is missing, after the arguments are checked", { skip: hasSkopeo }, () => {
    const result = run(["context", commit, "out"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /skopeo is not installed/);
  });
});
