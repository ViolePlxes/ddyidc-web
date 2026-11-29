import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';

// 上游商品对比页的每次操作（取消对接/同步/改名/隐藏）都先用
// localId + supplierId + upstreamId 回查唯一映射。上游侧行曾经漏带这三个字段，
// 导致点击"取消对接"恒报商品关联已变化。
// 这里对源码做结构断言，防止字段再次被删掉。
const source = await readFile(new URL('../src/apps/admin/views/UpstreamProducts.tsx', import.meta.url), 'utf8');

function block(startAnchor, endAnchor) {
  const start = source.indexOf(startAnchor);
  if (start < 0) return '';
  const end = source.indexOf(endAnchor, start);
  return end < 0 ? '' : source.slice(start, end + endAnchor.length);
}

const upstreamRows = block('const upstreamRows', '\n });');
const localRows = block('const localRows', '\n');
const findLink = block('const findLink', '\n };');

test('upstream comparison rows carry the identity triple the actions look up', () => {
  assert.ok(upstreamRows, 'upstreamRows builder not found');
  for (const field of ['localId:', 'supplierId:', 'upstreamId:']) {
    assert.ok(upstreamRows.includes(field), `upstreamRows must set ${field}; otherwise cancel/sync/rename report 商品关联已变化`);
  }
  assert.ok(upstreamRows.includes('deletable:'), 'upstreamRows must set deletable so a protected mapping offers 隐藏 instead of a refused delete');
});

test('local comparison rows keep the same triple', () => {
  assert.ok(localRows, 'localRows builder not found');
  for (const field of ['localId:', 'supplierId:', 'upstreamId:']) {
    assert.ok(localRows.includes(field), `localRows must keep setting ${field}`);
  }
});

test('mapping lookup normalises ids before comparing', () => {
  assert.ok(findLink, 'findLink not found');
  assert.ok(findLink.includes('String(value??"")'), 'findLink must compare string-normalised ids');
  for (const raw of ['x.productId===p.localId', 'x.supplierId===p.supplierId', 'x.upstreamProductId===p.upstreamId']) {
    assert.ok(!findLink.includes(raw), `raw comparison ${raw} must not come back`);
  }
});

test('a failed lookup explains whether the mapping vanished or is duplicated', () => {
  assert.ok(source.includes('没有唯一的对接记录'), 'missing-mapping message must stay specific');
  assert.ok(source.includes('多条重复对接记录'), 'duplicate-mapping message must stay specific');
  assert.ok(!source.includes('new Error("商品关联已变化'), 'the ambiguous thrown message must not be reintroduced');
});
