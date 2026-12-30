import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Bundle the real dialog; Modal (needs a DOM) and the mutation are replaced.
const result = await build({
  entryPoints: [fileURLToPath(new URL('./FactoryDeletionModal.tsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  alias: { '@': fileURLToPath(new URL('../../..', import.meta.url)) },
  plugins: [{ name: 'factory-deletion-fixtures', setup(b) {
    b.onResolve({ filter: /useHrRecords$|components\/Modal$/ }, (a) => ({ path: a.path, namespace: 'fixture' }))
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => ({
      contents: a.path.includes('Modal')
        ? 'export default function Modal(props) { globalThis.modalProps = props; return [props.title, props.description, props.children] }'
        : 'export const useManageFactoryDeletion = () => globalThis.manage',
    }))
  } }],
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)
const { default: FactoryDeletionModal, FactoryDeletionButton } = mod.exports

const factory = {
  id: 'c1', company_name: 'Everest Plastic', active_workers: 0,
  deletion_requested_at: '2026-12-29T02:00:00Z', deletion_reason: 'Contract ended', deletion_requested_by_name: 'Maria Santos',
}

function render(action, { isPending = false, error = null } = {}) {
  const calls = { mutate: [], closed: 0, done: [] }
  globalThis.manage = { isPending, error, mutate: (vars, options) => calls.mutate.push([vars, options]) }
  const html = renderToStaticMarkup(React.createElement(FactoryDeletionModal, {
    factory, action, onClose: () => { calls.closed++ }, onDone: (message) => calls.done.push(message),
  }))
  const submit = (reason) => globalThis.modalProps.children.props.onSubmit({
    preventDefault() {},
    currentTarget: { elements: { namedItem: () => (reason === undefined ? null : { value: reason, focus() {} }) } },
  })
  return { html, calls, submit, close: () => globalThis.modalProps.onClose() }
}

test('every action names the factory and says what will happen, without promising a restore', () => {
  for (const action of ['request', 'cancel', 'approve', 'reject', 'delete']) {
    const { html } = render(action)
    assert.match(html, /Everest Plastic/, action)
    assert.doesNotMatch(html, /restored later|restore it/i, action)
  }
  for (const action of ['request', 'approve', 'delete']) {
    const { html } = render(action)
    assert.match(html, /lists, dropdowns and Excel import/, action)
    assert.match(html, /[Pp]ast worker records keep its name/, action)
  }
  assert.match(render('request').html, /HR Manager/)
})

test('HR Staff press Delete, and the popup asks them to confirm that this only sends a request', () => {
  const button = renderToStaticMarkup(React.createElement(FactoryDeletionButton, { factory, action: 'request', onSelect() {} }))
  assert.match(button, /aria-label="Delete Everest Plastic"[^>]*>Delete<\/button>/)
  const { html, calls } = render('request')
  assert.match(html, /Delete this factory\?/)
  assert.match(html, /Nothing changes until they approve/)
  assert.match(html, /<button type="submit"[^>]*>Request deletion<\/button>/)
  assert.equal(calls.mutate.length, 0, 'opening the popup sends nothing')
})

test('request and delete need a reason of at most 500 characters; the other actions have no field', () => {
  for (const action of ['request', 'delete']) {
    const { html, calls, submit } = render(action)
    assert.match(html, /<label[^>]*>Reason \*<textarea[^>]*>/, action)
    assert.match(html, /maxLength="500"/, action)
    submit('   ')
    assert.equal(calls.mutate.length, 0, `${action} must not be sent without a reason`)
    submit('  Closed down  ')
    assert.deepEqual(calls.mutate[0][0], { id: 'c1', action, reason: 'Closed down' })
  }
  for (const action of ['cancel', 'approve', 'reject']) {
    const { html, calls, submit } = render(action)
    assert.doesNotMatch(html, /<textarea/, action)
    submit()
    assert.deepEqual(calls.mutate[0][0], { id: 'c1', action, reason: undefined })
  }
})

test('the manager sees who asked and why before deciding', () => {
  for (const action of ['approve', 'reject']) {
    assert.match(render(action).html, /Maria Santos[\s\S]*Contract ended/, action)
  }
})

test('success reports a message naming the factory', () => {
  for (const action of ['request', 'cancel', 'approve', 'reject', 'delete']) {
    const { calls, submit } = render(action)
    submit('Closed down')
    calls.mutate[0][1].onSuccess()
    assert.match(calls.done[0], /Everest Plastic/, action)
  }
})

test('a server error is shown inline as an alert and leaves the dialog usable', () => {
  const { html, calls, close } = render('approve', { error: new Error('This factory has active workers.') })
  assert.match(html, /role="alert"[^>]*>This factory has active workers\.</)
  close()
  assert.equal(calls.closed, 1)
})

test('while pending it cannot be closed or sent twice', () => {
  const { html, calls, submit, close } = render('delete', { isPending: true })
  assert.equal((html.match(/<button[^>]* disabled=""/g) ?? []).length, 2)
  close()
  submit('Closed down')
  assert.equal(calls.closed, 0)
  assert.equal(calls.mutate.length, 0)
})

test('a fast double-click sends once, and a failed attempt can be sent again', () => {
  const { calls, submit } = render('delete')
  submit('Closed down')
  submit('Closed down')
  assert.equal(calls.mutate.length, 1)
  calls.mutate[0][1].onError(new Error('Try later'))
  submit('Closed down')
  assert.equal(calls.mutate.length, 2)
})

test('the deletion button is blocked, with a visible and linked explanation, while workers are active', () => {
  const button = (action, active_workers) => renderToStaticMarkup(React.createElement(FactoryDeletionButton, {
    factory: { ...factory, active_workers }, action, onSelect() {},
  }))
  for (const action of ['request', 'approve', 'delete']) {
    const html = button(action, 2)
    assert.match(html, /<button[^>]*disabled=""/, action)
    const id = html.match(/aria-describedby="([^"]+)"/)?.[1]
    assert.ok(id, action)
    assert.ok(html.includes(`id="${id}"`) && html.includes('>Has active workers<'), action)
    assert.doesNotMatch(button(action, 0), /disabled=""|Has active workers/, action)
  }
  // Withdrawing or turning down a request deletes nothing, so workers do not block it.
  for (const action of ['cancel', 'reject']) assert.doesNotMatch(button(action, 2), /disabled=""|Has active workers/, action)
})
