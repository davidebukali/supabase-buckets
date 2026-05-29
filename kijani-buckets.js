// @noImplicitAny: false

// ---cut---
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

// Create Supabase client
const supabaseUrl = process.env.SUPABASE_URL || 'https://staging.kijaniforestry.com:9443/'
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
const bucketName = process.env.SUPABASE_BUCKET || 'kijani-media'

if (!supabaseKey) {
  console.error('Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY in .env')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

const imageUrls = [
  // Add image URLs here.
  // 'https://example.com/image-1.jpg',
  // 'https://example.com/image-2.png',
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

  const { data, error } = await supabase.storage
    .from(bucketName)
    .upload(uploadPath, imageBlob, {
      contentType,
      upsert: true,
    })

  if (error) {
    throw error
  }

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
