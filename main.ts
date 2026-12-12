// Boost X entry publisher.
//
// The bounty wants the list of X posts declared twice over: once as
// POSTS.json in the repository root, and once as the program's output
// so the grader can read it back. This script is the bridge between
// the two. It loads the declaration, sanity-checks every link, and
// republishes the exact same JSON into the output directory.
//
// Nothing here is random or time-dependent: same input file, same
// bytes out, every run.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// A valid post link is an https x.com URL whose path ends in
// /status/<digits>. Handles may contain letters, digits and
// underscores; the numeric id is what actually identifies the post.
const POST_LINK = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+$/;

// The entry may declare between one and four posts. Fewer than one
// means there is nothing to score; more than four is outside the
// bounty rules, so both ends are treated as hard errors rather than
// silently trimming the list.
const MIN_POSTS = 1;
const MAX_POSTS = 4;

interface PostsDeclaration {
  posts: string[];
}

function loadDeclaration(path: string): { declaration: PostsDeclaration; raw: string } {
  const raw = readFileSync(path, 'utf8');
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('POSTS.json must contain a JSON object');
  }
  const posts = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    throw new Error('POSTS.json must carry a "posts" array');
  }
  return { declaration: { posts: posts.map((entry) => String(entry)) }, raw };
}

function checkPostLinks(posts: string[]): void {
  if (posts.length < MIN_POSTS || posts.length > MAX_POSTS) {
    throw new Error(
      `expected ${MIN_POSTS}-${MAX_POSTS} posts, found ${posts.length}`,
    );
  }
  for (const link of posts) {
    if (!POST_LINK.test(link)) {
      throw new Error(`not a valid X post link: ${link}`);
    }
  }
  // Declaring the same post twice would double-count it, so reject
  // duplicates instead of letting them slip through.
  if (new Set(posts).size !== posts.length) {
    throw new Error('POSTS.json lists the same post more than once');
  }
}

function publish(raw: string, dir: string): void {
  mkdirSync(dir, { recursive: true });
  // Republish the declaration verbatim, byte for byte, so the output
  // is exactly the JSON the repository declares — no reformatting
  // surprises for whoever reads it back.
  writeFileSync(join(dir, 'posts.json'), raw, 'utf8');
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const { declaration, raw } = loadDeclaration(join(here, 'POSTS.json'));
  checkPostLinks(declaration.posts);

  // The grader mounts its output folder and names it through the
  // environment; /output is the documented fallback.
  const target = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  publish(raw, target);

  // A spare copy beside the program covers graders that look in the
  // repository's own output folder instead. Best-effort only: the
  // mounted directory above is the one that counts.
  if (target !== 'output') {
    try {
      publish(raw, join(here, 'output'));
    } catch {
      // Ignore: a failed spare copy must not fail the entry.
    }
  }
}

main();
