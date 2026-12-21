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
  { name: 'Security', query: 'vulnerability', minPoints: 50, max: 3 },
  { name: 'Security', query: 'supply chain', minPoints: 30, max: 2 },
  { name: 'Harness', query: 'harness', minPoints: 20, max: 3 },
  { name: 'Harness', query: 'coding agent', minPoints: 20, max: 3 },
  { name: 'Dev experience', query: 'developer tools', minPoints: 20, max: 2 },
  { name: 'Dev experience', query: 'developer experience', minPoints: 10, max: 2 },
];

// RSS/Atom feeds: add or remove lines here
const FEEDS = [
  { name: 'Claude', url: 'https://medium.com/feed/tag/claude-ai', max: 3 },
  { name: 'AI', url: 'https://simonwillison.net/atom/everything/', max: 3 },
  { name: 'Claude', url: 'https://www.reddit.com/r/ClaudeAI+ClaudeCode/top/.rss?t=day', max: 3 },
  { name: 'AI', url: 'https://www.reddit.com/r/LocalLLaMA/top/.rss?t=day', max: 3 },
  { name: 'System design', url: 'https://medium.com/feed/tag/system-design', max: 3 },
  { name: 'System design', url: 'https://blog.bytebytego.com/feed', max: 3 },
  { name: 'System design', url: 'https://netflixtechblog.com/feed', max: 2 },
  { name: 'System design', url: 'https://lobste.rs/t/distributed.rss', max: 3 },
  { name: 'Security', url: 'https://portswigger.net/research/rss', max: 2 },
  { name: 'Security', url: 'https://github.blog/security/feed/', max: 2 },
  { name: 'Security', url: 'https://medium.com/feed/tag/application-security', max: 2 },
  { name: 'Harness', url: 'https://medium.com/feed/tag/agent-harness', max: 3 },
  { name: 'Dev experience', url: 'https://github.blog/developer-skills/feed/', max: 2 },
  { name: 'Dev experience', url: 'https://newsletter.pragmaticengineer.com/feed', max: 2 },
  { name: 'Dev experience', url: 'https://martinfowler.com/feed.atom', max: 2 },
  { name: 'Dev experience', url: 'https://medium.com/feed/tag/developer-experience', max: 2 },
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

// A small reader for the two common feed formats, RSS (<item>) and Atom (<entry>)
function field(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? match[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '').trim() : '';
}

function plainText(html) {
  return decode(decode(html).replace(/<[^>]*>/g, ' '))
    .replace(/Continue reading on .*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function readFeed(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': 'my-paper-reader/1.0' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  const xml = await res.text();
  const items = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) ?? [];
  return items.map((item) => {
    const atomLink = item.match(/<link[^>]*rel=["']alternate["'][^>]*>/) ?? item.match(/<link[^>]*href=[^>]*>/);
    const link = decode(field(item, 'link') || atomLink?.[0].match(/href=["']([^"']+)["']/)?.[1] || '');
    return {
      title: plainText(field(item, 'title')),
      url: link.replace(/\?source=rss.*$/, ''), // Medium adds tracking to links
      date: Date.parse(field(item, 'pubDate') || field(item, 'published') || field(item, 'updated')),
      summary: plainText(field(item, 'description') || field(item, 'summary') || field(item, 'content')),
    };
  });
}

const ENGLISH_WORDS = new Set(
  'a in the of and to is are for with on that this how why you your it be an from can we what when not by at as or but has have its our more about into'.split(' '),
);

const FOREIGN_WORDS = new Set(
  'el la los las del que y es para con por una un como más le les des est et pour dans avec une sur qui der das und ist für nicht ein eine zu von auf não uma com em dos il che di della per sono yang dan untuk dengan ini itu dari và của là các một những không ve bir için bu het een voor niet jest nie się'.split(' '),
);

function isEnglish(title, summary = '') {
  const text = `${title} ${summary}`;
  const letters = text.match(/\p{Letter}/gu) ?? [];
  const latin = text.match(/\p{Script=Latin}/gu) ?? [];
  if (letters.length && latin.length / letters.length < 0.9) return false;

  // Technical English often has few common words, so only reject clear signs of another language
  const words = text.toLowerCase().match(/\p{Letter}+/gu) ?? [];
  const english = words.filter((word) => ENGLISH_WORDS.has(word)).length;
  const foreign = words.filter((word) => FOREIGN_WORDS.has(word)).length;
  return foreign < 2 || foreign <= english;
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
  let hits = [];
  try {
    const res = await fetch(`https://hn.algolia.com/api/v1/search?${params}`);
    if (!res.ok) throw new Error(`status ${res.status}`);
    ({ hits } = await res.json());
  } catch (error) {
    console.warn(`Skipped Hacker News "${topic.query}": ${error.message}`);
  }

  let added = 0;
  for (const hit of hits.sort((a, b) => b.points - a.points)) {
    const url = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
    if (added >= topic.max || seen.has(url)) continue;
    seen.add(url);
    const page = await preview(url);
    if (!isEnglish(hit.title, page.summary)) continue;
    stories.push({
      title: hit.title,
      url,
      why_read: `${topic.name} · ${hit.points} points on Hacker News`,
      section: topic.name,
      points: hit.points,
      rank: added,
      comments: `https://news.ycombinator.com/item?id=${hit.objectID}`,
      ...page,
    });
    added++;
  }
}

for (const feed of FEEDS) {
  let items = [];
  try {
    items = await readFeed(feed.url);
  } catch (error) {
    console.warn(`Skipped ${feed.url}: ${error.message}`);
  }

  let added = 0;
  for (const item of items) {
    if (added >= feed.max) break;
    const recent = item.date > since * 1000;
    if (!recent || !item.title || !item.url.startsWith('https://') || seen.has(item.url)) continue;
    seen.add(item.url);
    const isReddit = item.url.startsWith('https://www.reddit.com');
    const page = isReddit ? {} : await preview(item.url);
    const feedSummary = isReddit || !item.summary ? undefined
      : item.summary.length > 280 ? `${item.summary.slice(0, 277)}...` : item.summary;
    const summary = page.summary ?? feedSummary;
    if (!isEnglish(item.title, summary)) continue;
    stories.push({
      title: item.title,
      url: item.url,
      why_read: `${feed.name} · from ${new URL(item.url).hostname.replace(/^www\./, '')}`,
      section: feed.name,
      rank: added,
      image: page.image,
      summary,
    });
    added++;
  }
  console.log(`${added} from ${feed.url}`);
}

if (stories.length === 0) {
  console.log('No new stories today');
} else {
  fs.writeFileSync(`${DIR}/${today}.json`, JSON.stringify({ date: today, stories }, null, 2) + '\n');
  console.log(`Saved ${stories.length} stories to ${DIR}/${today}.json`);
}
