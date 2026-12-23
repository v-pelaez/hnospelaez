import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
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

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out.sort();
}

// Extracts every `run:` scalar (single-line or block `|` / `>`) from a workflow YAML file.
function extractRunBlocks(yamlText) {
  const lines = yamlText.split(/\r?\n/);
  const blocks = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = /^(\s*)(-\s+)?run:\s*(.*)$/.exec(lines[i]);
    if (!match) continue;
    const keyIndent = match[1].length + (match[2] ? match[2].length : 0);
    const rest = match[3].trim();
    const isBlockScalar = /^[|>][+-]?(\s+#.*)?$/.test(rest);
    const collected = isBlockScalar ? [] : [rest];
    while (i + 1 < lines.length) {
      const next = lines[i + 1];
      if (next.trim() === "") {
        collected.push(next);
        i += 1;
        continue;
      }
      const nextIndent = /^\s*/.exec(next)[0].length;
      if (nextIndent <= keyIndent) break;
      collected.push(next);
      i += 1;
    }
    blocks.push(collected.join("\n"));
  }
  return blocks;
}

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

// The repository is public, so the Forgejo files must not hold any private connection
// detail: those come from Forgejo variables and secrets (see .forgejo/README.md). The
// shape patterns below are generic, so this test leaks nothing itself. Exact private
// values are checked from sources git never tracks (see privateLiterals). A failure
// reports the file, the pattern name and a count, never the matched text.
describe(".forgejo files keep private values out of the repository", () => {
  const forgejoDir = join(process.cwd(), ".forgejo");
  const files = listFiles(forgejoDir);
  const rel = (file) => relative(process.cwd(), file).replaceAll("\\", "/");

  // Pieces are joined so that this file does not contain the marker it looks for
  const shapePatterns = [
    ["a redaction marker", new RegExp("REDAC" + "TED", "i")],
    ["an internal (.home.) domain", /\.home\./i],
    ["an SSH public key", /\b(?:ssh-(?:ed25519|rsa|dss)|ecdsa-sha2-nistp\d+)\s+AAAA/],
    ["base64 key material", /AAAA[A-Za-z0-9+/]{20,}/],
    ["a known_hosts [host]:port entry", /\[[A-Za-z0-9.-]+\]:\d+/],
    ["a literal SSH port option", /(?:\s-[Pp]\s*|\bPort[ =]+)\d+/],
    ["a literal user@host target", /\b[a-z_][a-z0-9_-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+\b/],
  ];

  // Private values from places git never tracks: the PRIVATE_LITERALS variable (newline or
  // comma separated) and the ignored file `.private-literals` (one per line, `#` comments)
  function privateLiterals() {
    const fromEnv = (process.env.PRIVATE_LITERALS ?? "").split(/[\n,]/);
    const listFile = join(process.cwd(), ".private-literals");
    const fromFile = existsSync(listFile)
      ? readFileSync(listFile, "utf8")
          .split(/\r?\n/)
          .filter((line) => !line.trimStart().startsWith("#"))
      : [];
    return [...fromEnv, ...fromFile].map((value) => value.trim()).filter((value) => value !== "");
  }

  function countOccurrences(text, value) {
    return text.split(value).length - 1;
  }

  it("finds all expected files under .forgejo/", () => {
    const relPaths = files.map((file) => relative(forgejoDir, file).replaceAll("\\", "/"));
    assert.deepEqual(relPaths, [
      "README.md",
      "default_merge_message/MERGE_TEMPLATE.md",
      "default_merge_message/REBASE-MERGE_TEMPLATE.md",
      "default_merge_message/SQUASH_TEMPLATE.md",
      "workflows/ci.yml",
      "workflows/deploy.yml",
      "workflows/publish-image.yml",
    ]);
  });

  it("merge message templates keep a body and never carry the server's address", () => {
    const templates = files.filter((file) => file.endsWith("_TEMPLATE.md"));
    assert.equal(templates.length, 3);
    for (const file of templates) {
      const text = readFileSync(file, "utf8");
      const body = text.split(/\r?\n/).slice(1).join("\n");
      // With an empty body Forgejo uses its default one, Reviewed-on line included
      assert.notEqual(body.trim(), "", `${rel(file)} has no body`);
      assert.doesNotMatch(text, /ReviewedOn|ReviewedBy/, `${rel(file)} can leak the address`);
    }
  });

  it("contains no private-looking host, port, user, key or placeholder", () => {
    const findings = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const [name, regex] of shapePatterns) {
        const count = text.match(new RegExp(regex.source, `${regex.flags}g`))?.length ?? 0;
        if (count > 0) findings.push(`${rel(file)}: ${name} x${count}`);
      }
    }
    assert.deepEqual(findings, []);
  });

  it("never interpolates ${{ ... }} inside workflow run: blocks", () => {
    assert.deepEqual(
      extractRunBlocks("steps:\n  - run: echo ${{ vars.FOO }}\n  - name: x\n    run: |\n      ok"),
      ["echo ${{ vars.FOO }}", "      ok"],
    );

    const workflowFiles = files.filter((file) => /\.ya?ml$/.test(file));
    assert.ok(workflowFiles.length >= 3);
    for (const file of workflowFiles) {
      const runBlocks = extractRunBlocks(readFileSync(file, "utf8"));
      assert.ok(runBlocks.length > 0, `${rel(file)} should contain at least one run: step`);
      for (const block of runBlocks) {
        assert.equal(
          block.includes("${{"),
          false,
          `${rel(file)} interpolates an expression inside a run: block`,
        );
      }
    }
  });

  it("reads the server settings only from Forgejo variables", () => {
    const read = (name) => readFileSync(join(forgejoDir, "workflows", name), "utf8");
    const deploy = read("deploy.yml");
    for (const name of ["REGISTRY_HOST", "VPS_HOST", "VPS_PORT", "DROPOFF_USER", "VPS_HOST_KEY"]) {
      assert.ok(deploy.includes(`${name}: \${{ vars.${name} }}`), `deploy.yml lacks vars.${name}`);
    }
    assert.ok(read("publish-image.yml").includes("REGISTRY_HOST: ${{ vars.REGISTRY_HOST }}"));
  });

  it("pins every action to a full commit SHA", () => {
    for (const file of files.filter((name) => name.endsWith(".yml"))) {
      const text = readFileSync(file, "utf8");
      for (const [, ref] of text.matchAll(/^\s*(?:-\s+)?uses:\s*(\S+)/gm)) {
        assert.match(ref, /@[0-9a-f]{40}$/, `${rel(file)} has an unpinned action`);
      }
    }
  });

  it("holds none of the private literals", (t) => {
    const literals = privateLiterals();
    if (literals.length === 0) {
      t.skip("set PRIVATE_LITERALS or create .private-literals to enable this check");
      return;
    }
    const findings = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const count = literals.reduce((sum, value) => sum + countOccurrences(text, value), 0);
      if (count > 0) findings.push(`${rel(file)}: ${count} private literal(s)`);
    }
    assert.deepEqual(findings, []);
  });

  it("the checks catch a sample leak without printing it", () => {
    const key = `ssh-ed25519 ${"AAAA".padEnd(68, "b")}`;
    assert.ok(shapePatterns.some(([, regex]) => regex.test(key)));
    assert.ok(shapePatterns.some(([, regex]) => regex.test("sftp -P 2222 user@host.example")));
    assert.equal(countOccurrences("a secret-value b secret-value", "secret-value"), 2);
  });
});
