const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('reader shares startup, serializes jobs, retries and releases the idle engine', async () => {
  let started = 0, stopped = 0, busy = false, timeout;
  const context = {
    window: { addEventListener() {} },
    document: { baseURI: 'http://localhost/', createElement: () => ({
      getContext: () => ({ fillRect() {} }),
    }) },
    URL, setTimeout(fn) { timeout = fn; }, clearTimeout() { timeout = undefined; },
    registerReader() {},
    fake: { default: { async createWorker() {
      started++;
      return {
        async recognize(text) {
          assert.equal(busy, false);
          busy = true;
          await Promise.resolve();
          busy = false;
          if (!text) throw Error('bad input');
          return { data: { text } };
        },
        terminate() { stopped++; },
      };
    } } },
  };
  const source = fs.readFileSync(__dirname + '/reader.js', 'utf8')
    .replace(/^import .*;/, '').replace('import(asset(name))', 'Promise.resolve(fake)');
  vm.runInNewContext(source, context);
  assert.equal(context.canvasFor(900, 1300).scale, 1);
  assert.ok(context.canvasFor(4032, 3024).canvas.width <= 1920);
  const read = text => context.recognize(text, () => {});
  await context.prepare();
  assert.deepEqual(await Promise.all([read('a'), read('b')]), ['a', 'b']);
  assert.equal(started, 1);
  await assert.rejects(read(''), /bad input/);
  assert.equal(await read('c'), 'c');
  assert.equal(started, 2);
  timeout();
  await Promise.resolve();
  assert.equal(stopped, 2);
});
