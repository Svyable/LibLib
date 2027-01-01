// SPDX-License-Identifier: 0BSD
import assert from 'node:assert/strict'
import test from 'node:test'
import {inventory, render, pin} from './openai-math.mjs'

function fixture() {
  const files = {'formalization.yaml':'review:\n  status: unchecked\n'}
  for (const k of [388, 389, 390, 391]) {
    const id = 'Example' + k
    const name = 'OAI.example' + k
    const dir = 'ComparatorChallenges/' + id
    files['docs/' + k + '.md'] = '| Title | [Example.lean](../' + dir + '.lean#L1) |'
    files[dir + '.lean'] = 'theorem example' + k + ' : 1 = 1 := by'
    files[dir + '.json'] = JSON.stringify({challenge_module:'ComparatorChallenges.' + id,
      theorem_names:[name], solution_module:'OAI.Entry' + k, enable_nanoda:k !== 388,
      permitted_axioms:['Quot.sound','Classical.choice','propext']})
    files['OAI/Entry' + k + '.lean'] = 'public import OAI.Source' + k
    files['OAI/Source' + k + '.lean'] = '\ntheorem example' + k + ' : 1 = 1 := rfl'
    files['formalization.yaml'] += '    - comparator_config: ' + dir + '.json\n' +
      '      declaration: ' + name + '\n      file: OAI/Source' + k + '.lean\n'
  }
  return files
}

test('single-line statement, re-export, flags, and pinned URLs', () => {
  const files = fixture()
  const rows = inventory(p => files[p])
  assert.equal(rows.length, 4)
  assert.equal(rows.filter(r => r.nanoda).length, 3)
  const md = render(rows, pin)
  assert.ok(md.includes(pin + '/lean/OAI/Source388.lean#L2'))
  assert.ok(md.includes('Example388.lean#L1)'))
  assert.ok(md.includes('**unchecked**'))
})

test('reject ambiguous declarations, a missing import, and stale review metadata', () => {
  const f = fixture()
  const reject = (path, value, error) =>
    assert.throws(() => inventory(p => p === path ? value : f[p]), error)
  reject('OAI/Source388.lean', f['OAI/Source388.lean'].repeat(2), /source declarations/)
  reject('OAI/Entry388.lean', 'import SomethingElse', /import chain/)
  reject('formalization.yaml', f['formalization.yaml'].replace('unchecked', 'other'), /metadata/)
  reject('docs/389.md', f['docs/389.md'].replace('L1', 'L999'), /Bad range/)
  reject('formalization.yaml', f['formalization.yaml'].repeat(2), /one manifest entry/)
})
