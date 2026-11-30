import { useState } from 'react'
import { defineTool, toolPath, useHost, type HostAPI, type Locale } from '@sloppy/tools-dev-sdk'
import { Button, CopyButton, Field, Input, Textarea, ToolHeader } from '@sloppy/ui-sdk'

import manifest from '../tool.json'
import { algorithms, type Algorithm, type HashResult, type PasswordAlgorithm } from './jobs'
import { useHashJob } from './use-hash-job'
import './tool.css'

const labels = {
  'zh-CN': {
    digest: '文本摘要',
    passwordHash: '密码哈希',
    algorithm: '算法',
    input: 'UTF-8 文本',
    placeholder: '输入或粘贴要计算摘要的文本…',
    calculate: '计算摘要',
    pending: '计算中…',
    output: '摘要结果',
    password: '密码',
    encoded: '密码哈希值',
    generate: '生成',
    verify: '验证',
    create: '生成密码哈希',
    check: '验证密码',
    matched: '密码匹配。',
    mismatch: '密码不匹配。',
    invalid: '请输入有效的 Argon2id 或 bcrypt 哈希值。',
    cost: '此哈希的计算参数超出浏览器验证范围。',
    'bcrypt-length': 'bcrypt 密码最多支持 72 个 UTF-8 字节。',
    empty: '请输入密码。',
    failed: '计算失败，请重试。',
    cancel: '取消',
  },
  en: {
    digest: 'Text digest',
    passwordHash: 'Password hash',
    algorithm: 'Algorithm',
    input: 'UTF-8 text',
    placeholder: 'Enter or paste text to hash…',
    calculate: 'Calculate digest',
    pending: 'Calculating…',
    output: 'Digest result',
    password: 'Password',
    encoded: 'Encoded password hash',
    generate: 'Generate',
    verify: 'Verify',
    create: 'Generate password hash',
    check: 'Verify password',
    matched: 'The password matches.',
    mismatch: 'The password does not match.',
    invalid: 'Enter a valid Argon2id or bcrypt hash.',
    cost: 'The encoded work factors exceed the browser verification limits.',
    'bcrypt-length': 'bcrypt accepts at most 72 UTF-8 bytes per password.',
    empty: 'Enter a password.',
    failed: 'The calculation failed. Please try again.',
    cancel: 'Cancel',
  },
}

function HashHeader({
  host,
  locale,
  page,
}: {
  host: HostAPI
  locale: Locale
  page: '' | 'password'
}) {
  const t = labels[locale]

  return (
    <>
      <ToolHeader
        icon="hash"
        title={manifest.name[locale]}
        description={manifest.description[locale]}
      />
      <nav className="hash-pages" aria-label={manifest.name[locale]}>
        {(['', 'password'] as const).map(path => {
          const href = toolPath('hash', path)

          return (
            <a
              key={path}
              href={href}
              aria-current={page === path ? 'page' : undefined}
              onClick={event => {
                if (
                  event.button !== 0 ||
                  event.ctrlKey ||
                  event.metaKey ||
                  event.shiftKey ||
                  event.altKey
                ) {
                  return
                }

                event.preventDefault()
                host.navigate(href)
              }}
            >
              {path === '' ? t.digest : t.passwordHash}
            </a>
          )
        })}
      </nav>
    </>
  )
}

function Result({
  result,
  label,
  locale,
}: {
  result: HashResult | null
  label: string
  locale: Locale
}) {
  const t = labels[locale]
  if (!result) return null

  if (result.type === 'error') {
    return (
      <p className="hash-error" role="alert">
        {t[result.code]}
      </p>
    )
  }

  if (result.type === 'verified') {
    return (
      <p className="hash-verdict" role="status" data-matched={result.matches}>
        {result.matches ? t.matched : t.mismatch}
      </p>
    )
  }

  return (
    <div className="hash-output">
      <Field label={label}>
        <Textarea rows={3} readOnly value={result.value} aria-label={label} spellCheck={false} />
      </Field>
      <CopyButton value={result.value} locale={locale} />
    </div>
  )
}

function DigestPage({ host }: { host: HostAPI }) {
  const { locale } = useHost(host)
  const t = labels[locale]

  const [text, setText] = useState('')
  const [algorithm, setAlgorithm] = useState<Algorithm>('SHA-256')

  const job = useHashJob()

  return (
    <div className="tool-page hash-tool">
      <HashHeader host={host} locale={locale} page="" />

      <form
        className="hash-panel"
        onSubmit={event => {
          event.preventDefault()
          job.run({ type: 'digest', algorithm, text })
        }}
      >
        <Field label={t.algorithm}>
          <select
            value={algorithm}
            onChange={event => {
              setAlgorithm(event.target.value as Algorithm)
              job.clear()
            }}
          >
            {algorithms.map(name => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </Field>

        <Field label={t.input}>
          <Textarea
            rows={6}
            aria-label={t.input}
            value={text}
            placeholder={t.placeholder}
            onChange={event => {
              setText(event.target.value)
              job.clear()
            }}
            spellCheck={false}
          />
        </Field>

        <div className="hash-actions">
          <Button type="submit" disabled={job.pending}>
            {job.pending ? t.pending : t.calculate}
          </Button>
          {job.pending && (
            <Button variant="outline" onClick={job.clear}>
              {t.cancel}
            </Button>
          )}
        </div>

        <Result result={job.result} label={t.output} locale={locale} />
      </form>
    </div>
  )
}

function PasswordPage({ host }: { host: HostAPI }) {
  const { locale } = useHost(host)
  const t = labels[locale]

  const [mode, setMode] = useState<'generate' | 'verify'>('generate')
  const [algorithm, setAlgorithm] = useState<PasswordAlgorithm>('Argon2id')
  const [password, setPassword] = useState('')
  const [encoded, setEncoded] = useState('')

  const job = useHashJob()
  const generating = mode === 'generate'

  return (
    <div className="tool-page hash-tool">
      <HashHeader host={host} locale={locale} page="password" />

      <form
        className="hash-panel"
        onSubmit={event => {
          event.preventDefault()
          job.run(
            generating
              ? { type: 'generate', algorithm, password }
              : { type: 'verify', password, encoded },
          )
        }}
      >
        <div className="hash-modes">
          {(['generate', 'verify'] as const).map(value => (
            <button
              type="button"
              key={value}
              aria-pressed={mode === value}
              onClick={() => {
                if (mode === value) return
                if (job.result?.type === 'output') setEncoded(job.result.value)
                setMode(value)
                job.clear()
              }}
            >
              {t[value]}
            </button>
          ))}
        </div>

        {generating && (
          <Field label={t.algorithm}>
            <select
              value={algorithm}
              onChange={event => {
                setAlgorithm(event.target.value as PasswordAlgorithm)
                job.clear()
              }}
            >
              <option>Argon2id</option>
              <option>bcrypt</option>
            </select>
          </Field>
        )}
        <Field label={t.password}>
          <Input
            aria-label={t.password}
            type="password"
            value={password}
            autoComplete="off"
            required
            onChange={event => {
              setPassword(event.target.value)
              job.clear()
            }}
          />
        </Field>

        {!generating && (
          <Field label={t.encoded}>
            <Textarea
              rows={3}
              aria-label={t.encoded}
              value={encoded}
              spellCheck={false}
              required
              onChange={event => {
                setEncoded(event.target.value)
                job.clear()
              }}
            />
          </Field>
        )}

        <div className="hash-actions">
          <Button
            type="submit"
            disabled={job.pending || !password || (!generating && !encoded.trim())}
          >
            {job.pending ? t.pending : generating ? t.create : t.check}
          </Button>
          {job.pending && (
            <Button variant="outline" onClick={job.clear}>
              {t.cancel}
            </Button>
          )}
        </div>

        <Result result={job.result} label={t.encoded} locale={locale} />
      </form>
    </div>
  )
}

export default defineTool({ pages: { '': DigestPage, password: PasswordPage } })
