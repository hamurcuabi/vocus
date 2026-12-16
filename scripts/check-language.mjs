// Lists user-facing texts that look English. The interface is Turkish only; run with `npm run check:dil`.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Not \b: it treats Turkish letters as word ends ("Beğendiği" would contain "be").
const ENGLISH =
  /(?<!\p{L})(the|and|or|of|to|for|with|from|your|you|is|are|be|this|that|when|where|get|set|new|all|not|no|found|failed|error|invalid|required|missing|please|click|save|saved|delete|remove|add|edit|open|close|closed|search|loading|success|successfully|settings?|project|review|reviews|user|users|issues?|bugs?|crash|critical|high|medium|low|active|enabled|disabled|free|available|check|interval|polling|batch|scan|run|now|fetch|stream|engine|model|key|keys|token|access|only|rate|score|rating|ratings|average|trend|health|version|versions|performance|insights?|feedback|feature|features|request|requests|summary|overview|report|reports|executive|actionable|churn|synthetic|interview|calibrated?|real|time|danger|zone|copy|copied|export|import|dashboard|status|unknown|none|pending|processing|analysis|analyze|analyzed|least|privilege|architecture|guarantee|enterprise|public|scraper|web|hybrid|prompt|directives|pattern|persona|personas|brand|voice|memory|learning)(?!\p{L})/iu;
// Product names, codes and accepted terms
const ALLOWED =
  /\b(App Store( Connect)?|Google Play( Console| Developer( API)?)?|Google Cloud|Personal Access Token|Service Account|Issuer ID|Key ID|Private Key|Slack|Discord|Teams|Microsoft|Gemini|VoCus|Steam|Spotify|Netflix|YouTube|Premium|Epic Games|Play Console|Android|iOS|Beta|API|PDF|AI|PRD|Jira|Notion|webhook|Webhook|e-posta|Bug|Task|Issue|PRIVATE KEY|JSON|com|https?)\b/g;
const UI_ATTRIBUTES = new Set(['placeholder', 'title', 'aria-label', 'label', 'alt', 'description', 'caption']);
const UI_KEYS = /^(label|title|text|desc|description|name|message|error|subtitle|hint|badge|tag|emptyText|items|question|recap)$/;
const UI_CALLS = /^(show(Error|Success|Info|Warning)|confirm|alert|setError|setStatusMsg|set\w*Status\w*|Error)$/;

function walkFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walkFiles(p) : /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

/** Text of a string or template; inserted values become "…". */
function literalText(n) {
  if (ts.isStringLiteralLike(n)) return n.text;
  if (ts.isTemplateExpression(n)) return n.head.text + n.templateSpans.map((s) => `…${s.literal.text}`).join('');
  return null;
}

/** `label` in src/lib names an AI call in the server log. */
const isServerLabel = (p) => p.name.getText() === 'label' && p.getSourceFile().fileName.endsWith('.ts');

function isShown(n) {
  for (let c = n, p = n.parent; p; c = p, p = p.parent) {
    if (ts.isJsxAttribute(p)) return UI_ATTRIBUTES.has(p.name.getText());
    if (ts.isJsxExpression(p)) {
      if (ts.isJsxElement(p.parent) || ts.isJsxFragment(p.parent)) return !ts.isBinaryExpression(n.parent) || ['||', '??', '&&'].includes(n.parent.operatorToken.getText());
      continue;
    }
    if (ts.isPropertyAssignment(p)) return c === p.initializer && !isServerLabel(p) && UI_KEYS.test(p.name.getText().replace(/['"]/g, ''));
    if (ts.isCallExpression(p) || ts.isNewExpression(p)) return UI_CALLS.test((p.expression.name ?? p.expression).getText());
    if (ts.isBinaryExpression(p) && !['||', '??', '+', '&&'].includes(p.operatorToken.getText())) return false;
    if (ts.isStatement(p) && !ts.isReturnStatement(p)) return false;
  }
  return false;
}

const found = [];
for (const file of walkFiles('src')) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (n) => {
    const text = ts.isJsxText(n) ? n.text : isStringNode(n) && isShown(n) ? literalText(n) : null;
    const clean = text?.replace(/\s+/g, ' ').trim();
    // Long multi-line templates are AI prompts, not interface text
    if (clean && clean.length < 400 && ENGLISH.test(clean.replace(ALLOWED, ' ')) && !/^[a-z0-9_./:-]+$/.test(clean) && !/^[A-Z0-9_]+$/.test(clean)) {
      found.push(`${file}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}  ${clean}`);
    }
    ts.forEachChild(n, visit);
  };
  const isStringNode = (n) => ts.isStringLiteralLike(n) || ts.isTemplateExpression(n);
  visit(source);
}
console.log(found.length ? `${found.join('\n')}\n\n${found.length} metin İngilizce görünüyor.` : 'İngilizce arayüz metni bulunmadı.');
process.exitCode = found.length ? 1 : 0;
