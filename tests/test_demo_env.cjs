const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

test("demo launcher safely imports only voice settings from .env", (t) => {
  const root = path.join(__dirname, "..");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "booklet-demo-env-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const envFile = path.join(dir, ".env");
  const marker = path.join(dir, "must-not-exist");
  const injected = `$(touch ${marker})`;
  fs.writeFileSync(envFile, [
    "# dotenv-style values and inline comments are parsed, not sourced",
    `ELEVENLABS_API_KEY='${injected}' # fixture credential note`,
    "export BOOKLET_KIOSK_VOICE_ID=fixture-kiosk-voice # default kiosk voice",
    "BOOKLET_VOICE_ID=from-file#literal",
    "UNRELATED_SECRET=must-not-be-imported",
    "",
  ].join("\n"));

  const script = [
    'source "$1"',
    'load_demo_voice_env "$2"',
    '[[ "$ELEVENLABS_API_KEY" == "$3" ]] || exit 11',
    '[[ "$BOOKLET_KIOSK_VOICE_ID" == fixture-kiosk-voice ]] || exit 12',
    '[[ "$BOOKLET_VOICE_ID" == shell-voice ]] || exit 13',
    '[[ -z "${UNRELATED_SECRET:-}" ]] || exit 14',
    '[[ ! -e "$4" ]] || exit 15',
    '[[ $(bash -c \'printf %s "$ELEVENLABS_API_KEY"\') == "$3" ]] || exit 16',
  ].join("\n");
  const childEnv = { ...process.env, BOOKLET_VOICE_ID: "shell-voice", UNRELATED_SECRET: "" };
  delete childEnv.ELEVENLABS_API_KEY;
  delete childEnv.BOOKLET_KIOSK_VOICE_ID;
  const result = spawnSync("bash", ["-c", script, "test", path.join(root, "tools/demo_env.sh"), envFile, injected, marker], {
    encoding: "utf8",
    env: childEnv,
  });
  assert.equal(result.status, 0, result.stderr || `helper exited ${result.status}`);

  const hashEnv = { ...process.env };
  delete hashEnv.BOOKLET_VOICE_ID;
  const hashResult = spawnSync("bash", ["-c", [
    'source "$1"',
    'load_demo_voice_env "$2"',
    '[[ "$BOOKLET_VOICE_ID" == from-file#literal ]] || exit 18',
  ].join("\n"), "test", path.join(root, "tools/demo_env.sh"), envFile], {
    encoding: "utf8",
    env: hashEnv,
  });
  assert.equal(hashResult.status, 0, hashResult.stderr || `hash fixture exited ${hashResult.status}`);

  const launcher = fs.readFileSync(path.join(root, "run-demo.sh"), "utf8");
  assert.match(launcher, /\. tools\/demo_env\.sh\s+load_demo_voice_env "\.env"/);
  assert.ok(launcher.indexOf('load_demo_voice_env ".env"') < launcher.indexOf('"$PY" -m uvicorn'));
});
