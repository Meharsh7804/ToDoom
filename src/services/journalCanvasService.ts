import { getDownloadURL, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage'
import { getFirebaseStorage } from '../lib/firebase'
import type {
  JournalCanvasDocument,
  JournalEntry,
  JournalImageReference,
} from '../types'

const MEDIA_DB = 'sutradhar-journal-media'
const MEDIA_STORE = 'images'

let mediaDatabase: Promise<IDBDatabase> | undefined

export function makeInitialJournalCanvas(
  entry?: JournalEntry,
  legacyText = '',
): JournalCanvasDocument {
  if (entry?.canvas?.version === 1 && Array.isArray(entry.canvas.elements)) {
    return entry.canvas
  }

  const text = entry?.freeform?.trim() || legacyText.trim()
  return {
    version: 1,
    paper: 'ruled',
    elements: text
      ? [{
          id: `legacy-${entry?.id ?? 'monthly'}`,
          type: 'text',
          x: 90,
          y: 100,
          width: 700,
          height: 300,
          rotation: 0,
          zIndex: 1,
          text,
          fontFamily: 'sans',
          fontSize: 40,
          color: '#25241f',
        }]
      : [],
  }
}

function openMediaDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser.'))
  }
  if (mediaDatabase) return mediaDatabase

  mediaDatabase = new Promise((resolve, reject) => {
    const request = indexedDB.open(MEDIA_DB, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(MEDIA_STORE)) {
        request.result.createObjectStore(MEDIA_STORE)
      }
    }
    request.onerror = () => reject(request.error ?? new Error('Could not open journal image storage.'))
    request.onblocked = () => reject(new Error('Journal image storage is blocked by another tab.'))
    request.onsuccess = () => resolve(request.result)
  })
  return mediaDatabase
}

async function storeLocalImage(id: string, blob: Blob): Promise<void> {
  const database = await openMediaDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(MEDIA_STORE, 'readwrite')
    transaction.objectStore(MEDIA_STORE).put(blob, id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the journal image locally.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Journal image storage was interrupted.'))
  })
}

async function loadLocalImage(id: string): Promise<Blob> {
  const database = await openMediaDatabase()
  return new Promise<Blob>((resolve, reject) => {
    const request = database.transaction(MEDIA_STORE, 'readonly').objectStore(MEDIA_STORE).get(id)
    request.onsuccess = () => {
      if (request.result instanceof Blob) resolve(request.result)
      else reject(new Error('This image is not available on this device.'))
    }
    request.onerror = () => reject(request.error ?? new Error('Could not load the journal image.'))
  })
}

export async function clearLocalJournalImages(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const database = await openMediaDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(MEDIA_STORE, 'readwrite')
    transaction.objectStore(MEDIA_STORE).clear()
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear local journal images.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Clearing local journal images was interrupted.'))
  })
}

type ImageSource = ImageBitmap | HTMLImageElement

async function readImageSource(file: File): Promise<ImageSource> {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file)

  const sourceUrl = URL.createObjectURL(file)
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(sourceUrl)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl)
      reject(new Error('Could not read this image file.'))
    }
    image.src = sourceUrl
  })
}

export async function compressJournalImage(file: File): Promise<Blob> {
  const source = await readImageSource(file)
  const scale = Math.min(1, 1600 / source.width, 1600 / source.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * scale))
  canvas.height = Math.max(1, Math.round(source.height * scale))
  try {
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image compression is unavailable in this browser.')
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
  } finally {
    if ('close' in source && typeof source.close === 'function') source.close()
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob
        ? resolve(blob)
        : reject(new Error('Could not compress this image.')),
      'image/webp',
      0.82,
    )
  })
}

export async function storeJournalImage(
  id: string,
  blob: Blob,
  userId: string | null,
): Promise<{ reference: JournalImageReference; warning?: string }> {
  let localCacheError: unknown
  try {
    await storeLocalImage(id, blob)
  } catch (error) {
    localCacheError = error
    console.warn('[journal] could not cache image locally', error)
  }

  let cloudStorage: FirebaseStorage | null = null
  if (userId) {
    try {
      cloudStorage = getFirebaseStorage()
    } catch (error) {
      console.warn('[journal] cloud image storage is unavailable', error)
      if (localCacheError) {
        throw localCacheError instanceof Error
          ? localCacheError
          : new Error('Cloud and local journal image storage are unavailable.')
      }
      const detail = error instanceof Error ? ` ${error.message}` : ''
      return {
        reference: { storage: 'indexeddb', id },
        warning: `Image saved on this device only. Cloud storage is unavailable.${detail}`,
      }
    }
  }
  if (cloudStorage && userId) {
    const imagePath = `users/${userId}/journalCanvas/${id}.webp`
    try {
      const imageRef = ref(cloudStorage, imagePath)
      await uploadBytes(imageRef, blob, { contentType: blob.type || 'image/webp' })
      const detail = localCacheError instanceof Error ? ` Offline image cache unavailable: ${localCacheError.message}` : ''
      return {
        reference: { storage: 'firebase', path: imagePath, id: localCacheError ? undefined : id },
        warning: detail ? `Image saved to cloud.${detail}` : undefined,
      }
    } catch (error) {
      console.warn('[journal] cloud image upload failed; using local storage', error)
      if (localCacheError) {
        const cloudDetail = error instanceof Error ? error.message : 'Cloud upload failed.'
        const localDetail = localCacheError instanceof Error ? localCacheError.message : 'Local image storage failed.'
        throw new Error(`${cloudDetail} ${localDetail}`)
      }
      const detail = error instanceof Error ? ` ${error.message}` : ''
      return {
        reference: { storage: 'indexeddb', id },
        warning: `Image saved on this device only.${detail}`,
      }
    }
  }

  if (localCacheError) {
    throw localCacheError instanceof Error
      ? localCacheError
      : new Error('Could not save the journal image locally.')
  }
  return {
    reference: { storage: 'indexeddb', id },
    warning: 'Image saved on this device only.',
  }
}

export async function loadJournalImage(
  image: JournalImageReference,
): Promise<{ url: string; revoke: boolean }> {
  if (image.storage === 'firebase') {
    let localCacheError: unknown
    if (image.id) {
      try {
        return { url: URL.createObjectURL(await loadLocalImage(image.id)), revoke: true }
      } catch (error) {
        localCacheError = error
      }
    }

    if (!image.path) throw new Error('Journal image is missing its cloud reference.')
    const cloudStorage = getFirebaseStorage()
    if (!cloudStorage) {
      if (localCacheError instanceof Error) {
        throw new Error(`${localCacheError.message} Firebase Storage is not configured for this image.`)
      }
      throw new Error('Firebase Storage is not configured for this image.')
    }
    try {
      return { url: await getDownloadURL(ref(cloudStorage, image.path)), revoke: false }
    } catch (error) {
      if (localCacheError instanceof Error) {
        const cloudDetail = error instanceof Error ? error.message : 'Cloud image could not be loaded.'
        throw new Error(`${cloudDetail} Local cache: ${localCacheError.message}`)
      }
      throw error
    }
  }

  if (!image.id) throw new Error('Journal image is missing its local reference.')
  return { url: URL.createObjectURL(await loadLocalImage(image.id)), revoke: true }
}
