import assert from 'node:assert/strict'
import { test } from 'node:test'
import { purgeDeletedFiles } from './deleted-files'

type Row = { id: string; bucket: string | null; storage_path: string | null; storage_provider: string }

function setup(rows: Row[], failing: string[] = []) {
  const stored = new Map(rows.map((row) => [row.id, row]))
  const filters: unknown[][] = []
  const removed: string[] = []
  const deps = {
    admin: () => ({
      from: (table: string) => {
        assert.equal(table, 'file_assets')
        return {
          select: () => ({ not: async (...args: unknown[]) => { filters.push(args); return { data: [...stored.values()], error: null } } }),
          delete: () => ({ eq: async (_column: string, id: string) => { stored.delete(id); return { error: null } } }),
        }
      },
    }),
    remove: async (key: string) => { if (failing.includes(key)) throw new Error('storage is down'); removed.push(key) },
    bucket: () => 'main',
  }
  return { deps, stored, removed, filters }
}
const row = (id: string, extra: Partial<Row> = {}): Row => ({ id, bucket: 'main', storage_path: `applicants/${id}`, storage_provider: 'b2', ...extra })

test('only marked files are read, and each row goes after its stored file', async () => {
  const { deps, stored, removed, filters } = setup([row('a'), row('b')])
  assert.equal(await purgeDeletedFiles(deps), 0)
  assert.deepEqual(filters, [['delete_requested_at', 'is', null]])
  assert.deepEqual(removed, ['applicants/a', 'applicants/b'])
  assert.equal(stored.size, 0)
})

test('a storage failure keeps that row for a retry and does not stop the others', async () => {
  const { deps, stored, removed } = setup([row('a'), row('b')], ['applicants/a'])
  assert.equal(await purgeDeletedFiles(deps), 1)
  assert.deepEqual(removed, ['applicants/b'])
  assert.deepEqual([...stored.keys()], ['a'])
})

test('a file in another or unknown bucket or provider is never reported as deleted', async () => {
  const { deps, stored, removed } = setup([row('a', { bucket: 'other' }), row('b', { storage_provider: 'supabase' }), row('c', { storage_path: null }), row('d', { bucket: null })])
  assert.equal(await purgeDeletedFiles(deps), 4)
  assert.deepEqual(removed, [])
  assert.equal(stored.size, 4)
})
