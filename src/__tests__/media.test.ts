import {
  IMAGE_MAX_BYTES,
  VIDEO_MAX_BYTES,
  acceptedAttachment,
  inspectMedia,
  isVideoUrl,
  picturesOn,
  resolveAttachment,
} from "@/lib/storage/media"
import { presignMediaUpload } from "@/lib/storage/r2"

describe("inspectMedia", () => {
  it("accepts a jpeg under the image cap", () => {
    const result = inspectMedia("image/jpeg", 1024)
    expect(result).toEqual({ ok: true, ext: "jpg", kind: "image" })
  })

  it("accepts mp4 and quicktime under the video cap", () => {
    expect(inspectMedia("video/mp4", 1024)).toEqual({ ok: true, ext: "mp4", kind: "video" })
    expect(inspectMedia("video/quicktime", VIDEO_MAX_BYTES)).toEqual({
      ok: true,
      ext: "mov",
      kind: "video",
    })
  })

  it("refuses svg and other types that are not images or video", () => {
    expect(inspectMedia("image/svg+xml", 100).ok).toBe(false)
    expect(inspectMedia("application/pdf", 100).ok).toBe(false)
  })

  it("caps images and videos separately", () => {
    expect(inspectMedia("image/png", IMAGE_MAX_BYTES + 1).ok).toBe(false)
    expect(inspectMedia("video/webm", IMAGE_MAX_BYTES + 1).ok).toBe(true)
    expect(inspectMedia("video/webm", VIDEO_MAX_BYTES + 1).ok).toBe(false)
  })

  it("refuses an empty file", () => {
    expect(inspectMedia("image/gif", 0).ok).toBe(false)
  })

  it("refuses a non-integer size so the signed upload cannot be padded", () => {
    expect(inspectMedia("image/png", 1.5).ok).toBe(false)
  })
})

describe("acceptedAttachment", () => {
  const base = "https://pub-example.r2.dev"

  it("keeps an object stored under the public host", () => {
    expect(acceptedAttachment(`${base}/media/2026/09/a.jpg?x=1`, base)).toEqual({
      ok: true,
      url: `${base}/media/2026/09/a.jpg`,
    })
  })

  it("refuses other hosts and non-https urls", () => {
    expect(acceptedAttachment("https://evil.example/media/a.jpg", base).ok).toBe(false)
    expect(acceptedAttachment("javascript:alert(1)", base).ok).toBe(false)
    expect(acceptedAttachment(`${base}/other/a.jpg`, base).ok).toBe(false)
    expect(resolveAttachment(null, base)).toEqual({ ok: true, url: null })
  })
})

describe("isVideoUrl", () => {
  it("reads the extension and ignores the query string", () => {
    expect(isVideoUrl("https://media.example/media/2026/09/a.mp4")).toBe(true)
    expect(isVideoUrl("https://media.example/a.webm?x=1")).toBe(true)
    expect(isVideoUrl("https://media.example/a.jpg")).toBe(false)
  })
})

describe("picturesOn", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_PICTURES
  })

  it("offers a picture only when the build said yes", () => {
    expect(picturesOn()).toBe(false)
    process.env.NEXT_PUBLIC_PICTURES = "no"
    expect(picturesOn()).toBe(false)
    process.env.NEXT_PUBLIC_PICTURES = "yes"
    expect(picturesOn()).toBe(true)
  })
})

describe("presignMediaUpload", () => {
  const keys = { R2_ACCOUNT_ID: "acct", R2_ACCESS_KEY_ID: "test-id", R2_SECRET_ACCESS_KEY: "test-secret", R2_BUCKET_NAME: "bucket", R2_PUBLIC_URL: "https://media.example" }
  afterEach(() => {
    for (const key of Object.keys(keys)) delete process.env[key]
  })

  it("signs the type and the size into the link, so a picture's link takes only that picture", async () => {
    Object.assign(process.env, keys)
    const link = await presignMediaUpload({ contentType: "image/png", size: 1000 })
    if (!link.ok) throw new Error(link.error)
    expect(new URL(link.uploadUrl).searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-type;host")
    expect(link.url).toMatch(/^https:\/\/media\.example\/media\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.png$/)
    expect(link.contentType).toBe("image/png")
  })

  it("makes no link for what is not a picture or a video, or while storage is off", async () => {
    expect(await presignMediaUpload({ contentType: "image/png", size: 1000 })).toMatchObject({ ok: false, status: 503 })
    Object.assign(process.env, keys)
    expect(await presignMediaUpload({ contentType: "text/html", size: 1000 })).toMatchObject({ ok: false, status: 400 })
  })
})
