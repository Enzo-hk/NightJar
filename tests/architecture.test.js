// Lightweight fitness functions for the project's static import boundaries.
// Intentionally limited to literal JS imports/requires; not a full parser.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : file.endsWith('.js') ? [file] : [];
  });
}

test('domain stays pure and SQLite is isolated behind history ownership', () => {
  const files = [path.join(root, 'App.js'), ...sourceFiles(path.join(root, 'src'))];
  for (const file of files) {
    const name = path.relative(root, file).split(path.sep).join('/');
    const source = fs.readFileSync(file, 'utf8');
    const imports = source.matchAll(/(?:\bfrom\s*|\bimport\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g);
    for (const [, specifier] of imports) {
      const target = specifier.startsWith('.')
        ? path.relative(root, path.resolve(path.dirname(file), specifier)).split(path.sep).join('/')
        : specifier;
      if (name.startsWith('src/domain/')) {
        assert.ok(specifier.startsWith('.') && target.startsWith('src/domain/'), name + ' imports ' + target);
      }
      if (target.startsWith('src/storage/') || specifier === 'expo-sqlite') {
        assert.ok(name === 'src/hooks/useSleepHistory.js' || name.startsWith('src/storage/'), name + ' accesses ' + target);
      }
      if (name.startsWith('src/storage/') && specifier.startsWith('.')) {
        assert.ok(target === 'src/domain/sessionRules' || target === 'src/domain/sessionRules.js',
          name + ' depends on non-contract module ' + target);
      }
    }
  }
});

test('existing domain exports retain the same shared validation functions', () => {
  const rules = require('../src/domain/sessionRules');
  const sleep = require('../src/domain/sleep');
  const editor = require('../src/domain/sessionEdit');
  assert.equal(sleep.timerState, rules.timerState);
  assert.equal(sleep.isTimestamp, rules.isTimestamp);
  assert.equal(sleep.overlaps, rules.overlaps);
  assert.equal(editor.sessionEditError, rules.sessionEditError);
});
