// Resolves minified frames against the live deploy's source maps. Old chunks
// 404 after a deploy, so resolve before the next one.
// Usage: node resolve-stack.mjs <chunk URL> <line:col> [<line:col> …]
// e.g. node resolve-stack.mjs https://douzepoints.app/_next/static/chunks/80346dbb7ac5f0a1.js 9:42323
import { frontendRequire } from './lib.mjs';

const [chunkUrl, ...positions] = process.argv.slice(2);

if (!chunkUrl || !positions.length) {
  console.error('Usage: node resolve-stack.mjs <chunk URL> <line:col> …');
  process.exit(1);
}

const url = chunkUrl.replace(/\?.*$/, '');
const chunk = await fetch(url);

if (!chunk.ok) {
  console.error(`${url}: ${chunk.status} (deployed since the crash?)`);
  process.exit(1);
}

// Each chunk names its own map (a different hash).
const mapName = (await chunk.text()).match(/sourceMappingURL=(\S+)\s*$/)?.[1];

if (!mapName) {
  console.error('No sourceMappingURL in the chunk.');
  process.exit(1);
}

const map = await (await fetch(new URL(mapName, url))).json();
const { SourceMapConsumer } = frontendRequire('source-map');
const consumer = await new SourceMapConsumer(map);

for (const position of positions) {
  const [line, column] = position.split(':').map(Number);
  const original = consumer.originalPositionFor({ line, column: column - 1 });

  console.log(
    `${position} → ${original.source?.replace(/^.*\[project\]\//, '')}:${
      original.line
    }:${original.column} ${original.name ?? ''}`,
  );

  const source =
    original.source && consumer.sourceContentFor(original.source, true);

  if (source) {
    source
      .split('\n')
      .slice(Math.max(0, original.line - 3), original.line + 2)
      .forEach((text, index) =>
        console.log(`   ${Math.max(1, original.line - 2) + index}: ${text}`),
      );
  }
}
consumer.destroy?.();
