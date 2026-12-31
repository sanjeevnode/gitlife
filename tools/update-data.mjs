// Reads public GitHub data and writes site/data.js and site/about.js.
//
// Privacy: it asks GitHub only for PUBLIC repositories, so the name of a private one never reaches this
// script, its log or the site. Private work is one number per year, which GitHub counts itself.
// Run it with a token in GITHUB_TOKEN: node tools/update-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const LOGIN = 'sanjeevnode';
const FIRST_YEAR = 2022;
const SKIP = new Set(['testststs', 'vs-code-profile', 'sanjeevnode', 'gitlife']); // public, but they say nothing about the work
const SITE = new URL('../site/', import.meta.url);

const token = process.env.GITHUB_TOKEN;
assert(token, 'GITHUB_TOKEN is missing');

async function ask(query, variables = {}, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'gitlife' },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(30000),
      });
      const body = await res.json();
      if (!res.ok || body.errors) throw new Error(body.errors?.[0]?.message || `GitHub answered ${res.status}`);
      return body.data;
    } catch (error) {
      if (i === tries) throw error;
      await new Promise((done) => setTimeout(done, 2000 * 2 ** i));
    }
  }
}

const now = new Date();
const today = now.toISOString().slice(0, 10);

/* 1. Contributions per day, and the yearly number of private ones. */
const { user } = await ask('query($login:String!){user(login:$login){id}}', { login: LOGIN });
const years = {}, priv = {}, total = {};
for (let year = FIRST_YEAR; year <= now.getUTCFullYear(); year++) {
  const data = await ask(`query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){
    restrictedContributionsCount contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`,
  { login: LOGIN, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });
  const { restrictedContributionsCount, contributionCalendar: calendar } = data.user.contributionsCollection;
  years[year] = calendar.totalContributions;
  priv[year] = restrictedContributionsCount;
  for (const week of calendar.weeks) for (const day of week.contributionDays) if (day.date.startsWith(year)) total[day.date] = day.contributionCount;
}

/* 2. Public repositories, without forks. */
const repos = [];
for (let after = null; ;) {
  const data = await ask(`query($login:String!,$after:String){user(login:$login){repositories(first:100,after:$after,privacy:PUBLIC,isFork:false,ownerAffiliations:OWNER,orderBy:{field:CREATED_AT,direction:ASC}){
    pageInfo{hasNextPage endCursor} nodes{name isPrivate homepageUrl languages(first:4,orderBy:{field:SIZE,direction:DESC}){nodes{name}}}}}}`, { login: LOGIN, after });
  const page = data.user.repositories;
  repos.push(...page.nodes);
  if (!page.pageInfo.hasNextPage) break;
  after = page.pageInfo.endCursor;
}
assert(repos.length > 0 && repos.every((repo) => repo.isPrivate === false), 'a repository in the list is not public');

/* 3. Own commits on the default branch of each. Only the day is kept, never the hour. */
const projects = [];
for (const repo of repos) {
  if (SKIP.has(repo.name)) continue;
  const by = {};
  let count = 0, added = 0;
  for (let after = null; ;) {
    const data = await ask(`query($owner:String!,$name:String!,$author:ID!,$after:String){repository(owner:$owner,name:$name){defaultBranchRef{target{... on Commit{
      history(first:100,after:$after,author:{id:$author}){pageInfo{hasNextPage endCursor} nodes{authoredDate additions}}}}}}}`, { owner: LOGIN, name: repo.name, author: user.id, after });
    const history = data.repository?.defaultBranchRef?.target?.history;
    if (!history) break;
    for (const commit of history.nodes) {
      const day = commit.authoredDate.slice(0, 10);
      by[day] = (by[day] || 0) + 1;
      count++;
      added += commit.additions;
    }
    if (!history.pageInfo.hasNextPage) break;
    after = history.pageInfo.endCursor;
  }
  if (!count) continue;
  const dates = Object.keys(by).sort(), langs = repo.languages.nodes.map((l) => l.name);
  projects.push({ id: repo.name, lang: langs[0] || 'Other', langs, n: count, add: added, from: dates[0], to: dates.at(-1), live: repo.homepageUrl || '', by });
}
projects.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));

/* 4. One row per day: [date, all contributions, public commits]. */
const publicOn = {};
for (const project of projects) for (const [day, n] of Object.entries(project.by)) publicOn[day] = (publicOn[day] || 0) + n;
const first = Object.keys(total).sort().find((day) => total[day] > 0);
const days = Object.keys(total).filter((day) => day >= first && day <= today).sort()
  .map((day) => [day, Math.max(total[day], publicOn[day] || 0), publicOn[day] || 0]);

/* 5. Check before anything is written. */
const read = (file, name) => new Function(`${readFileSync(new URL(file, SITE), 'utf8')};return ${name};`)();
const old = read('data.js', 'D');
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
assert(sum(years) >= sum(old.years) * 0.8, `far fewer contributions than before: ${sum(years)}, before ${sum(old.years)}`);
assert(sum(priv) >= sum(old.priv) * 0.8, `GitHub gave far fewer private contributions than before: ${sum(priv)}, before ${sum(old.priv)}`);
assert(projects.length >= old.projects.length * 0.8, `far fewer projects than before: ${projects.length}, before ${old.projects.length}`);

const data = JSON.stringify({ updated: today, years, priv, days, projects });
assert(!/T\d\d:\d\d/.test(data), 'a clock time is in the data');

// A project that has become private or was deleted also loses its description.
const known = new Set(projects.map((project) => project.id));
const about = Object.entries(read('about.js', 'ABOUT')).filter(([id]) => known.has(id));

writeFileSync(new URL('data.js', SITE), `const D=${data};\n`);
writeFileSync(new URL('about.js', SITE), `// Facts taken from each project's own README. No entry = show only the name and the numbers.\nconst ABOUT = {\n${about.map(([id, entry]) => `  ${JSON.stringify(id)}: ${JSON.stringify(entry)},`).join('\n')}\n};\n`);
console.log(`${projects.length} public projects, ${days.length} days until ${today}`);
console.log('contributions', years, 'of them private', priv);
