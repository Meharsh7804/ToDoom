import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import { Camera, Check, ImagePlus, Maximize2, Trash2, X } from 'lucide-react'
import {
  compressJournalImage,
  loadJournalImage,
  storeJournalImage,
} from '../services/journalCanvasService'
import { saveHighlight } from '../services/reflectionService'
import type {
  Energy,
  JournalCanvasDocument,
  JournalCanvasElement,
  JournalEntry,
  JournalImageElement,
  JournalScope,
  JournalTextElement,
  Mood,
} from '../types'
import { todayKey, uid } from '../utils'

const MOODS: Array<{ value: Mood; label: string }> = [
  { value: 'great', label: 'Great' },
  { value: 'good', label: 'Good' },
  { value: 'okay', label: 'Okay' },
  { value: 'low', label: 'Low' },
  { value: 'rough', label: 'Rough' },
]

const ENERGIES: Array<{ value: Energy; label: string }> = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

export interface MobileJournalStreamHandle {
  flush: () => Promise<boolean>
}

interface MobileJournalStreamProps {
  scope: JournalScope
  periodKey: string
  initialDocument: JournalCanvasDocument
  entry?: JournalEntry
  userId: string | null
  onChangeScope: (scope: JournalScope) => void | Promise<void>
  onChangePeriod: (period: string) => void | Promise<void>
  onMonthlyReview: () => void
  onOpenCanvas: () => void
  onSave: (
    scope: JournalScope,
    periodKey: string,
    document: JournalCanvasDocument,
    metadata?: Pick<JournalEntry, 'mood' | 'energy'>,
  ) => Promise<void>
}

function textElement(text = ''): JournalTextElement {
  return {
    id: uid('journal-text'),
    type: 'text',
    x: 70,
    y: 100,
    width: 860,
    height: 250,
    rotation: 0,
    zIndex: 1,
    text,
    fontFamily: 'sans',
    fontSize: 40,
    color: '#25241f',
  }
}

function updateElement(
  document: JournalCanvasDocument,
  id: string,
  update: (element: JournalCanvasElement) => JournalCanvasElement,
): JournalCanvasDocument {
  return {
    ...document,
    elements: document.elements.map((element) => element.id === id ? update(element) : element),
  }
}

function copyDocument(document: JournalCanvasDocument): JournalCanvasDocument {
  return { ...document, elements: document.elements.map((element) => ({ ...element })) }
}

export const MobileJournalStream = forwardRef<MobileJournalStreamHandle, MobileJournalStreamProps>(
  function MobileJournalStream({
    scope,
    periodKey,
    initialDocument,
    entry,
    userId,
    onChangeScope,
    onChangePeriod,
    onMonthlyReview,
    onOpenCanvas,
    onSave,
  }, ref) {
    const [canvas, setCanvas] = useState(initialDocument)
    const canvasRef = useRef(canvas)
    const [mood, setMood] = useState(entry?.mood)
    const moodRef = useRef(entry?.mood)
    const [energy, setEnergy] = useState(entry?.energy)
    const energyRef = useRef(entry?.energy)
    const [revision, setRevision] = useState(0)
    const revisionRef = useRef(0)
    const savedRevisionRef = useRef(0)
    const saveTimerRef = useRef<number | null>(null)
    const saveChainRef = useRef<Promise<void>>(Promise.resolve())
    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved')
    const [uploading, setUploading] = useState(false)
    const [notice, setNotice] = useState('')
    const [previewId, setPreviewId] = useState<string | null>(null)
    const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
    const [imageErrors, setImageErrors] = useState<Record<string, string>>({})

    const textEntries = canvas.elements.filter(
      (element): element is JournalTextElement => element.type === 'text',
    )
    const primaryText = textEntries[0]
    const additionalText = textEntries.slice(1)
    const photos = canvas.elements.filter(
      (element): element is JournalImageElement => element.type === 'image',
    )
    const previewPhoto = photos.find((photo) => photo.id === previewId)
    const imageSignature = useMemo(
      () => photos.map((photo) => `${photo.id}:${photo.image.storage}:${photo.image.id ?? photo.image.path ?? ''}`).join('|'),
      [canvas.elements],
    )

    const markChanged = useCallback((next: JournalCanvasDocument) => {
      canvasRef.current = next
      setCanvas(next)
      revisionRef.current += 1
      setRevision(revisionRef.current)
    }, [])

    const saveNow = useCallback(async (): Promise<boolean> => {
      const revisionToSave = revisionRef.current
      if (revisionToSave === savedRevisionRef.current) return true
      const snapshot = copyDocument(canvasRef.current)
      const metadata: Pick<JournalEntry, 'mood' | 'energy'> = {}
      if (moodRef.current) metadata.mood = moodRef.current
      if (energyRef.current) metadata.energy = energyRef.current
      setSaveStatus('saving')

      let succeeded = true
      const nextSave = saveChainRef.current.then(async () => {
        try {
          await onSave(scope, periodKey, snapshot, metadata)
          savedRevisionRef.current = Math.max(savedRevisionRef.current, revisionToSave)
          if (savedRevisionRef.current === revisionRef.current) setSaveStatus('saved')
        } catch (error) {
          console.error('[journal] mobile stream save failed', error)
          setSaveStatus('error')
          succeeded = false
        }
      })
      saveChainRef.current = nextSave
      await nextSave
      return succeeded
    }, [onSave, periodKey, scope])

    const flush = useCallback(async () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      return saveNow()
    }, [saveNow])

    useImperativeHandle(ref, () => ({ flush }), [flush])

    useEffect(() => {
      if (revision === 0 || revision === savedRevisionRef.current) return
      setSaveStatus('saving')
      const timer = window.setTimeout(() => {
        saveTimerRef.current = null
        void saveNow()
      }, 550)
      saveTimerRef.current = timer
      return () => window.clearTimeout(timer)
    }, [revision, saveNow])

    useEffect(() => {
      let cancelled = false
      const objectUrls: string[] = []
      const loadPhotos = async () => {
        const nextUrls: Record<string, string> = {}
        const nextErrors: Record<string, string> = {}
        await Promise.all(photos.map(async (photo) => {
          try {
            const result = await loadJournalImage(photo.image)
            nextUrls[photo.id] = result.url
            if (result.revoke) objectUrls.push(result.url)
          } catch (error) {
            nextErrors[photo.id] = error instanceof Error ? error.message : 'Photo is unavailable.'
          }
        }))
        if (cancelled) objectUrls.forEach((url) => URL.revokeObjectURL(url))
        else {
          setImageUrls(nextUrls)
          setImageErrors(nextErrors)
        }
      }
      void loadPhotos()
      return () => {
        cancelled = true
        objectUrls.forEach((url) => URL.revokeObjectURL(url))
      }
    }, [imageSignature])

    const updateText = (id: string | undefined, text: string) => {
      if (id) {
        markChanged(updateElement(canvasRef.current, id, (element) =>
          element.type === 'text' ? { ...element, text } : element,
        ))
        return
      }
      const first = textElement(text)
      markChanged({ ...canvasRef.current, elements: [...canvasRef.current.elements, first] })
    }

    const addNote = () => {
      const topZ = canvasRef.current.elements.reduce((top, element) => Math.max(top, element.zIndex), 0)
      const note = { ...textElement(), y: Math.min(900, 100 + canvasRef.current.elements.length * 50), zIndex: topZ + 1 }
      markChanged({ ...canvasRef.current, elements: [...canvasRef.current.elements, note] })
    }

    const removeElement = (id: string) => {
      markChanged({
        ...canvasRef.current,
        elements: canvasRef.current.elements.filter((element) => element.id !== id),
      })
      if (previewId === id) setPreviewId(null)
    }

    const changeCaption = (photoId: string, caption: string) => {
      markChanged(updateElement(canvasRef.current, photoId, (element) =>
        element.type === 'image' ? { ...element, caption } : element,
      ))
    }

    const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (!file) return
      setUploading(true)
      setNotice('')
      try {
        const compressed = await compressJournalImage(file)
        const id = uid('journal-image')
        const stored = await storeJournalImage(id, compressed, userId)
        const topZ = canvasRef.current.elements.reduce((top, element) => Math.max(top, element.zIndex), 0)
        const photo: JournalImageElement = {
          id: uid('journal-photo'),
          type: 'image',
          x: 100,
          y: 160,
          width: 800,
          height: 600,
          rotation: 0,
          zIndex: topZ + 1,
          image: stored.reference,
          alt: file.name,
        }
        markChanged({ ...canvasRef.current, elements: [...canvasRef.current.elements, photo] })
        if (stored.warning) setNotice(stored.warning)
      } catch (error) {
        console.error('[journal] could not attach photo', error)
        setNotice(error instanceof Error ? `Could not attach photo: ${error.message}` : 'Could not attach this photo.')
      } finally {
        setUploading(false)
      }
    }

    const updateMood = (value: Mood) => {
      moodRef.current = value
      setMood(value)
      revisionRef.current += 1
      setRevision(revisionRef.current)
    }

    const updateEnergy = (value: Energy) => {
      energyRef.current = value
      setEnergy(value)
      revisionRef.current += 1
      setRevision(revisionRef.current)
    }

    const pinTextToToday = (text: string) => {
      try {
        saveHighlight(todayKey(), text)
        setNotice("Pinned to today's highlight.")
      } catch (error) {
        console.error('[journal] could not pin highlight', error)
        setNotice(error instanceof Error ? `Could not pin highlight: ${error.message}` : 'Could not pin this highlight.')
      }
    }

    return (
      <section className="mobile-journal-stream" aria-label="Mobile journal stream">
        <header className="mobile-journal-header">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--text-soft)]">A page of your own</p>
            <h1 className="mt-1 font-display text-[27px] leading-tight text-[var(--text)]">What&apos;s on your mind?</h1>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-muted)]">How was your day?</p>
          </div>
          <button type="button" className="mobile-canvas-toggle" onClick={onOpenCanvas}>
            <Maximize2 size={13} /> Open canvas view
          </button>
        </header>

        <div className="mobile-journal-period">
          <div className="journal-scope-switch" role="group" aria-label="Journal scope">
            <button type="button" aria-pressed={scope === 'daily'} className={scope === 'daily' ? 'is-selected' : ''} onClick={() => void onChangeScope('daily')}>Daily</button>
            <button type="button" aria-pressed={scope === 'monthly'} className={scope === 'monthly' ? 'is-selected' : ''} onClick={() => void onChangeScope('monthly')}>Monthly</button>
          </div>
          <label className="journal-period-picker">
            <span>{scope === 'daily' ? 'Day' : 'Month'}</span>
            <input
              type={scope === 'daily' ? 'date' : 'month'}
              value={periodKey}
              onChange={(event) => void onChangePeriod(event.target.value)}
            />
          </label>
        </div>

        <div className="mobile-journal-save-row">
          <button type="button" className="journal-review-button" onClick={onMonthlyReview}>Monthly Review</button>
          <span className="journal-save-status" role="status" aria-live="polite">
            {saveStatus === 'saving' ? 'Saving' : saveStatus === 'error' ? 'Not saved' : 'Saved'}
            {saveStatus === 'error' && <button type="button" onClick={() => void flush()}>Retry</button>}
          </span>
        </div>

        <section className="mobile-journal-writing" aria-label="Journal thoughts">
          <div className="mobile-journal-section-heading">
            <h2>{scope === 'daily' ? "Today's page" : 'This month'}</h2>
            <div className="flex items-center gap-2">
              {primaryText?.text.trim() && (
                <button type="button" onClick={() => pinTextToToday(primaryText.text.trim())}>
                  <Check size={13} /> Pin a line to Today
                </button>
              )}
              <button type="button" onClick={addNote}>+ Add note</button>
            </div>
          </div>
          <textarea
            value={primaryText?.text ?? ''}
            onChange={(event) => updateText(primaryText?.id, event.target.value)}
            onBlur={() => void flush()}
            placeholder="Start anywhere. What would you like to remember?"
            rows={4}
            aria-label="What's on your mind?"
          />
          {primaryText && (
            <button type="button" className="mobile-remove-text" onClick={() => removeElement(primaryText.id)}>
              Remove this note
            </button>
          )}
        </section>

        {additionalText.length > 0 && (
          <section className="mobile-journal-notes" aria-label="Additional notes">
            {additionalText.map((note) => (
              <article key={note.id} className="mobile-journal-note">
                <textarea
                  value={note.text}
                  onChange={(event) => updateText(note.id, event.target.value)}
                  onBlur={() => void flush()}
                  placeholder="Add another thought…"
                  rows={3}
                  aria-label="Additional journal note"
                />
                <div className="mobile-journal-note-actions">
                  <button type="button" onClick={() => pinTextToToday(note.text.trim())} disabled={!note.text.trim()}>
                    <Check size={12} /> Pin to Today
                  </button>
                  <button type="button" aria-label="Remove note" onClick={() => removeElement(note.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        <div className="mobile-journal-photo-heading">
          <div>
            <h2>Photos</h2>
            <p>Keep a small moment beside your words.</p>
          </div>
          <label className="mobile-photo-add">
            <ImagePlus size={14} /> {uploading ? 'Adding…' : 'Add photo'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => void handlePhoto(event)}
            />
          </label>
        </div>
        {photos.length > 0 && (
          <div className="mobile-photo-strip">
            {photos.map((photo) => (
              <article key={photo.id} className="mobile-photo-card">
                <button
                  type="button"
                  className="mobile-photo-preview"
                  onClick={() => setPreviewId(photo.id)}
                  aria-label={`Preview ${photo.caption || photo.alt}`}
                >
                  {imageUrls[photo.id]
                    ? <img src={imageUrls[photo.id]} alt={photo.caption || photo.alt} />
                    : <span>{imageErrors[photo.id] ?? 'Loading photo…'}</span>}
                  <Camera size={14} aria-hidden="true" />
                </button>
                <input
                  type="text"
                  value={photo.caption ?? ''}
                  onChange={(event) => changeCaption(photo.id, event.target.value)}
                  placeholder="Add a caption"
                  aria-label={`Caption for ${photo.alt}`}
                />
                <button type="button" className="mobile-photo-remove" onClick={() => removeElement(photo.id)}>
                  <Trash2 size={12} /> Remove
                </button>
              </article>
            ))}
          </div>
        )}

        <section className="mobile-journal-checkin" aria-label="Mood and energy">
          <div>
            <h2>How are you feeling?</h2>
            <div className="mobile-journal-chips">
              {MOODS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={mood === option.value}
                  className={mood === option.value ? 'is-selected' : ''}
                  onClick={() => updateMood(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h2>Energy</h2>
            <div className="mobile-journal-chips">
              {ENERGIES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={energy === option.value}
                  className={energy === option.value ? 'is-selected' : ''}
                  onClick={() => updateEnergy(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {notice && <p className="journal-canvas-notice" role="status">{notice}</p>}

        {previewPhoto && imageUrls[previewPhoto.id] && (
          <div className="mobile-photo-lightbox" role="presentation" onClick={() => setPreviewId(null)}>
            <section
              role="dialog"
              aria-modal="true"
              aria-label={previewPhoto.caption || previewPhoto.alt}
              onClick={(event) => event.stopPropagation()}
            >
              <button type="button" aria-label="Close photo preview" onClick={() => setPreviewId(null)}>
                <X size={18} />
              </button>
              <img src={imageUrls[previewPhoto.id]} alt={previewPhoto.caption || previewPhoto.alt} />
              {previewPhoto.caption && <p>{previewPhoto.caption}</p>}
            </section>
          </div>
        )}
      </section>
    )
  },
)
