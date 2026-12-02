#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';

const USER_ONLY_SUFFIX = '[skill should only be triggered manually]';
const VALID_POLICIES = new Set(['default', 'user-only']);
const HOME = os.homedir();
const AGENTS_ROOT = path.join(HOME, '.agents');
const SKILLS_ROOT = path.join(AGENTS_ROOT, 'skills');
const MANIFEST_PATH = path.join(AGENTS_ROOT, '.skill-policy-lock.json');
const LOCK_PATH = path.join(AGENTS_ROOT, '.skill-lock.json');

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw new Error(`Failed to read ${file}: ${error.message}`);
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

function loadManifest() {
  const manifest = readJson(MANIFEST_PATH, { version: 1, skills: {} });
  if (manifest.version !== 1) throw new Error(`Unsupported manifest version: ${manifest.version}`);
  if (!manifest.skills || typeof manifest.skills !== 'object') manifest.skills = {};
  for (const [skill, entry] of Object.entries(manifest.skills)) {
    if (!entry || !VALID_POLICIES.has(entry.policy)) {
      throw new Error(`Invalid policy for ${skill}: ${JSON.stringify(entry)}`);
    }
  }
  return manifest;
}

function saveManifestFromPolicies(policies) {
  const skills = {};
  for (const [name, policy] of Object.entries(policies).sort(([a], [b]) => a.localeCompare(b))) {
    if (policy !== 'unset') skills[name] = { policy };
  }
  const manifest = { version: 1, skills };
  writeJson(MANIFEST_PATH, manifest);
  return manifest;
}

function listSkills() {
  if (!fs.existsSync(SKILLS_ROOT)) throw new Error(`Skills root not found: ${SKILLS_ROOT}`);
  const lock = readJson(LOCK_PATH, { skills: {} });
  return fs.readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const name = entry.name;
      const dir = path.join(SKILLS_ROOT, name);
      const skillFile = path.join(dir, 'SKILL.md');
      if (!fs.existsSync(skillFile)) return null;
      return {
        name,
        dir,
        skillFile,
        source: lock.skills?.[name] ? 'remote' : 'personal'
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function splitFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { frontmatter: '', body: text, hadFrontmatter: false };
  return {
    frontmatter: match[1],
    body: text.slice(match[0].length),
    hadFrontmatter: true
  };
}

function parseFrontmatter(skillFile) {
  const raw = fs.readFileSync(skillFile, 'utf8');
  const parts = splitFrontmatter(raw);
  const doc = YAML.parseDocument(parts.frontmatter || '{}');
  if (!doc.contents) doc.contents = new YAML.YAMLMap();
  return { raw, parts, doc };
}

function serializeFrontmatter(doc, body) {
  return `---\n${doc.toString({ lineWidth: 1000 }).trimEnd()}\n---\n\n${body.replace(/^\s*\n/, '')}`;
}

function withoutUserOnlySuffix(value) {
  return String(value ?? '')
    .replace(new RegExp(`\\s*${escapeRegExp(USER_ONLY_SUFFIX)}\\s*$`), '')
    .trimEnd();
}

function withUserOnlySuffix(value) {
  const base = withoutUserOnlySuffix(value);
  return base ? `${base} ${USER_ONLY_SUFFIX}` : USER_ONLY_SUFFIX;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readFrontmatterFlags(skillFile) {
  try {
    const { doc } = parseFrontmatter(skillFile);
    const description = doc.get('description');
    return {
      descriptionHasSuffix: String(description ?? '').trimEnd().endsWith(USER_ONLY_SUFFIX),
      claudeDisable: doc.get('disable-model-invocation') === true
    };
  } catch {
    return { descriptionHasSuffix: false, claudeDisable: false };
  }
}

function readOpenAiPolicy(skillDir) {
  const file = path.join(skillDir, 'agents', 'openai.yaml');
  try {
    const data = YAML.parse(fs.readFileSync(file, 'utf8')) || {};
    return data?.policy?.allow_implicit_invocation;
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined;
    return 'invalid';
  }
}

function actualPolicy(skill) {
  const flags = readFrontmatterFlags(skill.skillFile);
  const openai = readOpenAiPolicy(skill.dir);
  return flags.descriptionHasSuffix || flags.claudeDisable || openai === false ? 'user-only' : 'default';
}

function applySkillPolicy(skill, policy) {
  const { parts, doc } = parseFrontmatter(skill.skillFile);
  const currentDescription = doc.get('description');

  if (policy === 'user-only') {
    doc.set('description', withUserOnlySuffix(currentDescription));
    doc.set('disable-model-invocation', true);
    writeOpenAiPolicy(skill.dir, false);
  } else if (policy === 'default') {
    doc.set('description', withoutUserOnlySuffix(currentDescription));
    doc.delete('disable-model-invocation');
    writeOpenAiPolicy(skill.dir, true);
  } else {
    throw new Error(`Invalid policy: ${policy}`);
  }

  fs.writeFileSync(skill.skillFile, serializeFrontmatter(doc, parts.body));
}

function writeOpenAiPolicy(skillDir, allowImplicitInvocation) {
  const file = path.join(skillDir, 'agents', 'openai.yaml');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let data = {};
  try {
    data = YAML.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch (error) {
    if (error?.code !== 'ENOENT') throw new Error(`Failed to read ${file}: ${error.message}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
  if (!data.policy || typeof data.policy !== 'object' || Array.isArray(data.policy)) data.policy = {};
  data.policy.allow_implicit_invocation = allowImplicitInvocation;
  fs.writeFileSync(file, YAML.stringify(data));
}

function applyManifest(manifest = loadManifest()) {
  const skills = new Map(listSkills().map((skill) => [skill.name, skill]));
  const results = [];
  for (const [name, entry] of Object.entries(manifest.skills)) {
    const skill = skills.get(name);
    if (!skill) continue;
    try {
      applySkillPolicy(skill, entry.policy);
      results.push({ name, policy: entry.policy, ok: true, message: 'applied' });
    } catch (error) {
      results.push({ name, policy: entry.policy, ok: false, message: error.message });
    }
  }
  return results;
}

function printApplyResults(results) {
  let failed = 0;
  for (const result of results) {
    const mark = result.ok ? '✓' : '✗';
    console.log(`${mark} ${result.name}: ${result.policy} (${result.message})`);
    if (!result.ok) failed += 1;
  }
  if (results.length === 0) console.log('No skill policies to apply.');
  if (failed) process.exitCode = 1;
}

function cyclePolicy(policy) {
  if (policy === 'unset') return 'user-only';
  if (policy === 'user-only') return 'default';
  return 'unset';
}

function buildRows(skills, policies, filter) {
  const q = filter.trim().toLowerCase();
  return skills
    .filter((skill) => !q || skill.name.toLowerCase().includes(q))
    .map((skill) => {
      const desired = policies[skill.name] || 'unset';
      const actual = desired === 'unset' ? actualPolicy(skill) : desired;
      return { ...skill, desired, actual };
    });
}

function printList() {
  const manifest = loadManifest();
  const policies = Object.fromEntries(Object.entries(manifest.skills).map(([name, entry]) => [name, entry.policy]));
  const rows = buildRows(listSkills(), policies, '');
  for (const row of rows) {
    const policy = row.desired === 'unset' ? `unset (${row.actual})` : row.desired;
    console.log(`${policy.padEnd(19)} ${row.source.padEnd(8)} ${row.name}`);
  }
}

async function runWizard() {
  const React = await import('react');
  const { Box, Text, render, useApp, useInput, useStdout } = await import('ink');
  const { useMemo, useState } = React;

  function App() {
    const app = useApp();
    const { stdout } = useStdout();
    const skills = useMemo(() => listSkills(), []);
    const initialPolicies = useMemo(() => {
      const manifest = loadManifest();
      return Object.fromEntries(Object.entries(manifest.skills).map(([name, entry]) => [name, entry.policy]));
    }, []);
    const [policies, setPolicies] = useState(initialPolicies);
    const [filter, setFilter] = useState('');
    const [cursor, setCursor] = useState(0);
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const rows = buildRows(skills, policies, filter);
    const visibleHeight = Math.max(8, (stdout?.rows || 30) - 8);
    const safeCursor = rows.length === 0 ? 0 : Math.min(cursor, rows.length - 1);
    const start = Math.max(0, Math.min(safeCursor - Math.floor(visibleHeight / 2), Math.max(0, rows.length - visibleHeight)));
    const visibleRows = rows.slice(start, start + visibleHeight);

    useInput((input, key) => {
      if (saving) return;
      if (key.escape || (key.ctrl && input === 'c') || input === 'q') {
        app.exit();
        return;
      }
      if (key.return) {
        setSaving(true);
        try {
          const manifest = saveManifestFromPolicies(policies);
          const results = applyManifest(manifest);
          const failed = results.filter((result) => !result.ok).length;
          setMessage(failed ? `Saved, but ${failed} apply step(s) failed. Run skill-policy apply for details.` : 'Saved and applied.');
          setTimeout(() => app.exit(), failed ? 2500 : 900);
        } catch (error) {
          setMessage(error.message);
          setSaving(false);
        }
        return;
      }
      if (key.upArrow) {
        setCursor(Math.max(0, safeCursor - 1));
        return;
      }
      if (key.downArrow) {
        setCursor(Math.min(Math.max(0, rows.length - 1), safeCursor + 1));
        return;
      }
      if (key.pageUp) {
        setCursor(Math.max(0, safeCursor - visibleHeight));
        return;
      }
      if (key.pageDown) {
        setCursor(Math.min(Math.max(0, rows.length - 1), safeCursor + visibleHeight));
        return;
      }
      if (input === ' ') {
        const row = rows[safeCursor];
        if (!row) return;
        setPolicies((current) => {
          const next = { ...current };
          const policy = cyclePolicy(next[row.name] || 'unset');
          if (policy === 'unset') delete next[row.name];
          else next[row.name] = policy;
          return next;
        });
        return;
      }
      if (key.backspace || key.delete) {
        setFilter((value) => value.slice(0, -1));
        setCursor(0);
        return;
      }
      if (input && !key.ctrl && !key.meta && input >= ' ' && input !== ' ') {
        setFilter((value) => value + input);
        setCursor(0);
      }
    });

    return React.createElement(Box, { flexDirection: 'column' },
      React.createElement(Text, { bold: true }, 'skill-policy'),
      React.createElement(Text, null, 'Type to filter · ↑/↓ move · Space toggle unset→user-only→default · Enter save+apply · q/Esc exit'),
      React.createElement(Text, null, `Filter: ${filter || '∅'}  (${rows.length}/${skills.length})`),
      React.createElement(Text, null, ''),
      rows.length === 0
        ? React.createElement(Text, { color: 'yellow' }, 'No matching skills')
        : visibleRows.map((row, index) => {
            const selected = start + index === safeCursor;
            const policyColor = row.desired === 'user-only' ? 'green' : row.desired === 'default' ? 'cyan' : 'white';
            return React.createElement(Text, { key: row.name },
              selected ? '› ' : '  ',
              row.desired === 'unset'
                ? React.createElement(React.Fragment, null,
                    React.createElement(Text, { color: policyColor }, 'unset'.padEnd(5)),
                    React.createElement(Text, { dimColor: true }, ` (${row.actual})`.padEnd(12))
                  )
                : React.createElement(Text, { color: policyColor }, row.desired.padEnd(17)),
              ` ${row.source.padEnd(8)} ${row.name}`
            );
          }),
      React.createElement(Text, null, ''),
      message ? React.createElement(Text, { color: saving ? 'green' : 'red' }, message) : null
    );
  }

  render(React.createElement(App));
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (rest.length > 0) throw new Error(`Unexpected arguments: ${rest.join(' ')}`);
  if (!command) {
    await runWizard();
    return;
  }
  if (command === 'apply') {
    printApplyResults(applyManifest());
    return;
  }
  if (command === 'list') {
    printList();
    return;
  }
  if (command === '-h' || command === '--help' || command === 'help') {
    console.log('Usage: skill-policy [apply|list]');
    return;
  }
  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(`skill-policy: ${error.message}`);
  process.exit(1);
});
