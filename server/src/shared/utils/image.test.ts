import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AVATAR_MAX_BYTES, detectImageType } from './image'

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46])
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)])
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 ')])

test('recognises JPEG, PNG and WebP by their signature', () => {
  assert.equal(detectImageType(jpeg), 'image/jpeg')
  assert.equal(detectImageType(png), 'image/png')
  assert.equal(detectImageType(webp), 'image/webp')
})

test('rejects other formats, including ones that merely claim to be images', () => {
  assert.equal(detectImageType(Buffer.from('%PDF-1.7 fake.jpg')), null)
  assert.equal(detectImageType(Buffer.from('GIF89a......')), null)
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), null)
  assert.equal(detectImageType(Buffer.from('<?php echo 1; ?>')), null)
  // RIFF container that is not WebP (e.g. WAV)
  assert.equal(detectImageType(Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WAVEfmt ')])), null)
})

test('rejects empty and truncated input', () => {
  assert.equal(detectImageType(Buffer.alloc(0)), null)
  assert.equal(detectImageType(Buffer.from([0xff, 0xd8])), null)
  assert.equal(detectImageType(Buffer.from([0x89, 0x50, 0x4e])), null)
})

test('the size limit is 2 MB', () => {
  assert.equal(AVATAR_MAX_BYTES, 2 * 1024 * 1024)
})
