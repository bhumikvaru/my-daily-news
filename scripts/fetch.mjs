import fs from 'node:fs';
const DIR = 'src/content/editions';
const TIME_ZONE = 'Asia/Kolkata';

// Edit this list to change what your paper covers
const TOPICS = [
  { name: 'Claude', query: 'Claude', minPoints: 20, max: 5 },
  { name: 'AI', query: 'AI', minPoints: 50, max: 5 },
  { name: 'System design', query: 'database', minPoints: 20, max: 3 },
  { name: 'System design', query: 'distributed system', minPoints: 20, max: 3 },
  { name: 'System design', query: 'Postgres', minPoints: 20, max: 3 },
];

const today = new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE }); // YYYY-MM-DD
const since = Math.floor(Date.now() / 1000) - 7 * 24 * 60 * 60; // last 7 days

fs.mkdirSync(DIR, { recursive: true });
const seen = new Set();
for (const file of fs.readdirSync(DIR)) {
  if (!file.endsWith('.json') || file === `${today}.json`) continue;
  const edition = JSON.parse(fs.readFileSync(`${DIR}/${file}`, 'utf8'));
  edition.stories.forEach((story) => seen.add(story.url));
}


const stories = [];

for (const topic of TOPICS) {
  const params = new URLSearchParams({
    query: topic.query,
    tags: 'story',
    restrictSearchableAttributes: 'title',
    numericFilters: `created_at_i>${since},points>${topic.minPoints}`,
    hitsPerPage: '30',
    queryType: 'prefixNone', 
    typoTolerance: 'false',
  });
  const res = await fetch(`https://hn.algolia.com/api/v1/search?${params}`);
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
  const { hits } = await res.json();

  let added = 0;
  for (const hit of hits.sort((a, b) => b.points - a.points)) {
    const url = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
    if (added >= topic.max || seen.has(url)) continue;
    seen.add(url);
    stories.push({
      title: hit.title,
      url,
      why_read: `${topic.name} · ${hit.points} points on Hacker News`,
    });
    added++;
  }
}

if (stories.length === 0) {
  console.log('No new stories today');
} else {
  fs.writeFileSync(`${DIR}/${today}.json`, JSON.stringify({ date: today, stories }, null, 2) + '\n');
  console.log(`Saved ${stories.length} stories to ${DIR}/${today}.json`);
}