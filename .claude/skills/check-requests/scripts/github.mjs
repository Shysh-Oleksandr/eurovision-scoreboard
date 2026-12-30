// Compares the GitHub issues and discussions with .scratch/user-requests/, read-only.
//   node github.mjs          what's new since "GitHub read up to", and doc problems
//   node github.mjs --full   the same, with whole texts
import { execFileSync } from 'child_process';
import fs from 'fs';

import {
  ARCHIVE,
  discussionNumbers,
  extraVotes,
  issueNumbers,
  people,
  readTables,
  REQUESTS,
} from './doc.mjs';

const REPO = 'Shysh-Oleksandr/eurovision-scoreboard';
const OWNERS = ['Shysh-Oleksandr', 'oleksandr-shysh'];
const BODY_LIMIT = process.argv.includes('--full') ? Infinity : 1500;

const doc = fs.readFileSync(REQUESTS, 'utf8');
const archive = fs.readFileSync(ARCHIVE, 'utf8');
const rows = readTables(doc);

const readUpTo = doc.match(
  /\*\*GitHub read up to:\*\* (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC/,
);

if (!readUpTo) throw new Error('No "GitHub read up to" line in requests.md');
const since = `${readUpTo[1]}T${readUpTo[2]}:00Z`;
const startedAt = new Date().toISOString();

const gh = (...args) =>
  JSON.parse(
    execFileSync('gh', ['api', '--paginate', '--slurp', ...args], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    }),
  );
const api = (path) => gh(path).flat();
const [repoOwner, repoName] = REPO.split('/');
/** Discussions exist only in GraphQL. `fields` pages with `$endCursor`. */
const graphql = (fields) =>
  gh(
    'graphql',
    '-f',
    `query=query($endCursor: String) {
      repository(owner: "${repoOwner}", name: "${repoName}") { ${fields} }
    }`,
  ).map((page) => page.data.repository);

const issues = api(`repos/${REPO}/issues?state=all&per_page=100`).filter(
  (issue) => !issue.pull_request,
);
const byNumber = new Map(issues.map((issue) => [issue.number, issue]));
const comments = api(
  `repos/${REPO}/issues/comments?since=${since}&per_page=100`,
).filter(
  (comment) =>
    comment.html_url.includes('/issues/') &&
    comment.created_at > since &&
    !OWNERS.includes(comment.user?.login),
);

const discussions = graphql(`
  discussions(first: 100, after: $endCursor) {
    pageInfo { hasNextPage endCursor }
    nodes {
      number title body url closed createdAt updatedAt upvoteCount
      author { login }
    }
  }
`).flatMap((page) => page.discussions.nodes);
const discussionByNumber = new Map(discussions.map((d) => [d.number, d]));
// Comments and replies in one list. A reply also bumps its discussion's
// updatedAt, so the quiet ones are skipped.
const discussionPosts = discussions
  .filter(({ updatedAt }) => updatedAt > since)
  .flatMap((discussion) =>
    graphql(`
      discussion(number: ${discussion.number}) {
        comments(first: 100, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            body url createdAt upvoteCount
            author { login }
            replies(last: 50) {
              nodes { body url createdAt author { login } }
            }
          }
        }
      }
    `)
      .flatMap((page) => page.discussion.comments.nodes)
      .flatMap((comment) => [
        { ...comment, discussion },
        ...comment.replies.nodes.map((reply) => ({
          ...reply,
          discussion,
          answers: comment,
        })),
      ]),
  )
  .filter(
    ({ createdAt, author }) =>
      createdAt > since && !OWNERS.includes(author?.login),
  );

// GitHub counts the author's own upvote.
const upvotes = ({ upvoteCount }) => Math.max(0, upvoteCount - 1);
const reactions = ({ reactions: r }) => r.total_count - r['-1'] - r.confused;
const clip = (text) => {
  const body = (text ?? '').replace(/\r/g, '').trim() || '(empty)';

  return body.length > BODY_LIMIT
    ? `${body.slice(0, BODY_LIMIT)}\n… ${
        body.length - BODY_LIMIT
      } more characters`
    : body;
};
const print = (title, lines) =>
  console.log(
    `\n## ${title}: ${lines.length}\n${
      lines.length ? `\n${lines.join('\n')}\n` : ''
    }`,
  );

const requestRows = rows.filter((row) => row.cells.ID);
const replyRows = rows.filter((row) => row.cells.Issue);
const inDoc = new Set(issueNumbers(doc));
const inArchive = new Set(issueNumbers(archive));

console.log(`Since ${since}. This check started at ${startedAt}.`);

print(
  'New issues',
  issues
    // Issues closed before the first pass are in neither file, on purpose.
    .filter(
      ({ number, state, created_at }) =>
        !inDoc.has(number) &&
        !inArchive.has(number) &&
        (state === 'open' || created_at > since),
    )
    .sort((a, b) => a.number - b.number)
    .map(
      (issue) =>
        `### #${issue.number} ${issue.title}\n${
          issue.user.login
        }, ${issue.created_at.slice(0, 10)}, ${issue.state}, ${reactions(
          issue,
        )} reactions, ${issue.comments} comments\n\n${clip(issue.body)}\n`,
    ),
);

print(
  'New comments from fans',
  comments
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((comment) => {
      const number = Number(comment.issue_url.split('/').pop());
      const issue = byNumber.get(number);

      return `### #${number} ${issue?.title} (${issue?.state})\n${
        comment.user.login
      }, ${comment.created_at.slice(0, 10)}\n\n${clip(comment.body)}\n`;
    }),
);

print(
  'New discussions',
  discussions
    .filter(({ createdAt }) => createdAt > since)
    .map(
      (discussion) =>
        `### D${discussion.number} ${discussion.title}\n${
          discussion.author?.login
        }, ${discussion.createdAt.slice(0, 10)}, ${upvotes(
          discussion,
        )} upvotes, ${discussion.url}\n\n${clip(discussion.body)}\n`,
    ),
);

print(
  'New comments in discussions',
  discussionPosts
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(
      (post) =>
        `### D${post.discussion.number} ${post.discussion.title}\n${
          post.author?.login
        }, ${post.createdAt.slice(0, 10)}, ${
          post.answers
            ? `reply to ${post.answers.author?.login}: "${post.answers.body
                .replace(/\s+/g, ' ')
                .slice(0, 160)}"`
            : `${upvotes(post)} upvotes`
        }, ${post.url}\n\n${clip(post.body)}\n`,
    ),
);

const problems = [];
const seen = new Map();
const owner = new Map();
const settled = ['No', 'Shipped'];

for (const { section, line, columns, cells } of rows) {
  if (!columns) problems.push(`line ${line}: wrong number of columns`);
  if (!cells.ID) continue;
  if (seen.has(cells.ID)) {
    problems.push(`${cells.ID} is on lines ${seen.get(cells.ID)} and ${line}`);
  }
  seen.set(cells.ID, line);

  const numbers = issueNumbers(cells.GitHub);

  for (const number of numbers) {
    if (owner.has(number)) {
      problems.push(`#${number} is in ${owner.get(number)} and ${cells.ID}`);
    }
    owner.set(number, cells.ID);
    if (!byNumber.has(number)) problems.push(`#${number} doesn't exist`);
  }
  if ('Votes' in cells) {
    const votes =
      people(cells.People).length +
      extraVotes(cells.People) +
      numbers.reduce(
        (sum, number) =>
          sum +
          1 +
          (byNumber.has(number) ? reactions(byNumber.get(number)) : 0),
        0,
      );

    if (votes !== Number(cells.Votes)) {
      problems.push(`${cells.ID}: Votes is ${cells.Votes}, should be ${votes}`);
    }
  }
  if (
    numbers.length &&
    !settled.includes(section) &&
    numbers.every((number) => byNumber.get(number)?.state === 'closed')
  ) {
    problems.push(`${cells.ID} is open here, but all its issues are closed`);
  }
}

const nextFree = Number(doc.match(/\*\*Next free ID:\*\* R(\d+)/)?.[1]);
const highest = Math.max(
  ...`${doc}\n${archive}`
    .match(/\bR\d+\b/g)
    .filter((id) => id !== `R${nextFree}`)
    .map((id) => Number(id.slice(1))),
);

if (!(nextFree > highest)) {
  problems.push(`Next free ID is R${nextFree}, but R${highest} is taken`);
}

for (const { cells } of replyRows) {
  const [number] = issueNumbers(cells.Issue);
  const state = byNumber.get(number)?.state;

  if (state === 'closed' && cells.Then !== 'stays closed') {
    problems.push(`#${number} is closed, but still in Replies`);
  }
  if (cells.Request.startsWith('R') && !seen.has(cells.Request)) {
    problems.push(`#${number}: ${cells.Request} has no row`);
  }
}

const tracked = new Set([
  ...owner.keys(),
  ...replyRows.flatMap(({ cells }) => issueNumbers(cells.Issue)),
]);

for (const { number, state } of issues) {
  if (
    state === 'open' &&
    !tracked.has(number) &&
    (inDoc.has(number) || inArchive.has(number))
  ) {
    problems.push(`#${number} is open, but has no request and no reply`);
  }
}

const inDocDiscussions = new Set(discussionNumbers(`${doc}\n${archive}`));

for (const number of discussionNumbers(doc)) {
  if (!discussionByNumber.has(number)) {
    problems.push(`D${number} doesn't exist`);
  }
}
for (const { number, closed, createdAt } of discussions) {
  if (!closed && createdAt <= since && !inDocDiscussions.has(number)) {
    problems.push(`D${number} is open, but isn't in the doc`);
  }
}
for (const { cells } of rows) {
  const [number] = discussionNumbers(cells.Discussion);

  if (
    discussionByNumber.get(number)?.closed &&
    cells.Then !== 'stays closed' &&
    'Draft' in cells
  ) {
    problems.push(`D${number} is closed, but still in Replies`);
  }
}

print('Doc problems', problems);
console.log(
  `${issues.filter(({ state }) => state === 'open').length} open issues, ${
    requestRows.length
  } requests, ${replyRows.length} GitHub replies waiting.`,
);
