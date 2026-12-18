// Generates content/test_sets.json and supabase/seed_answer_key.sql from the
// reviewed study documents, so the app always shows exactly those texts.
// Run after editing docs/study: node scripts/build-study-content.mjs
import { readFileSync, writeFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const write = (p, s) => writeFileSync(new URL(`../${p}`, import.meta.url), s);

const sets = { A: [], B: [], C: [] };
let item = null;
for (const line of read("docs/study/TEST_SETS.md").split(/\r?\n/)) {
  const head = /^\*\*([ABC])(\d)\*\* — Prompt: \*"(.+)"\*$/.exec(line);
  if (head) {
    item = { id: head[1] + head[2], prompt: head[3], sentences: [] };
    sets[head[1]].push(item);
    continue;
  }
  const sentence = /^(\d)\. (.+)$/.exec(line);
  if (sentence && item) {
    item.sentences.push({ n: Number(sentence[1]), text: sentence[2] });
  } else if (line.startsWith("---")) {
    item = null;
  }
}
for (const [id, items] of Object.entries(sets)) {
  if (items.length !== 8) throw new Error(`Set ${id}: ${items.length} items, expected 8`);
  for (const i of items) {
    if (i.sentences.length < 3) throw new Error(`${i.id}: only ${i.sentences.length} sentences`);
  }
}
write(
  "content/test_sets.json",
  JSON.stringify({ schemaVersion: 1, source: "docs/study/TEST_SETS.md", sets }, null, 2) + "\n",
);

const rows = [];
for (const line of read("docs/study/ANSWER_KEY.md").split(/\r?\n/)) {
  const m = /^\| ([ABC])(\d) \| (yes|no) \| (L[1-4]) \| ([\d, ]+|—) \|/.exec(line);
  if (!m) continue;
  const sentences = m[5] === "—" ? "" : m[5].replace(/\s/g, "");
  rows.push(`  ('${m[1]}${m[2]}', '${m[1]}', ${m[3] === "yes"}, '${m[4]}', '{${sentences}}')`);
}
if (rows.length !== 24) throw new Error(`Answer key: ${rows.length} rows, expected 24`);
write(
  "supabase/seed_answer_key.sql",
  `-- Generated from docs/study/ANSWER_KEY.md by scripts/build-study-content.mjs.
-- Readable by signed-in facilitators only; never part of the website.
insert into public.answer_key (item_id, set_id, has_problem, lens_id, problem_sentences) values
${rows.join(",\n")}
on conflict (item_id) do update
  set has_problem = excluded.has_problem,
      lens_id = excluded.lens_id,
      problem_sentences = excluded.problem_sentences;
`,
);
console.log("24 test texts and 24 key rows written");
