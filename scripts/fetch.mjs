import fs from 'node:fs';

const DIR = 'src/content/editions';
const TIME_ZONE = 'Asia/Kolkata'; // change to your time zone

// Edit this list to change what your paper covers
const TOPICS = [
  { name: 'Claude', query: 'Claude', minPoints: 20, max: 5 },
  { name: 'AI', query: 'AI', minPoints: 50, max: 5 },
  { name: 'System design', query: 'database', minPoints: 20, max: 3 },
  { name: 'System design', query: 'distributed system', minPoints: 20, max: 3 },
  { name: 'System design', query: 'Postgres', minPoints: 20, max: 3 },
];

const today = new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE }); // YYYY-MM-DD
const since = Math.floor(Date.now() / 1000) - 7 * 24 * 60 * 60;

// Remember links from earlier editions so stories don't repeat
fs.mkdirSync(DIR, { recursive: true });
const seen = new Set();
for (const file of fs.readdirSync(DIR)) {
  if (!file.endsWith('.json') || file === `${today}.json`) continue;
  const edition = JSON.parse(fs.readFileSync(`${DIR}/${file}`, 'utf8'));
  edition.stories.forEach((story) => seen.add(story.url));
}

// Read the summary and preview image that a page publishes about itself
function decode(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return text.replace(/&(#x?[0-9a-f]+|\w+);/gi, (match, code) => {
    if (code[0] !== '#') return named[code.toLowerCase()] ?? match;
    const number = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return number <= 0x10ffff ? String.fromCodePoint(number) : match;
  });
}

function meta(html, name) {
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    if (!new RegExp(`(property|name)=["']${name}["']`, 'i').test(tag)) continue;
    const content = tag.match(/content=("([^"]*)"|'([^']*)')/i);
    if (content) return decode(content[2] ?? content[3]).trim();
  }
}

async function preview(url) {
  if (url.startsWith('https://news.ycombinator.com')) return {};
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok || !res.headers.get('content-type')?.includes('text/html')) return {};
    const html = await res.text();
    const summary = meta(html, 'og:description') || meta(html, 'description');
    const image = meta(html, 'og:image');
    return {
      summary: summary ? (summary.length > 280 ? `${summary.slice(0, 277)}...` : summary) : undefined,
      image: image ? new URL(image, res.url).href : undefined,
    };
  } catch {
    return {}; // a slow or blocked site just gets no preview
  }
}

const stories = [];
for (const topic of TOPICS) {
  const params = new URLSearchParams({
    query: topic.query,
    tags: 'story',
    restrictSearchableAttributes: 'title',
    numericFilters: `created_at_i>${since},points>${topic.minPoints}`,
    hitsPerPage: '30',
    queryType: 'prefixNone', // match whole words only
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
      section: topic.name,
      points: hit.points,
      comments: `https://news.ycombinator.com/item?id=${hit.objectID}`,
      ...(await preview(url)),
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
