import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { glider, balloon, beacon } from '../src/models.js';

for (const [factory, span, height, length] of [
  [glider, 12, 1.746, 7.028],
  [balloon, 7.42, 12, 7.42],
  [beacon, 11.58, 14, 9.6],
]) {
  test(factory.name + ' creates one vertex-painted, deterministic non-degenerate mesh', () => {
    const base = factory(),
      second = factory();
    assert.ok(base.isGroup && base !== second);
    assert.equal(base.children.length, 1);
    const child = base.children[0],
      g = child.geometry;
    assert.ok(child.isMesh && child.material.vertexColors);
    const attrs = g.attributes,
      refs = second.children[0].geometry.attributes;
    assert.equal(attrs.normal.count, attrs.position.count);
    assert.equal(attrs.color.count, attrs.position.count);
    for (const name of ['position', 'normal', 'color']) {
      assert.ok(attrs[name].array.every(Number.isFinite));
      assert.deepEqual(attrs[name].array, refs[name].array);
    }
    for (let i = 0; i < attrs.normal.count; i += 3) {
      const n = attrs.normal;
      assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.999);
    }
    const b = g.boundingBox,
      size = b.max.clone().sub(b.min).toArray();
    [span, height, length].forEach((v, i) =>
      assert.ok(Math.abs(size[i] - v) < 0.035, JSON.stringify(size))
    );
    if (factory !== glider) assert.ok(Math.abs(b.min.y) < 0.00001);
  });
}
for (const f of [balloon])
  test(f.name + ' tint changes only paint', () => {
    const a = f(0xdd5417).children[0].geometry.attributes,
      b = f(0x20aed9).children[0].geometry.attributes;
    assert.deepEqual(a.position.array, b.position.array);
    assert.notDeepEqual(a.color.array, b.color.array);
  });
