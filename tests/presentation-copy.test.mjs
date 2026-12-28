import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const root = new URL('../', import.meta.url)
const json = file => JSON.parse(fs.readFileSync(new URL(file, root), 'utf8'))

test('package display summaries use the bilingual official description', () => {
  const pkg = json('package.json'), en = json('locale/en.json').meta, zh = json('locale/zh.json').meta, ru = json('locale/ru.json').meta
  // npm uses the manifest description; DSH keeps its separate localized copy.
  assert.equal(zh.description, '通过伪装官方客户端协议，无需 API Key 在 DeepSeek Harness 中使用 OpenCode 免费模型。')
  assert.equal(en.description, 'Use free OpenCode models in DeepSeek Harness without an API key by emulating the official client protocol.')
  assert.equal(pkg.description, `${zh.description} | ${en.description}`)
  assert.equal(ru.description, 'Бесплатные модели OpenCode в DeepSeek Harness без API-ключа за счёт имитации протокола официального клиента.')
  assert.doesNotMatch(ru.description, /мост инструментов|аудит|изображен|визуал/i)
  for (const description of [pkg.description, en.description, zh.description]) {
    // The tool bridge and the offline audit were removed in 1.0.0 and must not be advertised.
    assert.doesNotMatch(description, /tool bridge|auditing|工具桥|审计/i)
    assert.doesNotMatch(description, /image|vision|图片|图像|视觉/i)
  }
})
test('real client dictionaries name the tab and pane Context trimming in every locale', () => {
  let spec, dictionaries
  const source = fs.readFileSync(new URL('client.js', root), 'utf8')
  const sandbox = { window: { __ModuleLoader__: { load(value) { spec = value } } }, console: { error() {} } }
  vm.runInNewContext(source, sandbox)
  const mod = spec.factory(name => { assert.equal(name, 'react'); return { createElement() {} } })
  const locale = { register(_ns, value) { dictionaries = value }, bind() { return key => key } }
  mod.apply({ get(name) { return name === 'locale' ? locale : undefined }, slots: { inject() {}, register() {} } })
  assert.equal(dictionaries.zh.tabContext, '上下文精简')
  assert.equal(dictionaries.zh.contextTitle, '上下文精简')
  assert.equal(dictionaries.en.tabContext, 'Context trimming')
  assert.equal(dictionaries.en.contextTitle, 'Context trimming')
  assert.equal(dictionaries.ru.tabContext, 'Сокращение контекста')
  assert.equal(dictionaries.ru.contextTitle, 'Сокращение контекста')
  assert.match(dictionaries.zh.pageIntro, /可选的上下文精简/)
  assert.match(dictionaries.en.pageIntro, /optional context trimming/)
  assert.match(dictionaries.zh.pageIntro, /使用 OpenCode 免费模型（不用安装opencode）/)
  assert.match(dictionaries.en.pageIntro, /free models in DSH \(no OpenCode installation required\)/)
  assert.match(dictionaries.ru.pageIntro, /Бесплатные модели OpenCode в DSH \(без установки OpenCode\)/)
  assert.match(dictionaries.ru.pageIntro, /сокращение рассуждений завершённых ходов/)
  assert.doesNotMatch(dictionaries.en.pageIntro, /image|vision/i)
  assert.doesNotMatch(dictionaries.zh.pageIntro, /图片|图像|视觉/)
  assert.doesNotMatch(dictionaries.ru.pageIntro, /изображен|визуал/i)
  for (const locale of ['zh', 'ru']) {
    assert.deepEqual(Object.keys(dictionaries[locale]).sort(), Object.keys(dictionaries.en).sort(), `${locale} dictionary keys must match en`)
  }
  const usedKeys = new Set([...source.matchAll(/\bt\('([^']+)'\)/g)].map((match) => match[1]))
  for (const locale of Object.keys(dictionaries)) {
    const missing = [...usedKeys].filter((key) => !Object.hasOwn(dictionaries[locale], key))
    assert.deepEqual(missing, [], `${locale} dictionary must cover every literal t() key`)
  }
})
test('detailed documentation does not repeat the short-summary no-install parenthesis', () => {
  for (const file of ['README.md', 'README.us.md', 'TECHNICAL.md', 'TECHNICAL.us.md']) {
    const text = fs.readFileSync(new URL(file, root), 'utf8')
    assert.doesNotMatch(text, /（不用安装opencode）|\(no OpenCode installation required\)/, file)
  }
})

test('visitor summaries mention context trimming and documented navigation uses the new name', () => {
  for (const file of ['README.us.md', 'TECHNICAL.us.md']) {
    const text = fs.readFileSync(new URL(file, root), 'utf8')
    assert.match(text.slice(0, text.indexOf('\n## ')), /optional context trimming/i)
    assert.doesNotMatch(text.slice(0, text.indexOf('\n## ')), /image|vision/i)
    if (file === 'README.us.md') assert.doesNotMatch(text.split('## Install and get started')[0], /Declared image input/i)
    assert.doesNotMatch(text, /OpenCode Bridge\s*→\s*Context(?! trimming)/)
  }
  for (const file of ['README.md', 'TECHNICAL.md']) {
    const text = fs.readFileSync(new URL(file, root), 'utf8')
    assert.match(text.slice(0, text.indexOf('\n## ')), /上下文精简/)
    assert.doesNotMatch(text.slice(0, text.indexOf('\n## ')), /图片|图像|视觉/)
    if (file === 'README.md') assert.doesNotMatch(text.split('## 安装与开始使用')[0], /按模型能力输入图片/)
    assert.doesNotMatch(text, /OpenCode Bridge\s*→\s*上下文(?!精简)/)
  }
})
