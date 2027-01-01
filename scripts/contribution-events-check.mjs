// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectActivity} from './contribution-events.mjs';
import {activityRows} from '../docs/contribution-events/timeline.mjs';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const archive=json('docs/contribution-events/sample-2026-12-30.json'),projection=json('docs/contribution-events/sample-projection.json'),graph=json('docs/contribution-graph/pilot.json');
assert.deepEqual(projectActivity(archive),projection);
assert.equal(projection.events.length,24);
assert.equal(projection.watermark,null);
assert.equal(projection.latestRun.complete,false);
assert.equal(activityRows(129682319,projection,graph).live.length,4);
assert.equal(activityRows(98733450,projection,graph).live.length,0);
assert.equal(activityRows(1121490,projection,graph).live.length,5);
assert.equal(activityRows(999999999999,projection,graph).audited.length,0);
console.log('Real partial snapshot, projection and numeric actor activity reconciliation passed');
