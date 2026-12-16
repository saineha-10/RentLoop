const cloudinary = require('cloudinary').v2
const { setupDB, teardownDB, clearDB, createItem } = require('./helpers')
const uploadService = require('../services/uploadService')
const Item = require('../models/Item')
const User = require('../models/User')

// Tiny valid headers + payload so content sniffing sees a real image.
function jpegBuffer() {
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 0x11)])
}
function pngBuffer() {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(64, 0x22),
  ])
}
function webpBuffer() {
  const b = Buffer.alloc(80, 0x33)
  b.write('RIFF', 0, 'ascii')
  b.write('WEBP', 8, 'ascii')
  return b
}
function textBuffer() {
  return Buffer.from('this is definitely not an image, just renamed to .jpg')
}

let uploadCalls
let destroyCalls
let resourcesResult

beforeAll(async () => {
  await setupDB()
  // Mock the Cloudinary SDK: no network, no real credentials.
  uploadCalls = []
  destroyCalls = []
  resourcesResult = { resources: [] }
  cloudinary.uploader.upload = jest.fn(async (dataUri, opts) => {
    uploadCalls.push({ dataUri, opts })
    const n = uploadCalls.length
    return {
      secure_url: `https://res.cloudinary.com/demo/image/upload/v1/${opts.folder}/img${n}.jpg`,
      public_id: `${opts.folder}/img${n}`,
    }
  })
  cloudinary.uploader.destroy = jest.fn(async (ids) => {
    destroyCalls.push(ids)
    return { result: 'ok' }
  })
  cloudinary.api.resources = jest.fn(async () => resourcesResult)
})

afterAll(async () => {
  await teardownDB()
})

beforeEach(async () => {
  await clearDB()
  uploadCalls.length = 0
  destroyCalls.length = 0
  resourcesResult = { resources: [] }
  jest.clearAllMocks()
  // uploadImages clears mocks between calls; restore implementations.
  cloudinary.uploader.upload = jest.fn(async (dataUri, opts) => {
    uploadCalls.push({ dataUri, opts })
    const n = uploadCalls.length
    return {
      secure_url: `https://res.cloudinary.com/demo/image/upload/v1/${opts.folder}/img${n}.jpg`,
      public_id: `${opts.folder}/img${n}`,
    }
  })
  cloudinary.uploader.destroy = jest.fn(async (ids) => {
    destroyCalls.push(ids)
    return { result: 'ok' }
  })
  cloudinary.api.resources = jest.fn(async () => resourcesResult)
})

describe('image sniffing (actual content, not declared MIME)', () => {
  it('recognises jpeg/png/webp signatures and rejects text', () => {
    expect(uploadService.sniffImageType(jpegBuffer())).toBe('jpg')
    expect(uploadService.sniffImageType(pngBuffer())).toBe('png')
    expect(uploadService.sniffImageType(webpBuffer())).toBe('webp')
    expect(uploadService.sniffImageType(textBuffer())).toBeNull()
    expect(uploadService.sniffImageType(Buffer.alloc(3))).toBeNull()
  })

  it('isolates environments and namespaces per user', () => {
    const folder = uploadService.folderFor('user123', 'items')
    expect(folder).toMatch(/^rentloop\/test\/user123\/items$/)
    expect(uploadService.folderFor('user123', 'avatars')).toMatch(/\/avatars$/)
  })
})

describe('POST /api/uploads/images', () => {
  it('returns 503 UPLOADS_NOT_CONFIGURED when Cloudinary is not configured', async () => {
    const helpers = require('./helpers')
    await helpers.registerUser(await helpers.makeAgent(), { email: 'carol@example.com' })
    const { agent: carol } = await helpers.loginUser('carol@example.com', 'password123')

    const res = await carol.raw
      .post('/api/uploads/images')
      .set('XSRF-TOKEN', carol.csrfToken)
      .attach('images', jpegBuffer(), { filename: 'photo.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(503)
    expect(res.body.error.code).toBe('UPLOADS_NOT_CONFIGURED')
    expect(cloudinary.uploader.upload).not.toHaveBeenCalled()
  })

  it('requires authentication', async () => {
    const helpers = require('./helpers')
    const guest = await helpers.makeAgent()
    const res = await guest.raw
      .post('/api/uploads/images')
      .set('XSRF-TOKEN', guest.csrfToken)
      .attach('images', jpegBuffer(), { filename: 'photo.jpg', contentType: 'image/jpeg' })
    expect(res.status).toBe(401)
  })
})

describe('upload validation with Cloudinary configured (mocked)', () => {
  let savedCloudinary

  beforeEach(() => {
    savedCloudinary = { ...require('../config/env').cloudinary }
    const env = require('../config/env')
    env.cloudinary = { cloudName: 'demo', apiKey: 'k', apiSecret: 's', configured: true }
  })

  afterEach(() => {
    require('../config/env').cloudinary = savedCloudinary
  })

  it('uploads a real JPEG and returns its URL in the user namespace', async () => {
    const helpers = require('./helpers')
    await helpers.registerUser(await helpers.makeAgent(), { email: 'dana@example.com' })
    const { agent, res: loginRes } = await helpers.loginUser('dana@example.com', 'password123')
    expect(loginRes.status).toBe(200)
    const userId = loginRes.body.data.user._id

    const res = await agent.raw
      .post('/api/uploads/images')
      .set('XSRF-TOKEN', agent.csrfToken)
      .attach('images', jpegBuffer(), { filename: 'photo.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(201)
    expect(res.body.data.urls).toHaveLength(1)
    expect(res.body.data.urls[0]).toContain(`rentloop/test/${userId}/items/`)
    expect(cloudinary.uploader.upload).toHaveBeenCalledTimes(1)
    const sentOpts = cloudinary.uploader.upload.mock.calls[0][1]
    expect(sentOpts.folder).toBe(`rentloop/test/${userId}/items`)
  })

  it('rejects spoofed content (text bytes, image/jpeg MIME)', async () => {
    const helpers = require('./helpers')
    await helpers.registerUser(await helpers.makeAgent(), { email: 'erin@example.com' })
    const { agent } = await helpers.loginUser('erin@example.com', 'password123')

    const res = await agent.raw
      .post('/api/uploads/images')
      .set('XSRF-TOKEN', agent.csrfToken)
      .attach('images', textBuffer(), { filename: 'fake.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(cloudinary.uploader.upload).not.toHaveBeenCalled()
  })

  it('rejects a file over 5MB', async () => {
    const helpers = require('./helpers')
    await helpers.registerUser(await helpers.makeAgent(), { email: 'frank@example.com' })
    const { agent } = await helpers.loginUser('frank@example.com', 'password123')

    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(5 * 1024 * 1024, 0x44)])
    const res = await agent.raw
      .post('/api/uploads/images')
      .set('XSRF-TOKEN', agent.csrfToken)
      .attach('images', big, { filename: 'big.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('orphan sweep destroys only stale, unreferenced assets in our env prefix', async () => {
    const helpers = require('./helpers')
    await helpers.registerUser(await helpers.makeAgent(), { email: 'grace@example.com' })
    const { agent, res: loginRes } = await helpers.loginUser('grace@example.com', 'password123')
    const userId = loginRes.body.data.user._id

    // A referenced image (saved on a real item) must survive the sweep.
    const { item } = await createItem(agent, {
      images: ['https://res.cloudinary.com/demo/image/upload/v1/rentloop/test/x/items/keep.jpg'],
    })
    expect(item).toBeTruthy()

    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    resourcesResult = {
      resources: [
        {
          public_id: `rentloop/test/${userId}/items/stale-orphan`,
          secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/rentloop/test/x/items/stale-orphan.jpg',
          created_at: twoDaysAgo,
        },
        {
          public_id: `rentloop/test/${userId}/items/keep`,
          secure_url: item.images[0],
          created_at: twoDaysAgo,
        },
        {
          public_id: `rentloop/test/${userId}/items/fresh`,
          secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/rentloop/test/x/items/fresh.jpg',
          created_at: oneHourAgo,
        },
        {
          public_id: 'rentloop/development/other/items/old',
          secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/rentloop/development/other/items/old.jpg',
          created_at: twoDaysAgo,
        },
      ],
    }

    const referenced = (await Item.find({}).select('images').lean()).flatMap((d) => d.images)
    const result = await uploadService.sweepOrphanedUploads(referenced)

    // Only the stale + unreferenced + own-env asset is destroyed. The
    // referenced `keep`, the fresh (<24h) asset, and the other-environment
    // stray must all survive.
    expect(result.deleted).toBe(1)
    expect(destroyCalls).toHaveLength(1)
    expect(destroyCalls[0]).toEqual([`rentloop/test/${userId}/items/stale-orphan`])
  })

  it('never deletes an image still referenced by another record', async () => {
    const helpers = require('./helpers')
    await helpers.registerUser(await helpers.makeAgent(), { email: 'heidi@example.com' })
    const { agent, res: loginRes } = await helpers.loginUser('heidi@example.com', 'password123')
    // Upload configured + mocked: give the service a real-looking owned URL.
    const ownedUrl =
      'https://res.cloudinary.com/demo/image/upload/v1/' +
      `rentloop/test/${loginRes.body.data.user._id}/items/shared.jpg`
    const { item } = await createItem(agent, { images: [ownedUrl] })
    expect(item).toBeTruthy()

    destroyCalls.length = 0
    await uploadService.deleteUnreferencedAssets([ownedUrl])
    // Still referenced by the item above → must NOT be destroyed.
    expect(destroyCalls).toHaveLength(0)

    // A second user whose profile references the same URL also protects it.
    const owner = await User.findOne({ email: 'heidi@example.com' })
    owner.profilePhotoUrl = ownedUrl
    await owner.save()
    await Item.findByIdAndDelete(item._id)
    await uploadService.deleteUnreferencedAssets([ownedUrl])
    expect(destroyCalls).toHaveLength(0)
  })
})
