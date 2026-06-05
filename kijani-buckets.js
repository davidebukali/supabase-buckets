// @noImplicitAny: false

// ---cut---
import 'dotenv/config'

// Supabase config
const supabaseUrl = process.env.SUPABASE_URL || 'https://dev.kijaniforestry.com:8443/'
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
const bucketName = process.env.SUPABASE_BUCKET || 'kijani-media'

if (!supabaseKey) {
  console.error('Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY in .env')
  process.exit(1)
}

/**
 * Upload a file to Supabase Storage using the REST API and fetch.
 *
 * @param {string} uploadPath - Path (including folders) inside the bucket.
 * @param {Blob | ArrayBuffer | Uint8Array} body - File contents to upload.
 * @param {string} contentType - MIME type of the file.
 * @returns {Promise<{ path: string }>} - Minimal data object containing the file path.
 */
async function uploadToSupabase(uploadPath, body, contentType) {
  const baseUrl = supabaseUrl.replace(/\/+$/, '')
  const encodedPath = uploadPath
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')

  const url = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucketName)}/${encodedPath}`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'x-upsert': 'true',
    },
    body,
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(
      `Failed to upload to Supabase: ${response.status} ${response.statusText} ${errorText}`,
    )
  }

  // Supabase usually returns JSON with a Key or path field, but we guarantee a path for callers.
  let path = uploadPath
  try {
    const result = await response.json()
    path = result?.Key || result?.path || uploadPath
  } catch {
    // Ignore JSON parse errors and fall back to the provided uploadPath
  }

  return { path }
}

const imageUrls = [
  // Add image URLs here.
  'https://cgencyubajghuixlrkhj.supabase.co/storage/v1/object/2024-app-uploads/garden-photos/wide_photo_recybuetyahnu68AZ.jpg',
]

// Upload an image from a URL using standard upload
async function uploadFile(imageUrl, filePath) {
  const response = await fetch(imageUrl)

  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.status} ${response.statusText}`)
  }

  const contentType = response.headers.get('content-type') || 'application/octet-stream'
  const imageBlob = await response.blob()
  const uploadPath = filePath || getFilePathFromUrl(imageUrl, contentType)

  const data = await uploadToSupabase(uploadPath, imageBlob, contentType)
  return data
}

function getFilePathFromUrl(imageUrl, contentType) {
  const parsedUrl = new URL(imageUrl)
  const fileName = parsedUrl.pathname.split('/').filter(Boolean).pop()

  if (fileName && fileName.includes('.')) {
    return `images/${fileName}`
  }

  const extension = contentType.split('/')[1]?.split(';')[0] || 'bin'
  return `images/upload-${Date.now()}.${extension}`
}

async function uploadImages(urls) {
  const results = []

  for (const imageUrl of urls) {
    try {
      const data = await uploadFile(imageUrl)
      results.push({ imageUrl, data, success: true })
      console.log(`Uploaded: ${imageUrl} -> ${data.path}`)
    } catch (error) {
      results.push({ imageUrl, error, success: false })
      console.error(`Failed: ${imageUrl}`)
      console.error(error)
    }
  }

  return results
}

const cliImageUrls = process.argv.slice(2)
const urlsToUpload = cliImageUrls.length > 0 ? cliImageUrls : imageUrls

if (urlsToUpload.length === 0) {
  console.error('Add image URLs to the imageUrls array, or run: node kijani-buckets.js <image-url> [more-image-urls...]')
  process.exit(1)
}

uploadImages(urlsToUpload).catch((error) => {
  console.error(error)
  process.exit(1)
});
