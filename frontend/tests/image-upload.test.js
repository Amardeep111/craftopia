import test from 'node:test'
import assert from 'node:assert/strict'
import { uploadProductImage } from '../app/lib/images.js'

const image = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' })

function response(data, ok = true) {
  return { ok, json: async () => data }
}

test('uploads directly to Cloudinary and returns its URL', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push([url, options])
    if (calls.length === 1) return response({ data: { directCloud: true, uploadUrl: 'https://cloud.example/upload', apiKey: 'key', timestamp: 1, folder: 'photos', publicId: 'id', signature: 'signature' } })
    return response({ secure_url: 'https://cloud.example/photo.jpg', public_id: 'id' })
  }
  assert.deepEqual(await uploadProductImage(image, 'storefront'), { url: 'https://cloud.example/photo.jpg', publicId: 'id' })
  assert.match(calls[0][0], /\/api\/upload\/sign/)
})

test('fallback returns the nested API URL and rejects a missing URL', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  let uploadResponse = { success: true, data: { url: 'https://cloud.example/photo.jpg' } }
  globalThis.fetch = async (url) => url.startsWith('/api/upload/sign')
    ? response({ data: { directCloud: false } })
    : response(uploadResponse)
  assert.equal((await uploadProductImage(image, 'about-page')).url, 'https://cloud.example/photo.jpg')
  uploadResponse = { success: true, data: {} }
  await assert.rejects(uploadProductImage(image, 'about-page'), /without an image URL/)
  uploadResponse = { success: false, error: 'Upload failed' }
  await assert.rejects(uploadProductImage(image, 'about-page'), /Upload failed/)
})
