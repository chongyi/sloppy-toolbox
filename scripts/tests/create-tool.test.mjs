import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'
import { readTool, registry } from '../../packages/plugin-build-kit/src/registry.mjs'
import { createTool } from '../create-tool.mjs'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'sloppy-create-tool-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

test('CLI creates a bilingual single-page package discoverable by the build kit', async t => {
  const root = await fixture(t)
  await mkdir(join(root, 'scripts'))
  const cli = join(root, 'scripts/create-tool.mjs')
  await copyFile(new URL('../create-tool.mjs', import.meta.url), cli)
  await promisify(execFile)(process.execPath, [cli, 'json-viewer', '--zh', 'JSON 查看器', '--en', 'JSON "Viewer"'])

  const directory = join(root, 'tools/json-viewer')
  const { manifest, base } = readTool(directory)
  assert.equal(base, '/plugins/json-viewer/1.0.0/')
  assert.equal(JSON.parse(await readFile(join(directory, 'tool.json'), 'utf8')).apiVersion, 1)
  assert.deepEqual(manifest.name, { 'zh-CN': 'JSON 查看器', en: 'JSON "Viewer"' })
  assert.deepEqual(manifest.category, [])
  assert.equal(manifest.pages, undefined)
  assert.deepEqual((await readdir(directory)).sort(), ['package.json', 'src', 'tool.json', 'vite.config.ts'])
  assert.deepEqual((await readdir(join(directory, 'src'))).sort(), ['lang', 'plugin.tsx'])
  const lang = join(directory, 'src/lang')
  assert.deepEqual((await readdir(lang)).sort(), ['en.ts', 'index.ts', 'zh-cn.ts'])
  const registration = await readFile(join(lang, 'index.ts'), 'utf8')
  assert.match(registration, /import zhCN from '\.\/zh-cn'/)
  assert.match(registration, /import en from '\.\/en'/)
  const metadata = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'))
  assert.equal(metadata.name, '@sloppy/tool-json-viewer')
  assert.equal(metadata.version, manifest.version)
  assert.equal(metadata.scripts.build, 'vite build')
  const page = await readFile(join(directory, 'src/plugin.tsx'), 'utf8')
  assert.match(page, /import \{ useI18n \} from '\.\/lang'/)
  assert.match(page, /title=\{tool\.name\[locale\]\}/)
  assert.match(page, /export default defineTool\(Page\)/)
})

test('registration defaults to API v1 independently of the tool release version', async t => {
  const directory = await fixture(t)
  const file = join(directory, 'tool.json')
  const manifest = { id: 'unit-converter', version: '1.7.2' }
  await writeFile(file, JSON.stringify(manifest))
  const [entry] = registry([readTool(directory)]).tools
  assert.equal(entry.apiVersion, 1)
  assert.equal(entry.version, manifest.version)
  assert.equal(entry.entry, '/plugins/unit-converter/1.7.2/remoteEntry.js')

  for (const apiVersion of [99, null, '1']) {
    await writeFile(file, JSON.stringify({ ...manifest, apiVersion }))
    assert.throws(() => readTool(directory), /Unsupported apiVersion/)
  }
})

test('invalid IDs and existing tools are left untouched', async t => {
  const root = await fixture(t)
  for (const id of ['../escape', 'UPPER', '2nd-tool', 'has--gap']) {
    await assert.rejects(createTool(id, { root }), /工具 ID/)
  }
  assert.deepEqual(await readdir(root), [])
  const existing = join(root, 'tools/existing')
  await mkdir(existing, { recursive: true })
  await writeFile(join(existing, 'keep'), 'original')
  await assert.rejects(createTool('existing', { root }), /已存在/)
  assert.deepEqual(await readdir(existing), ['keep'])
  assert.equal(await readFile(join(existing, 'keep'), 'utf8'), 'original')
})

test('concurrent attempts publish one package and default names are generated from its ID', async t => {
  const root = await fixture(t)
  const results = await Promise.allSettled([
    createTool('unit-converter', { root }),
    createTool('unit-converter', { root }),
  ])
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1)
  assert.equal(results.filter(result => result.status === 'rejected').length, 1)
  const { manifest } = readTool(join(root, 'tools/unit-converter'))
  assert.deepEqual(manifest.name, { 'zh-CN': 'Unit Converter', en: 'Unit Converter' })
})
