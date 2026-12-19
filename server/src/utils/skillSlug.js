const ALIAS_MAP = new Map([
  ['react', 'react'],
  ['reactjs', 'react'],
  ['react-js', 'react'],
  ['node', 'nodejs'],
  ['nodejs', 'nodejs'],
  ['node-js', 'nodejs'],
  ['cpp', 'cpp'],
  ['cplusplus', 'cpp'],
  ['csharp', 'csharp'],
  ['javascript', 'javascript'],
  ['js', 'javascript'],
  ['typescript', 'typescript'],
  ['ts', 'typescript'],
  ['mongodb', 'mongodb'],
  ['mongo', 'mongodb'],
  ['mongo-db', 'mongodb'],
  ['expressjs', 'express'],
  ['express-js', 'express'],
  ['ml', 'machine-learning'],
]);

function normalizeSkillSlug(raw) {
  if (typeof raw !== 'string') {
    return '';
  }

  let value = raw
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!value) {
    return '';
  }

  value = value.replace(/c\+\+/g, ' cpp ').replace(/c#/g, ' csharp ');
  value = value.replace(/&/g, ' and ');
  value = value.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  return ALIAS_MAP.get(value) || value;
}

function cleanSkillName(name) {
  return name.trim().replace(/\s+/g, ' ');
}

module.exports = { normalizeSkillSlug, cleanSkillName };
