import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

// Runs the image verification and staging scripts against hand-made tar files, so no
// Docker is needed. Skipped where bash, tar or node are not available to the scripts.
const commit = "0123456789abcdef0123456789abcdef01234567";
const otherCommit = "fedcba9876543210fedcba9876543210fedcba98";

function findBash() {
  const candidates =
    process.platform === "win32" ? ["C:\\Program Files\\Git\\bin\\bash.exe", "bash"] : ["bash"];
  for (const candidate of candidates) {
    const check = spawnSync(candidate, ["-c", "command -v tar && command -v node"], {
      encoding: "utf8",
    });
    if (check.status === 0) return candidate;
  }
  return null;
}

const bash = findBash();
const canRun = bash !== null;

function sh(cwd, script, args) {
  return spawnSync(bash, [script, ...args], { cwd, encoding: "utf8" });
}

// Minimal ustar writer: enough to describe the entry types the checks care about
function tar(entries) {
  const blocks = [];
  const typeFlags = { file: "0", dir: "5", symlink: "2", hardlink: "1" };
  for (const entry of entries) {
    const type = entry.type ?? "file";
    const data = Buffer.from(entry.data ?? "");
    const header = Buffer.alloc(512);
    header.write(entry.name, 0, 100);
    header.write(type === "dir" ? "0000755\0" : "0000644\0", 100);
    header.write("0000000\0", 108);
    header.write("0000000\0", 116);
    header.write(`${data.length.toString(8).padStart(11, "0")}\0`, 124);
    header.write("00000000000\0", 136);
    header.write("        ", 148);
    header.write(typeFlags[type], 156);
    header.write(entry.link ?? "", 157, 100);
    header.write("ustar\0", 257);
    header.write("00", 263);
    let sum = 0;
    for (const byte of header) sum += byte;
    header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
    blocks.push(header);
    if (data.length > 0) {
      blocks.push(data, Buffer.alloc((512 - (data.length % 512)) % 512));
    }
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}

const versionJson = (value) => ({
  name: "site/version.json",
  data: `{"commit":"${value}"}\n`,
});

const goodEntries = [
  { name: "site/", type: "dir" },
  { name: "site/index.html", data: "<html></html>" },
  { name: "site/.well-known/", type: "dir" },
  { name: "site/.well-known/security.txt", data: "Contact: none" },
  { name: "site/.gitignore", data: "x" },
  versionJson(commit),
];

describe("verify-site-image.sh", { skip: !canRun }, () => {
  let dir;
  const script = join(process.cwd(), "scripts", "verify-site-image.sh").replaceAll("\\", "/");

  before(() => {
    dir = mkdtempSync(join(tmpdir(), "verify-site-image-"));
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  });

  // The archives are given by a relative name: with a drive letter (C:), GNU tar on
  // Windows would take the part before the colon for a remote host
  function verify(entries, expected = commit, extraArgs = []) {
    writeFileSync(join(dir, "layer.tar"), tar(entries));
    return sh(dir, script, ["layer.tar", expected, ...extraArgs]);
  }

  it("accepts a clean site, including hidden files that are not secrets", () => {
    const result = verify(goodEntries);
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
    assert.match(result.stdout, /site\/\.well-known\/security\.txt/);
  });

  // A `docker save` archive holds a manifest.json that lists the layer files
  function verifyImage(layerEntries) {
    const manifest = JSON.stringify([{ Config: "config.json", Layers: ["blobs/layer.tar"] }]);
    writeFileSync(
      join(dir, "image.tar"),
      tar([
        { name: "manifest.json", data: manifest },
        { name: "blobs/layer.tar", data: tar(layerEntries) },
      ]),
    );
    return sh(dir, script, ["image.tar", commit]);
  }

  it("accepts a docker save archive", () => {
    const result = verifyImage(goodEntries);
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
  });

  it("checks the layers of a docker save archive", () => {
    const result = verifyImage([...goodEntries, { name: "site/.env", data: "SECRET=1" }]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /environment file/);
  });

  it("rejects a symlink", () => {
    const result = verify([
      ...goodEntries,
      { name: "site/link", type: "symlink", link: "/etc/passwd" },
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /neither a file nor a directory/);
  });

  it("rejects a hard link", () => {
    const result = verify([
      ...goodEntries,
      { name: "site/copy", type: "hardlink", link: "site/index.html" },
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /neither a file nor a directory/);
  });

  for (const name of ["site/.env", "site/.env.production", "site/nested/.envrc"]) {
    it(`rejects the environment file ${name}`, () => {
      const result = verify([...goodEntries, { name, data: "SECRET=1" }]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /environment file/);
    });
  }

  for (const name of ["site/.git/config", "site/.git/", "site/sub/.git/HEAD", "site/.gitmodules"]) {
    it(`rejects git metadata ${name}`, () => {
      const result = verify([...goodEntries, { name, data: "x" }]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /git metadata/);
    });
  }

  for (const name of [
    "etc/passwd",
    "sitemap/index.html",
    "site/../etc/passwd",
    "/site/index.html",
  ]) {
    it(`rejects the path ${name} outside /site/`, () => {
      const result = verify([...goodEntries, { name, data: "x" }]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /outside \/site\/|unsafe path/);
    });
  }

  it("rejects a missing version.json", () => {
    const result = verify(goodEntries.filter((entry) => entry.name !== "site/version.json"));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /version\.json is missing/);
  });

  it("rejects a version.json that is not valid JSON", () => {
    const result = verify([
      ...goodEntries.filter((entry) => entry.name !== "site/version.json"),
      { name: "site/version.json", data: "{commit" },
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /not valid JSON/);
  });

  it("rejects a version.json without a full commit", () => {
    const result = verify([
      ...goodEntries.filter((entry) => entry.name !== "site/version.json"),
      versionJson("abc123"),
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no 40-character commit/);
  });

  it("rejects a version.json for another commit", () => {
    const result = verify(goodEntries, otherCommit);
    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(`expected ${otherCommit}`));
  });

  it("rejects an expected commit that is not a full sha", () => {
    const result = verify(goodEntries, "abc123");
    assert.equal(result.status, 2);
  });

  it("rejects a missing index.html", () => {
    const result = verify(goodEntries.filter((entry) => entry.name !== "site/index.html"));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /index\.html is missing/);
  });

  it("accepts an image when analytics-id is present in index.html", () => {
    const entries = [
      ...goodEntries.filter((entry) => entry.name !== "site/index.html"),
      { name: "site/index.html", data: '<html><script>gtag({id:"G-TEST1234"})</script></html>' },
    ];
    const result = verify(entries, commit, ["G-TEST1234"]);
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Google Analytics ID present/);
  });

  it("rejects an image when analytics-id is missing from index.html", () => {
    const result = verify(goodEntries, commit, ["G-TEST1234"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /does not carry the Google Analytics ID/);
  });

  it("accepts an image without analytics-id when the 3rd argument is empty", () => {
    const result = verify(goodEntries, commit, [""]);
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
  });

  const umamiId = "00000000-0000-4000-8000-000000000000";

  it("accepts an image when umami-website-id is present in index.html", () => {
    const entries = [
      ...goodEntries.filter((entry) => entry.name !== "site/index.html"),
      {
        name: "site/index.html",
        data: `<html><script data-website-id="${umamiId}"></script></html>`,
      },
    ];
    const result = verify(entries, commit, ["", umamiId]);
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Umami website ID present/);
  });

  it("rejects an image when umami-website-id is missing from index.html", () => {
    const result = verify(goodEntries, commit, ["", umamiId]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /does not carry the Umami website ID/);
  });

  it("accepts an image without umami-website-id when the 4th argument is empty", () => {
    const result = verify(goodEntries, commit, ["", ""]);
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
  });
});

describe("stage-site-image.sh", { skip: !canRun }, () => {
  let dir;
  const script = join(process.cwd(), "scripts", "stage-site-image.sh").replaceAll("\\", "/");

  before(() => {
    dir = mkdtempSync(join(tmpdir(), "stage-site-image-"));
    mkdirSync(join(dir, "public", ".well-known"), { recursive: true });
    writeFileSync(join(dir, "public", "index.html"), "<html></html>");
    writeFileSync(join(dir, "public", ".well-known", "security.txt"), "Contact: none");
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  });

  it("copies the site with hidden files and writes version.json", () => {
    const result = sh(dir, script, ["public", commit, "context"]);
    assert.equal(result.status, 0);
    assert.equal(
      readFileSync(join(dir, "context", "site", ".well-known", "security.txt"), "utf8"),
      "Contact: none",
    );
    assert.deepEqual(
      JSON.parse(readFileSync(join(dir, "context", "site", "version.json"), "utf8")),
      { commit },
    );
  });

  it("rejects a commit that is not a full sha", () => {
    assert.equal(sh(dir, script, ["public", "main", "context"]).status, 2);
  });

  it("rejects a missing site directory", () => {
    assert.equal(sh(dir, script, ["missing", commit, "context"]).status, 1);
  });
});
