import { readFileSync } from 'node:fs';
import { parseSync } from 'vite';

/**
 * The app in Traditional Chinese, put in as it is built: what a listener reads
 * is looked up in zh/strings.json and swapped where it stands, so the source
 * stays as BitChord writes it and its updates merge cleanly. Only exact matches
 * are touched, and never what the code itself compares or looks things up by.
 */
const SHOWN = /^(children|label|title|detail|placeholder|aria-label|alt|description|message|heading|name|text|note|hint|body|subtitle|caption|empty|done|error|confirm|cancel|action|emptyText|reason|value|summary|status|tooltip|header|short|badge|confirmLabel|cancelLabel|okLabel|blurb|prompt)$/i;
const NEVER = new Set(['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression', 'TSLiteralType', 'SwitchCase', 'TSEnumMember', 'TSModuleDeclaration']);
const squeeze = (s) => s.replace(/\s*\n\s*/g, ' ').replace(/ {2,}/g, ' ');

export function walk(code, id, visit) {
  const { program, errors } = parseSync(id, code, { sourceType: 'module', lang: id.endsWith('.ts') ? 'ts' : 'tsx' });
  if (errors.some((e) => e.severity === 'Error')) throw new Error(`${id}: ${errors[0].message}`);
  const go = (node, parents) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((n) => go(n, parents));
    if (typeof node.type !== 'string') return;
    if (NEVER.has(node.type) && !(node.type === 'SwitchCase' || node.declaration)) return;
    const parent = parents[parents.length - 1];
    if (node.type === 'JSXText') {
      const text = squeeze(node.value);
      if (text.trim()) visit({ kind: 'jsx', key: text.trim(), node, raw: node.value });
    } else if (node.type === 'Literal' && typeof node.value === 'string') {
      const plain =
        !(parent?.type === 'BinaryExpression') &&
        !(parent?.type === 'Property' && parent.key === node) &&
        !(parent?.type === 'MemberExpression') &&
        !(parent?.type === 'SwitchCase' && parent.test === node) &&
        !(parent?.type === 'TSLiteralType') &&
        !(parent?.type === 'JSXAttribute' && !SHOWN.test(parent.name.name ?? parent.name.name?.name ?? ''));
      if (plain) visit({ kind: parent?.type === 'JSXAttribute' ? 'attr' : 'string', key: node.value, node, parents });
    } else if (node.type === 'TemplateLiteral' && parent?.type !== 'TaggedTemplateExpression') {
      const key = node.quasis.map((q, i) => q.value.cooked + (i < node.expressions.length ? `{${i}}` : '')).join('');
      visit({ kind: 'template', key, node, parents });
    }
    for (const name of Object.keys(node)) {
      if (name === 'typeAnnotation' || name === 'typeArguments' || name === 'typeParameters' || name === 'returnType') continue;
      const child = node[name];
      if (child && typeof child === 'object') go(child, [...parents, node]);
    }
  };
  go(program, []);
}

export function translate(code, id, dictionary, used) {
  const edits = [];
  walk(code, id, ({ kind, key, node, raw }) => {
    // One word can want two translations: "Page.tsx|word" is for that file alone.
    const own = `${id.split('/').pop()}|${key}`;
    const text = Object.hasOwn(dictionary, own) ? dictionary[own] : Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
    if (text === undefined) return;
    used?.add(key);
    if (kind === 'jsx') {
      const flat = squeeze(raw);
      // A space that stood beside an expression still does, unless Chinese stands on this side of it.
      const keep = (edge, at) => (/^\s|\s$/.test(edge) && !/\n/.test(at === 0 ? raw.match(/^\s*/)[0] : raw.match(/\s*$/)[0]) ? ' ' : '');
      edits.push([node.start, node.end, `{${JSON.stringify(keep(flat.slice(0, 1), 0) + text + keep(flat.slice(-1), 1))}}`]);
    } else if (kind === 'attr') edits.push([node.start, node.end, `{${JSON.stringify(text)}}`]);
    else if (kind === 'string') edits.push([node.start, node.end, JSON.stringify(text)]);
    else {
      let out = '`';
      let at = 0;
      const escape = (s) => s.replace(/[`\\]|\$\{/g, '\\$&');
      for (const m of text.matchAll(/\{(\d+)\}/g)) {
        const e = node.expressions[Number(m[1])];
        out += escape(text.slice(at, m.index)) + '${' + code.slice(e.start, e.end) + '}';
        at = m.index + m[0].length;
      }
      edits.push([node.start, node.end, out + escape(text.slice(at)) + '`']);
    }
  });
  // Outermost first; one inside another is left to the outer.
  edits.sort((a, b) => b[0] - a[0]);
  let out = code;
  let last = Infinity;
  for (const [from, to, text] of edits) {
    if (to > last) continue;
    out = out.slice(0, from) + text + out.slice(to);
    last = from;
  }
  return out;
}

export function chinese() {
  const dictionary = JSON.parse(readFileSync(new URL('./strings.json', import.meta.url), 'utf8'));
  return {
    name: 'aulait-chinese',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0];
      if (id.includes('?raw') || !/\/app\/src\/.*\.tsx?$/.test(file) || /\.test\.|\/aulait\/|\/lyrics\/(ttml|parse|providers)|\/data\/(?!music\/library)|\/playback\/(automix|youtube\/(?!resolver)|manifest|media|discord)|DebugPage|ExtensionPage/.test(file)) return;
      const out = translate(code.replace(/^\uFEFF/, ''), file, dictionary);
      return out === code ? undefined : { code: out, map: null };
    },
  };
}
