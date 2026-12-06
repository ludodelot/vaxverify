const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repo = process.cwd();
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'booklet-java-readiness-'));
const bin = path.join(fixture, 'bin');
const javaHome = path.join(fixture, 'jdk');
const python = path.join(fixture, '.venv', 'bin', 'python');
const pythonLog = path.join(fixture, 'python.log');
const javaLog = path.join(fixture, 'java-invoked.log');
const javaOutputLog = path.join(fixture, 'booklet-java.log');
const curlLog = path.join(fixture, 'curl.log');

function writeExecutable(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
  fs.chmodSync(file, 0o755);
}

fs.mkdirSync(bin, { recursive: true });
const launcher = fs.readFileSync(path.join(repo, 'run-demo.sh'), 'utf8');
fs.writeFileSync(path.join(fixture, 'run-demo.sh'), launcher.replace('>/tmp/booklet-java.log', `>${javaOutputLog}`));
fs.writeFileSync(path.join(fixture, 'requirements.txt'), '');
fs.mkdirSync(path.join(fixture, 'model', 'chroma_db'), { recursive: true });
fs.mkdirSync(path.join(fixture, 'backend', 'target'), { recursive: true });
fs.writeFileSync(path.join(fixture, 'backend', 'target', 'app-test.jar'), 'fixture');

writeExecutable(python, '#!/bin/sh\nprintf "%s\\n" "$*" >> "$PYTHON_LOG"\ncase "$*" in *"rag.py check"*) exit 1 ;; esac\nexit 0\n');
writeExecutable(path.join(bin, 'uv'), '#!/bin/sh\nexit 0\n');
writeExecutable(path.join(bin, 'ollama'), '#!/bin/sh\nif [ "$1" = list ]; then printf "NAME\\ngemma4:12b\\ngemma4:26b-a4b\\nbge-m3\\n"; fi\n');
writeExecutable(path.join(bin, 'lsof'), '#!/bin/sh\nexit 1\n');
writeExecutable(path.join(bin, 'perl'), '#!/bin/sh\nexit 0\n');
writeExecutable(path.join(bin, 'open'), '#!/bin/sh\nexit 0\n');
writeExecutable(path.join(javaHome, 'bin', 'java'), `#!/bin/sh\nprintf 'started\\n' >> '${javaLog}'\nexit 0\n`);
writeExecutable(path.join(bin, 'curl'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${curlLog}'\ncase "$*" in\n  *127.0.0.1:11435/api/tags*|*127.0.0.1:11435/api/generate*|*127.0.0.1:11435/api/embed*) exit 0 ;;\n  *127.0.0.1:8080/*) exit 7 ;;\n  *) exit 7 ;;\nesac\n`);

const result = spawnSync('bash', [path.join(fixture, 'run-demo.sh')], {
  cwd: fixture,
  encoding: 'utf8',
  timeout: 10_000,
  env: {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    JAVA_HOME: javaHome,
    BOOKLET_PY: python,
    HOME: fixture,
    WARM_CACHE: '0',
    OLLAMA_HOST: '127.0.0.1:11435',
    PYTHON_LOG: pythonLog,
  },
});

assert.equal(result.error, undefined, `launcher should finish promptly: ${result.error}`);
assert.equal(result.status, 1, `launcher should fail when Java is unavailable:\n${result.stdout}\n${result.stderr}`);
assert.match(result.stdout, /Java reader did not become available within 30 seconds/);
assert.match(result.stdout, /Check \/tmp\/booklet-java\.log/);
assert.doesNotMatch(result.stdout, /Starting web app|Ready:/, 'web startup must not continue after Java startup fails');
assert.equal(fs.readFileSync(javaLog, 'utf8'), 'started\n', 'the fixture Java executable should be invoked');
const curlCommands = fs.readFileSync(curlLog, 'utf8');
assert.match(curlCommands, /127\.0\.0\.1:11435\/api\/tags/, 'startup must probe the configured Ollama port');
assert.doesNotMatch(curlCommands, /127\.0\.0\.1:11434\//, 'startup must not probe the default port when overridden');
const pythonCommands = fs.readFileSync(pythonLog, 'utf8');
assert.match(pythonCommands, /rag\.py check/, 'the launcher should validate the source index before starting services');
assert.doesNotMatch(pythonCommands, /-m uvicorn/, 'the Python web app must not be launched when Java is unavailable');
assert.equal(curlCommands.includes('127.0.0.1:8791'), false, 'the launcher must not probe the web app port');
fs.rmSync(fixture, { recursive: true, force: true });
