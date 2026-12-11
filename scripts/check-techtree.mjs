// Checks that every chore in data/choreCatalog.json points at a real life-skill goal
// (and, when given, a real sub-goal) in Techtree's content/hjem YAML.
// Usage: node scripts/check-techtree.mjs [path-to-techtree]   (default: ../techtree)
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';

const techtree = resolve(process.argv[2] ?? process.env.TECHTREE_DIR ?? '../techtree');
const hjemDir = join(techtree, 'content', 'hjem');
const goals = new Map();
for (const file of readdirSync(hjemDir).filter((f) => f.endsWith('.yaml'))) {
  for (const goal of parse(readFileSync(join(hjemDir, file), 'utf8')).goals ?? []) {
    goals.set(goal.id, goal);
  }
}

const catalog = JSON.parse(readFileSync(new URL('../data/choreCatalog.json', import.meta.url), 'utf8'));
const categories = new Set(catalog.categories.map((c) => c.id));
const errors = [];
for (const chore of catalog.chores) {
  const { goal: slug, goalTitle, subgoal } = chore.techtree;
  const goal = goals.get(slug);
  if (!categories.has(chore.category)) errors.push(`${chore.id}: unknown category "${chore.category}"`);
  if (!goal) {
    errors.push(`${chore.id}: goal "${slug}" not found in ${hjemDir}`);
    continue;
  }
  if (goal.title !== goalTitle) errors.push(`${chore.id}: goal title is "${goal.title}", catalog says "${goalTitle}"`);
  if (subgoal && !(goal.subgoals ?? []).includes(subgoal)) {
    errors.push(`${chore.id}: sub-goal "${subgoal}" not found under ${slug}`);
  }
}

const unmatched = catalog.chores.filter((c) => !c.techtree.subgoal).map((c) => c.id);
console.log(`${catalog.chores.length} chores checked against ${goals.size} Techtree life-skill goals.`);
if (unmatched.length) console.log(`Without an exact sub-goal (candidates for Techtree): ${unmatched.join(', ')}`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
