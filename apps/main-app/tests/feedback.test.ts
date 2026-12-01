import assert from 'node:assert/strict'
import test from 'node:test'
import type { DialogControls } from '@sloppy/tools-dev-sdk'
import { FeedbackStore } from '../src/FeedbackStore'

test('independent requests are FIFO, with distinct alert, confirmation and prompt results', async () => {
  const store = new FeedbackStore()
  const { dialog } = store.createScope().ui
  const first = dialog.alert({ title: 'First' })
  const second = dialog.confirm({ title: 'Second' })
  const third = dialog.prompt({ title: 'Third' })
  const head = () => store.getSnapshot().dialogs[0]
  assert.equal(head().view.options.title, 'First')
  const alert = head().view
  assert.equal(alert.kind, 'alert')
  alert.accept()
  assert.equal(await first, undefined)
  assert.equal(head().view.options.title, 'Second')
  head().cancel()
  assert.equal(await second, false)
  const prompt = head().view
  assert.equal(prompt.kind, 'prompt')
  prompt.accept('')
  assert.equal(await third, '')
  assert.deepEqual(store.getSnapshot().dialogs, [])
})

test('nested confirmations suspend independent requests and retain the typed parent result', async () => {
  const store = new FeedbackStore()
  const scope = store.createScope()
  let controls!: DialogControls<null>
  const parent = scope.ui.dialog.open<null>({
    title: 'Form',
    render: value => {
      controls = value
      return null
    },
  })
  const queued = scope.ui.dialog.alert({ title: 'Later' })
  const root = store.getSnapshot().dialogs[0]
  assert.equal(root.view.kind, 'custom')
  root.view.Body()
  const one = controls.dialog.confirm({ title: 'First child' })
  const two = controls.dialog.confirm({ title: 'Second child' })
  assert.deepEqual(
    store.getSnapshot().dialogs.map(item => item.view.options.title),
    ['Form', 'First child'],
  )
  store.getSnapshot().dialogs[1].cancel()
  assert.equal(await one, false)
  const top = store.getSnapshot().dialogs[1].view
  assert.equal(top.kind, 'confirm')
  top.accept()
  assert.equal(await two, true)
  assert.equal(store.getSnapshot().dialogs[0], root)
  controls.submit(null)
  controls.cancel()
  assert.deepEqual(await parent, { status: 'submitted', value: null })
  assert.equal(store.getSnapshot().dialogs[0].view.options.title, 'Later')
  assert.equal(await controls.dialog.confirm({ title: 'Expired parent' }), false)
  store.getSnapshot().dialogs[0].cancel()
  await queued
})

test('disposing one activation settles nested and queued requests without affecting other owners', async () => {
  const store = new FeedbackStore()
  const exited = store.createScope()
  const remaining = store.createScope()
  let controls!: DialogControls<string>
  const parent = exited.ui.dialog.open<string>({
    title: 'Form',
    render: value => {
      controls = value
      return null
    },
  })
  const root = store.getSnapshot().dialogs[0].view
  assert.equal(root.kind, 'custom')
  root.Body()
  const nested = controls.dialog.prompt({ title: 'Value' })
  const queued = exited.ui.dialog.confirm({ title: 'Later' })
  const unrelated = remaining.ui.dialog.confirm({ title: 'Other' })
  exited.dispose()
  assert.deepEqual(await parent, { status: 'cancelled' })
  assert.equal(await nested, null)
  assert.equal(await queued, false)
  assert.equal(await exited.ui.dialog.confirm({ title: 'Late' }), false)
  assert.deepEqual(
    store.getSnapshot().dialogs.map(item => item.view.options.title),
    ['Other'],
  )
  controls.submit('stale')
  const next = store.getSnapshot().dialogs[0].view
  assert.equal(next.kind, 'confirm')
  next.accept()
  assert.equal(await unrelated, true)
  assert.deepEqual(store.getSnapshot().dialogs, [])
})

test('toast handles update in place and stop accepting updates when dismissed or deactivated', () => {
  const store = new FeedbackStore()
  const scope = store.createScope()
  const handle = scope.ui.toast.loading('Working')
  const initial = store.getSnapshot().toasts[0]
  handle.update({ type: 'success', message: 'Done' })
  store.dismissToast(initial.id, initial.revision)
  assert.deepEqual(
    store.getSnapshot().toasts.map(item => [item.id, item.type, item.message]),
    [[initial.id, 'success', 'Done']],
  )
  const late = scope.ui.toast.loading('Pending')
  const other = store.createScope().ui.toast.warning('Other tool')
  scope.dispose()
  late.update({ type: 'error', message: 'Late' })
  handle.dismiss()
  scope.ui.toast.info('Late call').dismiss()
  assert.deepEqual(
    store.getSnapshot().toasts.map(item => item.message),
    ['Done', 'Other tool'],
  )
  other.dismiss()
  other.update({ message: 'Old handle' })
  store.dismissToast(initial.id)
  assert.deepEqual(store.getSnapshot().toasts, [])
})

test('menus select enabled actions by their typed id across nested items', async () => {
  const store = new FeedbackStore()
  const scope = store.createScope()
  const result: Promise<'open' | 'locked' | 'hidden' | 'copy' | null> = scope.ui.contextMenu.open({
    anchor: { x: 10, y: 24 },
    label: 'Actions',
    items: [
      { id: 'open', label: 'Open' },
      { type: 'separator' },
      { type: 'submenu', label: 'More', items: [
        { id: 'locked', label: 'Locked', disabled: true },
        { id: 'copy', label: { en: 'Copy', 'zh-CN': '复制' } },
      ] },
      { type: 'submenu', label: 'Unavailable', disabled: true, items: [
        { id: 'hidden', label: 'Hidden' },
      ] },
    ],
  })
  const entry = store.getSnapshot().menu!
  assert.equal(entry.owner, scope.id)
  for (const id of ['unknown', 'locked', 'hidden']) {
    entry.select(id)
    assert.equal(store.getSnapshot().menu, entry)
  }
  entry.select('copy')
  entry.cancel()
  assert.equal(await result, 'copy')
  assert.equal(store.getSnapshot().menu, null)
})

test('menu replacement, navigation and disposal cancel only the active request', async () => {
  const store = new FeedbackStore()
  const first = store.createScope()
  const second = store.createScope()
  const options = { anchor: { x: 0, y: 0 }, label: 'Actions', items: [{ id: 'ok', label: 'OK' }] }
  const replaced = first.ui.contextMenu.open(options)
  const stale = store.getSnapshot().menu!
  const next = second.ui.contextMenu.open(options)
  assert.equal(await replaced, null)
  stale.select('ok')
  stale.cancel()
  first.dispose()
  assert.equal(await first.ui.contextMenu.open(options), null)
  assert.equal(store.getSnapshot().menu?.owner, second.id)
  store.cancelMenu()
  assert.equal(await next, null)
  assert.equal(store.getSnapshot().menu, null)

  const last = second.ui.contextMenu.open(options)
  second.dispose()
  second.dispose()
  assert.equal(await last, null)
  assert.equal(store.getSnapshot().menu, null)
})
