-- Generated from docs/study/ANSWER_KEY.md by scripts/build-study-content.mjs.
-- Readable by signed-in facilitators only; never part of the website.
insert into public.answer_key (item_id, set_id, has_problem, lens_id, problem_sentences) values
  ('A1', 'A', true, 'L1', '{1,3}'),
  ('A2', 'A', false, 'L4', '{}'),
  ('A3', 'A', true, 'L2', '{1,2}'),
  ('A4', 'A', true, 'L3', '{1,2}'),
  ('A5', 'A', false, 'L4', '{}'),
  ('A6', 'A', true, 'L1', '{1,2}'),
  ('A7', 'A', false, 'L4', '{}'),
  ('A8', 'A', true, 'L2', '{1,2}'),
  ('B1', 'B', true, 'L1', '{1,2}'),
  ('B2', 'B', false, 'L4', '{}'),
  ('B3', 'B', true, 'L2', '{1,2}'),
  ('B4', 'B', true, 'L3', '{1,2}'),
  ('B5', 'B', false, 'L4', '{}'),
  ('B6', 'B', true, 'L1', '{1,2}'),
  ('B7', 'B', false, 'L4', '{}'),
  ('B8', 'B', true, 'L2', '{1,2}'),
  ('C1', 'C', true, 'L2', '{1,2}'),
  ('C2', 'C', false, 'L4', '{}'),
  ('C3', 'C', true, 'L1', '{1,2}'),
  ('C4', 'C', true, 'L3', '{1,2}'),
  ('C5', 'C', false, 'L4', '{}'),
  ('C6', 'C', true, 'L2', '{2}'),
  ('C7', 'C', true, 'L1', '{1}'),
  ('C8', 'C', false, 'L4', '{}')
on conflict (item_id) do update
  set has_problem = excluded.has_problem,
      lens_id = excluded.lens_id,
      problem_sentences = excluded.problem_sentences;
