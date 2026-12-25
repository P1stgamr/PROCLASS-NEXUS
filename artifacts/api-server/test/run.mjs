// Bundles the exam routes against an in-memory database, so tests never touch Firebase.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = mkdtempSync(path.join(tmpdir(), "exam-test-"));
const require = createRequire(import.meta.url);
const fake = (file) => () => ({ path: path.join(here, file) });

const testFiles = ["exams.test.ts", "programming.test.ts", "account.test.ts"];
for (const file of testFiles) {
  await build({
    entryPoints: [path.join(here, file)],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: path.join(out, file.replace(".ts", ".cjs")),
    nodePaths: [path.join(here, "../node_modules")],
    logLevel: "warning",
    plugins: [{
      name: "fake-firebase",
      setup(b) {
        b.onResolve({ filter: /(lib\/firebaseAdmin|^\.\/fakeAdmin)$/ }, fake("fakeAdmin.ts"));
        b.onResolve({ filter: /lib\/firebaseAuth$/ }, fake("fakeAuth.ts"));
      },
    }],
  });
}
const run = spawnSync(
  process.execPath,
  ["--test", ...testFiles.map((file) => path.join(out, file.replace(".ts", ".cjs")))],
  { stdio: "inherit" },
);
rmSync(out, { recursive: true, force: true });
process.exit(run.status ?? 1);
