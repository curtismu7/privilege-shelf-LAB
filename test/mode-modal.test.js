// The Real-or-mock modal (shared mode-modal, owner decision 2026-11-28) replaces the old simulation banner. This lab is Mock only (no live mode, POST
// /api/mode refuses it), so App.jsx passes the fixed mode "mock". There is no DOM test runner here (node:test only, no jsdom): the vendored
// ModeModal.jsx is compiled with Vite's own transform and rendered to HTML with react-dom/server; App.jsx is checked as source (the wiring).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transformWithOxc } from 'vite';
import { MODE_LINES } from '../web/src/modeLines.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const requireFromRoot = createRequire(path.join(ROOT, 'package.json'));
const { renderToStaticMarkup } = requireFromRoot('react-dom/server');
const MODAL_DIR = 'web/src/mode-modal';

test('vendored mode-modal matches mode-modal.sha256 byte for byte, and the pin lists exactly the two shared files', () => {
  const pins = read(`${MODAL_DIR}/mode-modal.sha256`).split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/));
  assert.deepEqual(pins.map(([, f]) => f).sort(), ['ModeModal.jsx', 'mode-modal.css']);
  for (const [hash, file] of pins) assert.equal(createHash('sha256').update(fs.readFileSync(path.join(ROOT, MODAL_DIR, file))).digest('hex'), hash, `${file} was edited: change shared/mode-modal first, then re-vendor`);
  assert.deepEqual(fs.readdirSync(path.join(ROOT, MODAL_DIR)).sort(), ['ModeModal.jsx', 'mode-modal.css', 'mode-modal.sha256']);
});

// Compile the vendored component once (its stylesheet import is dropped; its `react` import points at the real react, resolved from this repo).
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'psh-mode-modal-'));
fs.writeFileSync(path.join(work, 'react-shim.mjs'), [
  "import { createRequire } from 'node:module';",
  `const React = createRequire(${JSON.stringify(path.join(ROOT, 'package.json'))})('react');`,
  'export default React;',
  'export const { useEffect, useRef, useState } = React;',
].join('\n'));
const compiled = await transformWithOxc(read(`${MODAL_DIR}/ModeModal.jsx`), 'ModeModal.jsx', { lang: 'jsx', jsx: { runtime: 'classic' } });
fs.writeFileSync(path.join(work, 'ModeModal.mjs'), compiled.code.replace(/import\s+["']\.\/mode-modal\.css["'];?/, '').replace(/from\s+["']react["']/, 'from "./react-shim.mjs"'));
const { default: ModeModal } = await import(pathToFileURL(path.join(work, 'ModeModal.mjs')).href);
const React = requireFromRoot('react');
test.after(() => fs.rmSync(work, { recursive: true, force: true }));

const render = (props) => renderToStaticMarkup(React.createElement(ModeModal, props));
const decode = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('a fresh session shows the MOCK modal with this lab\'s own line (sessionStorage is empty or blocked, so it shows)', () => {
  const html = render({ mode: 'mock', lines: MODE_LINES, storageKey: 'psh-mode' });
  assert.match(html, /data-testid="mode-modal"/);
  assert.match(html, /data-mode="mock"/);
  assert.match(html, /data-testid="mode-modal-ok"/);
  const text = decode(html);
  assert.match(text, /MOCK/);
  assert.ok(text.includes(decode(MODE_LINES.mock)), 'the line is this lab\'s own');
});

test('the line keeps what the old banner said: index only, no tenant, nothing leaves the machine, no link opened, "Not verified" is UNVERIFIED', () => {
  assert.match(MODE_LINES.mock, /Index only/);
  assert.match(MODE_LINES.mock, /No tenant is connected/);
  assert.match(MODE_LINES.mock, /nothing leaves this machine/);
  assert.match(MODE_LINES.mock, /no link is opened for you/);
  assert.match(MODE_LINES.mock, /"Not verified" is UNVERIFIED/);
});

test('App.jsx renders the modal once with the fixed mode "mock" and its own storage key; the simulation banner is gone', () => {
  const app = read('web/src/App.jsx');
  assert.match(app, /import ModeModal from '\.\/mode-modal\/ModeModal\.jsx';/);
  assert.equal((app.match(/<ModeModal /g) || []).length, 1);
  assert.match(app, /<ModeModal mode="mock" lines=\{MODE_LINES\} storageKey="psh-mode" \/>/);
  assert.equal(fs.existsSync(path.join(ROOT, 'web/src/components/Banner.jsx')), false, 'Banner.jsx is deleted');
  const jsx = fs.readdirSync(path.join(ROOT, 'web/src'), { recursive: true }).filter((f) => /\.jsx$/.test(f));
  for (const f of jsx) {
    const text = read(path.join('web/src', f));
    assert.doesNotMatch(text, /<Banner\b|import Banner\b|className="banner"/, `${f} still draws a simulation banner`);
  }
  assert.doesNotMatch(read('web/src/components/Presenter.jsx'), /Banner|banner/, 'presenter mode no longer carries the banner');
});
