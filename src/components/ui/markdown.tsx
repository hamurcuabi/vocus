import React from 'react';

/** The small part of Markdown that AI answers use: headings, lists, tables, bold and code. Never renders HTML. */
function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^\s*][^*]*\*)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i} className="font-semibold text-slate-50">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i} className="text-[0.95em] px-1 rounded bg-slate-800">{part.slice(1, -1)}</code>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

const ITEM = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/;
const ROW = /^\s*\|.*\|\s*$/;
const DIVIDER = /^\s*\|[\s:|-]+\|\s*$/;
const cells = (line: string) => line.trim().slice(1, -1).split('|').map((c) => c.trim());

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: React.ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    if (!line.trim() || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) continue;
    if (heading) {
      blocks.push(<h4 key={i} className="pt-2 text-sm font-semibold text-slate-50">{inline(heading[1].replace(/\*\*/g, ''))}</h4>);
    } else if (ROW.test(line)) {
      const rows: string[][] = [];
      const start = i;
      for (; i < lines.length && ROW.test(lines[i]); i++) if (!DIVIDER.test(lines[i])) rows.push(cells(lines[i]));
      i--;
      const [head, ...body] = rows;
      if (!head) continue;
      blocks.push(
        <div key={start} className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr>{head.map((c, k) => <th key={k} className="py-1.5 pr-4 font-semibold text-slate-300 border-b border-slate-700">{inline(c)}</th>)}</tr></thead>
            <tbody>{body.map((row, r) => <tr key={r}>{row.map((c, k) => <td key={k} className="py-1.5 pr-4 align-top border-b border-slate-800">{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    } else if (ITEM.test(line)) {
      const start = i;
      const items: React.ReactNode[] = [];
      for (let m = line.match(ITEM); m; m = lines[++i]?.match(ITEM) ?? null) {
        items.push(
          <li key={i} className="flex gap-2" style={{ marginLeft: Math.min(m[1].length, 8) * 6 }}>
            <span className="text-slate-500 shrink-0">{m[2] ? `${m[2]}.` : '•'}</span>
            <span>{inline(m[3])}</span>
          </li>
        );
      }
      i--;
      blocks.push(<ul key={start} className="space-y-1">{items}</ul>);
    } else {
      blocks.push(<p key={i}>{inline(line)}</p>);
    }
  }
  return <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed break-words">{blocks}</div>;
}
