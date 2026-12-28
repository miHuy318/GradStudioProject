import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = fileURLToPath(new URL('..', import.meta.url));

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? sourceFiles(p) : p.endsWith('.js') ? [p] : [];
  });
}

test('S2 the server stops with a message naming JWT_SECRET when it is missing', async () => {
  const env = {
    PATH: process.env.PATH,
    DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://x:y@localhost:1/z',
    PORT: '3999',
  };
  const child = spawn(process.execPath, ['src/server.js'], { cwd: serverDir, env });
  let output = '';
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  const code = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill();
      resolve('still running');
    }, 8000);
    child.on('exit', (c) => {
      clearTimeout(timer);
      resolve(c);
    });
  });
  assert.notEqual(code, 'still running', 'the server must not keep running without JWT_SECRET');
  assert.notEqual(code, 0);
  assert.match(output, /JWT_SECRET/);
  assert.doesNotMatch(output, /listening/i);
});

test('S2 no secret value and no fallback for a secret in the code', () => {
  const files = sourceFiles(path.join(serverDir, 'src'));
  assert.ok(files.length > 0);
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(text, /JWT_SECRET\s*(\|\||\?\?)/, `${f} has a fallback for JWT_SECRET`);
    assert.doesNotMatch(
      text,
      /(secret|password|apikey|api_key|hashsecret)\s*[:=]\s*['"`][^'"`\s]{4,}['"`]/i,
      `${f} has a secret-looking literal`,
    );
    assert.doesNotMatch(
      text,
      /postgres(ql)?:\/\/[^'"`\s]*:[^'"`\s@]+@/i,
      `${f} has a connection string with a password`,
    );
  }
});

test('S2 .env.example lists every variable the server reads', () => {
  const example = fs.readFileSync(path.join(serverDir, '.env.example'), 'utf8');
  const used = new Set();
  for (const f of sourceFiles(path.join(serverDir, 'src'))) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) used.add(m[1]);
  }
  assert.ok(used.has('JWT_SECRET'), 'the server reads JWT_SECRET');
  for (const name of used) assert.match(example, new RegExp(`^${name}=`, 'm'), `${name} is in .env.example`);
});
