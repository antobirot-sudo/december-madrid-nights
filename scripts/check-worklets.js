/* Le fil graphique n’a pas accès aux fonctions JavaScript ordinaires : les y appeler fait planter Android, pas le web.
   Ce contrôle repère, dans chaque worklet, tout appel à une fonction de l’application ou d’une bibliothèque qui n’est pas elle-même un worklet. */
const fs = require('fs'), path = require('path'), parser = require('@babel/parser'), traverse = require('@babel/traverse').default;
const HOOKS = new Set(['useDerivedValue', 'useAnimatedStyle', 'useAnimatedReaction', 'useFrameCallback', 'useRoll']);
const GESTURE = new Set(['usePanGesture', 'useTapGesture', 'useLongPressGesture']);
/** Fournis par Reanimated, Worklets, Gesture Handler et Skia pour le fil graphique. */
const OK = new Set(['withTiming', 'withSpring', 'withDelay', 'withSequence', 'withRepeat', 'withDecay', 'cancelAnimation', 'interpolate', 'interpolateColors', 'scheduleOnRN', 'createPicture', 'rrect', 'rect', 'vec', 'measure', 'Number', 'String', 'Boolean', 'parseInt']);
const OBJ = new Set(['Math', 'Number', 'Object', 'Array', 'String', 'JSON', 'Skia', 'Easing', 'GestureStateManager', 'console']);
const files = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.tsx?$/.test(f.name)) files.push(p); } })(path.join(__dirname, '../src')); files.push(path.join(__dirname, '../App.tsx'));
const asts = files.map((f) => [f, parser.parse(fs.readFileSync(f, 'utf8'), { sourceType: 'module', plugins: ['typescript', 'jsx'] })]);
const directive = (n) => n.body?.directives?.some((d) => d.value.value === 'worklet');
const ours = new Set(); for (const [, a] of asts) traverse(a, { Function(p) { if (!directive(p.node)) return; const n = p.node.id?.name ?? (p.parentPath.isVariableDeclarator() ? p.parent.id.name : null); if (n) ours.add(n); } });
let bad = 0, count = 0;
for (const [f, a] of asts) traverse(a, { Function(p) {
  const c = p.parentPath, hook = c.isCallExpression() && HOOKS.has(c.node.callee.name) && c.node.arguments.indexOf(p.node) < (c.node.callee.name === 'useAnimatedReaction' ? 2 : 1);
  const g = c.isObjectProperty() && c.parentPath.parentPath?.isCallExpression() && GESTURE.has(c.parentPath.parent.callee.name);
  if (!directive(p.node) && !hook && !g) return; count++;
  p.traverse({ CallExpression(q) {
    const k = q.node.callee; let why = null;
    if (k.type === 'Identifier') { const b = q.scope.getBinding(k.name), local = b && b.scope.block !== a.program && (b.scope === p.scope || b.scope.path.findParent((x) => x === p)); if (!local && !OK.has(k.name) && !ours.has(k.name)) why = k.name; }
    else if (k.type === 'MemberExpression') { let o = k.object; while (o.type === 'MemberExpression' || o.type === 'CallExpression') o = o.type === 'CallExpression' ? o.callee : o.object; if (o.type === 'Identifier' && !OBJ.has(o.name)) { const b = q.scope.getBinding(o.name); if (b && (b.kind === 'module')) why = `${o.name}.${k.property.name}`; } }
    if (why) { bad++; console.error(`${path.relative(process.cwd(), f)}:${q.node.loc.start.line}  ${why}()`); }
  } });
} });
console.log(`Fil graphique : ${count} fonctions contrôlées, ${bad} appel(s) interdit(s)`); process.exit(bad ? 1 : 0);
