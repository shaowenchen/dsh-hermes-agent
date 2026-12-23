import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, cp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('..', import.meta.url))

test('dsh plugin --profile <name> add installs the local bundle and activates it', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-hermes-home-'))
  const source = join(home, 'plugin-src')
  await cp(repo, source, {
    recursive: true,
    filter: (path) => !path.includes('/.git') && !path.includes('/node_modules'),
  })
  const env = { ...process.env, DSH_HOME: home, HOME: process.env.HOME }
  const run = (args) => execFileSync('dsh', args, { env, encoding: 'utf8', cwd: home })

  const addOut = run(['plugin', '--profile', 'hermes-test', 'add', `file:${source}`])
  assert.match(addOut + '', /dsh-hermes-plugin|Done|Progress/i)

  const profilePkg = JSON.parse(await readFile(join(home, 'profiles', 'hermes-test', 'package.json'), 'utf8'))
  assert.ok(profilePkg.dependencies['dsh-hermes-plugin'], 'dependency recorded in profile package.json')
  assert.ok(profilePkg.dsh.profile.bundles.includes('dsh-hermes-plugin'), 'bundle selected in profile bundles')

  const installed = JSON.parse(await readFile(
    join(home, 'profiles', 'hermes-test', 'node_modules', 'dsh-hermes-plugin', 'package.json'),
    'utf8',
  ))
  assert.equal(installed.name, 'dsh-hermes-plugin')

  const dump = run(['--profile', 'hermes-test', '--dump-config'])
  assert.match(dump, /- id: dsh-hermes-plugin/)
  assert.match(dump, /name: dsh-hermes-plugin/)
})
