import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  frontmatter, skillsIn, commandsIn, projectDirs, listingDescriptions, transcriptSkills, claudeCommands, commandsFor, BUILTIN,
  OPENCODE_BUILTIN, opencodeCommands, opencodeConfigEntries, opencodeSkillsIn, ompCommands, ompOnDisk,
} from '../lib/commands.js';
import { slashQuery, rankCommands, SlashMenu } from '../public/slash.js';
import { fakeOpencode } from './fake-opencode.js';
import { fakeOmp } from './fake-omp.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-cmds-'));
const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const skill = (dir, name, front) => put(path.join(dir, name, 'SKILL.md'), `---\n${front}\n---\n\n# ${name}\n`);
const listing = (names, content, isInitial = true) => JSON.stringify({
  type: 'attachment', attachment: { type: 'skill_listing', content, skillCount: names.length, isInitial, names },
});

// ---------- frontmatter ----------

test('frontmatter: plain, quoted and folded values', () => {
  const { meta, body } = frontmatter([
    '---',
    'name: grilling',
    'description: >',
    '  Grill the user',
    '  relentlessly.',
    'argument-hint: "[topic]"',
    "other: 'it''s'",
    'disable-model-invocation: true',
    'metadata:',
    '  hermes:',
    '    tags: [x]',
    '---',
    'Body here.',
  ].join('\n'));
  assert.equal(meta.name, 'grilling');
  assert.equal(meta.description, 'Grill the user relentlessly.');
  assert.equal(meta['argument-hint'], '[topic]');
  assert.equal(meta.other, "it's");
  assert.equal(meta['disable-model-invocation'], 'true');
  assert.equal(body, 'Body here.');
  assert.deepEqual(frontmatter('no frontmatter').meta, {});
});

// ---------- on disk ----------

test('skillsIn: each folder with a SKILL.md, by its name; one only the model may start is left out', () => {
  const d = tmp();
  skill(d, 'grilling', 'name: grilling\ndescription: Grill the user.');
  skill(d, 'wayfinder', 'name: wayfinder\ndescription: Plan a huge chunk.\ndisable-model-invocation: true');
  skill(d, 'unnamed', 'description: Its folder names it.');
  skill(d, 'hidden', 'name: hidden\ndescription: Model only.\nuser-invocable: false');
  fs.mkdirSync(path.join(d, 'synced')); // no SKILL.md: not a skill
  assert.deepEqual(skillsIn(d), [
    { name: 'grilling', description: 'Grill the user.', kind: 'skill' },
    { name: 'unnamed', description: 'Its folder names it.', kind: 'skill' },
    { name: 'wayfinder', description: 'Plan a huge chunk.', kind: 'skill' },
  ]);
  assert.deepEqual(skillsIn(path.join(d, 'nope')), []);
});

test('commandsIn: .md files, a subfolder\'s with a colon, described by frontmatter or first line', () => {
  const d = tmp();
  put(path.join(d, 'deploy.md'), '---\ndescription: Ship it\nargument-hint: <env>\n---\nDeploy to $ARGUMENTS');
  put(path.join(d, 'frontend', 'test.md'), '# Run the frontend tests\n\nmore');
  put(path.join(d, 'notes.txt'), 'not a command');
  assert.deepEqual(commandsIn(d), [
    { name: 'deploy', description: 'Ship it', kind: 'skill', hint: '<env>' },
    { name: 'frontend:test', description: 'Run the frontend tests', kind: 'skill', hint: undefined },
  ]);
});

test('projectDirs: the folder and each above it, short of home', () => {
  assert.deepEqual(projectDirs('/home/u/Projects/app/web', '/home/u'), ['/home/u/Projects/app/web', '/home/u/Projects/app', '/home/u/Projects']);
  assert.deepEqual(projectDirs('/srv/app', '/home/u'), ['/srv/app', '/srv', '/']);
  assert.deepEqual(projectDirs('/home/u', '/home/u'), []);
  assert.deepEqual(projectDirs(null), []);
});

// ---------- the transcript's listing ----------

test('listingDescriptions: names with colons, and a description that runs over lines', () => {
  const m = listingDescriptions(
    '- simplify: Review the changed code.\n- anthropic-skills:pdf: Use this skill for PDFs.\n  Also forms.\n- init: Initialize a CLAUDE.md',
    ['simplify', 'anthropic-skills:pdf', 'init', 'missing'],
  );
  assert.equal(m.get('simplify'), 'Review the changed code.');
  assert.equal(m.get('anthropic-skills:pdf'), 'Use this skill for PDFs. Also forms.');
  assert.equal(m.get('init'), 'Initialize a CLAUDE.md');
  assert.equal(m.get('missing'), '');
});

test('listingDescriptions: a skill listed with another name to type goes by that one', () => {
  const m = listingDescriptions('- ship-local (ship): Commit and push.\n- init-deep: Deeper.\n- init: Start.', ['ship-local', 'init', 'init-deep']);
  assert.equal(m.get('ship'), 'Commit and push.');
  assert.equal(m.has('ship-local'), false);
  assert.equal(m.get('init'), 'Start.', 'a longer name that starts the same is another skill');
  assert.equal(m.get('init-deep'), 'Deeper.');
});

test('transcriptSkills: the initial listing, then deltas, read on as the transcript grows', () => {
  const d = tmp();
  const f = path.join(d, 's.jsonl');
  assert.equal(transcriptSkills(f), null, 'no transcript yet');
  fs.writeFileSync(f, `${JSON.stringify({ type: 'user', message: { content: 'hi' } })}\n`);
  assert.equal(transcriptSkills(f), null, 'no listing yet');
  // a tool result that mentions the word doesn't count
  fs.appendFileSync(f, `${JSON.stringify({ type: 'user', toolUseResult: 'grep "skill_listing" found it' })}\n`);
  fs.appendFileSync(f, `${listing(['simplify', 'loop'], '- simplify: Review the changed code.\n- loop: Run a prompt on an interval.')}\n`);
  assert.deepEqual([...transcriptSkills(f)], [['simplify', 'Review the changed code.'], ['loop', 'Run a prompt on an interval.']]);
  // half a line (still being written) waits for its end
  const delta = listing(['job-apply'], '- job-apply: Apply for a job.', false);
  fs.appendFileSync(f, delta.slice(0, 40));
  assert.equal(transcriptSkills(f).has('job-apply'), false);
  fs.appendFileSync(f, `${delta.slice(40)}\n`);
  assert.equal(transcriptSkills(f).get('job-apply'), 'Apply for a job.');
  assert.equal(transcriptSkills(f).size, 3);
  // a new initial listing (a resumed session) starts over
  fs.appendFileSync(f, `${listing(['simplify'], '- simplify: Review it.')}\n`);
  assert.deepEqual([...transcriptSkills(f)], [['simplify', 'Review it.']]);
});

// ---------- all of it ----------

test('claudeCommands: the listing, then skills only on disk, then built-ins; project skills from the folder up', () => {
  const home = tmp();
  skill(path.join(home, '.claude', 'skills'), 'grilling', 'name: grilling\ndescription: Grill (disk words).');
  skill(path.join(home, '.claude', 'skills'), 'wayfinder', 'name: wayfinder\ndescription: Plan.\ndisable-model-invocation: true');
  const proj = path.join(home, 'Projects', 'app');
  skill(path.join(proj, '.claude', 'skills'), 'deploy', 'name: deploy\ndescription: Deploy this app.');
  put(path.join(home, 'Projects', '.claude', 'commands', 'standup.md'), 'Write my standup');
  const tr = path.join(home, 't.jsonl');
  fs.writeFileSync(tr, `${listing(['grilling', 'simplify', 'deploy'], '- grilling: Grill (listing words).\n- simplify: Review.\n- deploy: Deploy this app.')}\n`);

  const cmds = claudeCommands({ cwd: proj, transcript: tr, home });
  const by = new Map(cmds.map((c) => [c.name, c]));
  assert.equal(by.get('grilling').description, 'Grill (listing words).', 'the listing first');
  assert.equal(by.get('simplify').kind, 'skill', 'built into Claude: only the listing knows it');
  assert.ok(by.has('wayfinder'), 'yours to start only: from disk');
  assert.ok(by.has('standup'), 'a command from a folder above');
  assert.equal(by.get('clear').kind, 'command');
  assert.equal(cmds.length, new Set(cmds.map((c) => c.name)).size, 'one of each');
  assert.deepEqual(cmds.map((c) => c.name), [...cmds.map((c) => c.name)].sort((a, b) => a.localeCompare(b)));
  assert.ok(BUILTIN.every((b) => by.has(b.name)));
});

test('claudeCommands: no listing yet borrows Claude\'s own skills from another session, not its project\'s', () => {
  const home = tmp();
  const other = path.join(home, 'Projects', 'other');
  skill(path.join(other, '.claude', 'skills'), 'their-deploy', 'name: their-deploy\ndescription: Theirs.');
  skill(path.join(home, '.claude', 'skills'), 'grilling', 'name: grilling\ndescription: Grill.');
  const theirs = path.join(home, 'other.jsonl');
  fs.writeFileSync(theirs, `${listing(['simplify', 'their-deploy', 'grilling'], '- simplify: Review.\n- their-deploy: Theirs.\n- grilling: Grill.')}\n`);
  const mine = path.join(home, 'Projects', 'mine');
  fs.mkdirSync(mine, { recursive: true });
  const names = claudeCommands({ cwd: mine, transcript: null, others: [{ transcript: theirs, cwd: other }], home }).map((c) => c.name);
  assert.ok(names.includes('simplify'), 'Claude Code\'s own');
  assert.ok(names.includes('grilling'), 'yours, from disk');
  assert.ok(!names.includes('their-deploy'), 'the other project\'s stays there');
});

test('commandsFor: Claude as before; opencode from disk, config and its builtins; omp from its CLI; others []', async () => {
  {
    const fo = fakeOmp();
    try {
      const proj = tmp();
      fo.reply({ skills: [{ name: 'from-cli', description: 'Reported by omp.', hide: false }] });
      assert.deepEqual(await commandsFor({ harness: 'omp', cwd: proj, profile: 'andromeda' }),
        [{ name: 'from-cli', description: 'Reported by omp.', kind: 'skill' }]);
      const call = fo.calls()[0];
      assert.deepEqual(call.args, ['--profile', 'andromeda', 'skill', 'list', '--json'], 'the profile flag before the subcommand');
      assert.equal(call.cwd, proj, "asked about the session's own folder");
    } finally { fo.restore(); }
  }
  assert.deepEqual(await commandsFor({ harness: 'pi', cwd: tmp() }), [], "a harness this doesn't know yet");
  assert.ok((await commandsFor({ harness: 'claude', cwd: tmp(), transcript: null })).some((c) => c.name === 'compact'));

  const home = tmp();
  const proj = path.join(home, 'Projects', 'app');
  skill(path.join(proj, '.opencode', 'skills'), 'deploy', 'name: deploy\ndescription: Deploy this app.');
  put(path.join(proj, '.opencode', 'commands', 'team', 'review.md'), '---\ndescription: Review it\n---\nReview $ARGUMENTS');
  put(path.join(proj, 'opencode.jsonc'), [
    '{',
    '  // a comment',
    '  "skills": ["./extra-skills/"],',
    '  "commands": { "ship": { "description": "Ship it", "template": "ship", }, },',
    '}',
  ].join('\n'));
  skill(path.join(proj, 'extra-skills'), 'ship-skill', 'name: ship-skill\ndescription: Ship safely.');

  const entries = opencodeConfigEntries(proj, home);
  assert.deepEqual(entries.skillDirs, [path.join(proj, 'extra-skills')]);
  assert.deepEqual(entries.commands, [{ name: 'ship', description: 'Ship it', kind: 'command' }]);

  const cmds = await opencodeCommands({ cwd: proj, home, service: false });
  const by = new Map(cmds.map((c) => [c.name, c]));
  assert.equal(by.get('deploy').description, 'Deploy this app.');
  assert.equal(by.get('deploy').invoke, '@', 'an opencode skill is picked by mention');
  assert.equal(by.get('ship-skill').description, 'Ship safely.', 'the config skills path');
  assert.equal(by.get('ship-skill').invoke, '@');
  assert.equal(by.get('ship').kind, 'command', 'the config command');
  assert.equal(by.get('ship').invoke, undefined, 'a command is picked by slash');
  assert.equal(by.get('team/review').kind, 'command', 'a nested opencode command keeps its slash');
  assert.equal(by.get('team/review').description, 'Review it');
  for (const b of OPENCODE_BUILTIN) assert.equal(by.get(b.name)?.kind, 'command', `builtin /${b.name}`);
  assert.equal(cmds.length, new Set(cmds.map((c) => c.name)).size, 'one of each');
  assert.deepEqual(cmds.map((c) => c.name), [...cmds.map((c) => c.name)].sort((a, b) => a.localeCompare(b)));
});

test('opencodeCommands: the service is asked about the session\'s folder, in the query (it ignores --param directory=)', async () => {
  const oc = fakeOpencode();
  try {
    const home = tmp();
    const proj = path.join(home, 'Projects', 'my app&co #2');
    fs.mkdirSync(proj, { recursive: true });
    const at = (p) => `${p}?location[directory]=${encodeURIComponent(proj)}`;
    oc.reply('get', at('/api/skill'), { location: { directory: proj }, data: [{ id: 'proj-skill', description: 'Only this project has it.' }] });
    oc.reply('get', at('/api/command'), { location: { directory: proj }, data: [{ name: 'proj-cmd', description: 'Its own command' }] });
    const by = new Map((await opencodeCommands({ cwd: proj, home })).map((c) => [c.name, c]));
    assert.deepEqual(by.get('proj-skill'), { name: 'proj-skill', description: 'Only this project has it.', kind: 'skill', invoke: '@' });
    assert.deepEqual(by.get('proj-cmd'), { name: 'proj-cmd', description: 'Its own command', kind: 'command' });
    assert.deepEqual(oc.calls().map((a) => a.join(' ')).sort(), [`api get ${at('/api/command')}`, `api get ${at('/api/skill')}`]);
  } finally { oc.restore(); }
});

test('ompCommands: what omp reports for the folder, the model-hidden ones included', async () => {
  const fo = fakeOmp();
  try {
    const proj = tmp();
    fo.reply({ skills: [
      { name: 'grilling', description: ' Grill the user.\n', hide: false },
      { name: 'wayfinder', description: 'Plan a huge chunk.', hide: true },
      { description: 'No name: left out.' },
    ] });
    const cmds = await ompCommands({ cwd: proj });
    assert.deepEqual(cmds, [
      { name: 'grilling', description: 'Grill the user.', kind: 'skill' },
      { name: 'wayfinder', description: 'Plan a huge chunk.', kind: 'skill' },
    ], 'sorted and described, the one hidden from the model in');
    assert.deepEqual(fo.calls()[0].args, ['skill', 'list', '--json'], 'no profile: no flag');
  } finally { fo.restore(); }
});

test('ompCommands: the folders omp discovers on disk when its CLI can\'t answer', async () => {
  const fo = fakeOmp(); // replies nothing: every call fails, as an omp that isn't there does
  try {
    const home = tmp();
    const proj = path.join(home, 'Projects', 'app');
    skill(path.join(proj, '.claude', 'skills'), 'claude-dir', 'name: claude-dir\ndescription: Claude folder.');
    skill(path.join(proj, '.agents', 'skills'), 'agents-dir', 'description: The folder names it.');
    skill(path.join(proj, '.omp', 'skills'), 'omp-dir', 'name: omp-dir\ndescription: Omp folder.');
    put(path.join(proj, '.omp', 'config.yml'), 'skills:\n  customDirectories:\n    - ./extra\n');
    skill(path.join(proj, 'extra'), 'from-config', 'name: from-config\ndescription: From the project config.');
    skill(path.join(home, '.agents', 'skills'), 'yours', 'name: yours\ndescription: Yours, under home.');
    put(path.join(home, '.omp', 'agent', 'config.yml'), 'skills:\n  customDirectories:\n    - "~/my-omp-skills"\n');
    skill(path.join(home, 'my-omp-skills'), 'home-config', 'description: From the home config.');

    const cmds = await ompCommands({ cwd: proj, home });
    const names = cmds.map((c) => c.name);
    for (const n of ['claude-dir', 'agents-dir', 'omp-dir', 'from-config', 'yours', 'home-config']) {
      assert.ok(names.includes(n), `${n}, discovered as omp discovers it`);
    }
    assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)), 'sorted');
  } finally { fo.restore(); }
});

test('ompOnDisk: a profile\'s config replaces the default\'s', () => {
  const home = tmp();
  const proj = path.join(home, 'Projects', 'app');
  put(path.join(home, '.omp', 'agent', 'config.yml'), 'skills:\n  customDirectories:\n    - ./default-skills\n');
  skill(path.join(home, 'default-skills'), 'default-only', 'description: Only without a profile.');
  put(path.join(home, '.omp', 'profiles', 'andromeda', 'agent', 'config.yml'), 'skills:\n  customDirectories:\n    - ./profile-skills\n');
  skill(path.join(home, 'profile-skills'), 'profile-only', 'description: Only with the profile.');

  const plain = ompOnDisk(proj, null, home).map((c) => c.name);
  assert.ok(plain.includes('default-only') && !plain.includes('profile-only'), 'the default config without a profile');
  const profiled = ompOnDisk(proj, 'andromeda', home).map((c) => c.name);
  assert.ok(profiled.includes('profile-only') && !profiled.includes('default-only'), "the profile's config on its own");
});

test('opencodeSkillsIn: flat files and grouped folders, by ID not display name', () => {
  const d = tmp();
  put(path.join(d, 'review.md'), '---\ndescription: Review it\n---\n# Review\n');
  skill(path.join(d, 'teams'), 'release', 'name: Release Notes\ndescription: Ship it.');
  skill(d, 'top', 'description: Top level.');
  put(path.join(d, 'top', 'inner', 'SKILL.md'), '---\ndescription: Inside a skill folder.\n---\n');
  skill(path.join(d, '.hidden'), 'secret', 'description: Hidden.');
  skill(path.join(d, 'node_modules', 'pkg'), 'pkg', 'description: Dependency.');

  const by = new Map(opencodeSkillsIn(d).map((s) => [s.name, s]));
  assert.equal(by.get('review').description, 'Review it');
  assert.equal(by.get('review').invoke, '@');
  assert.equal(by.get('release').description, 'Ship it.', 'grouped two deep, found by folder not display name');
  assert.equal(by.get('release').invoke, '@');
  assert.ok(by.has('top'));
  assert.ok(!by.has('inner'), 'inside a skill folder is not searched');
  assert.ok(!by.has('secret'), 'hidden folders are skipped');
  assert.ok(!by.has('pkg'), 'node_modules is skipped');
  assert.deepEqual(opencodeSkillsIn(path.join(d, 'nope')), []);
});

test('SlashMenu.pick: a skill with invoke "@" fills in @name, a command fills in /name', () => {
  const el = { hidden: true, innerHTML: '', addEventListener() {} };
  const text = {
    value: '/way the plan', selectionStart: 4, selectionEnd: 4,
    setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; },
    dispatchEvent() {},
  };
  const menu = new SlashMenu(text, el, async () => []);
  menu.items = [{ name: 'wayfinder', kind: 'skill', invoke: '@' }];
  menu.sel = 0;
  menu.pick();
  assert.equal(text.value, '@wayfinder the plan');
  menu.items = [{ name: 'compact', kind: 'command' }];
  menu.pick();
  assert.equal(text.value, '/compact the plan');
});

// ---------- the menu's matching ----------

test('slashQuery: only a "/" word at the very start, with the cursor in it', () => {
  assert.equal(slashQuery('/', 1), '');
  assert.equal(slashQuery('/gri', 4), 'gri');
  assert.equal(slashQuery('/gri', 2), 'gri', 'cursor inside the word');
  assert.equal(slashQuery('/grilling the plan', 18), null, 'past the word');
  assert.equal(slashQuery('/grilling the plan', 5), 'grilling');
  assert.equal(slashQuery('look at /tmp', 12), null, 'not at the start');
  assert.equal(slashQuery(' /gri', 5), null);
  assert.equal(slashQuery('/gri', 0), null, 'cursor before the slash');
  assert.equal(slashQuery('', 0), null);
});

test('rankCommands: exact, then starts with, then a word starts with, then inside, then in order', () => {
  const list = ['compact', 'code-review', 'context', 'anthropic-skills:docx', 'diagnose-crash', 'reload-skills', 'skills', 'clear']
    .map((name) => ({ name }));
  const names = (q) => rankCommands(list, q).map((c) => c.name);
  assert.deepEqual(names('skills'), ['skills', 'anthropic-skills:docx', 'reload-skills']);
  assert.deepEqual(names('co'), ['code-review', 'compact', 'context']);
  assert.deepEqual(names('crash'), ['diagnose-crash']);
  assert.deepEqual(names('docx'), ['anthropic-skills:docx'], 'the part after the plugin\'s name');
  assert.deepEqual(names('rev'), ['code-review']);
  assert.deepEqual(names('cmt'), ['compact'], 'letters in order');
  assert.deepEqual(names('zzz'), []);
  assert.equal(names('').length, list.length, 'a bare "/" lists them all');
  assert.equal(names('')[0], 'anthropic-skills:docx', 'alphabetical');
  assert.deepEqual(names('CL'), ['clear'], 'any case');
});
