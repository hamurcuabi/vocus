/** Lists texts used with t('…') that have no English translation, and translations no longer used. */
import fs from 'node:fs';
import ts from 'typescript';

const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f}`);
const literals = new Set();
const keys = new Map();

for (const file of files) {
  if (file.endsWith('i18n-en.ts')) continue;
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node) => {
    if (ts.isStringLiteralLike(node)) literals.add(node.text.trim());
    if (ts.isCallExpression(node) && node.expression.getText() === 't' && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      keys.set(node.arguments[0].text.trim(), `${file}:${line + 1}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

const dictionary = fs.readFileSync('src/lib/i18n-en.ts', 'utf8');
const EN = JSON.parse(dictionary.slice(dictionary.indexOf('= {') + 2).replace(/;\s*$/, ''));
// Only texts with Turkish letters are certain to need a translation; "Emoji" or "iOS App" do not.
const missing = [...keys].filter(([key]) => !(key in EN) && /[çğıöşüÇĞİÖŞÜ]/.test(key));
const unused = Object.keys(EN).filter((key) => !literals.has(key));
const placeholders = (text) => [...new Set(text.match(/\{\d+\}/g))].sort().join();
const mismatched = Object.entries(EN).filter(([key, value]) => placeholders(key) !== placeholders(value));

for (const [key, where] of missing) console.log(`No translation  ${where}  ${key.slice(0, 80)}`);
for (const key of unused) console.log(`Not used  ${key.slice(0, 80)}`);
for (const [key] of mismatched) console.log(`Different placeholders  ${key.slice(0, 80)}`);
console.log(`${keys.size} texts, ${missing.length} without translation, ${unused.length} unused, ${mismatched.length} with different placeholders.`);
process.exit(missing.length || mismatched.length ? 1 : 0);
