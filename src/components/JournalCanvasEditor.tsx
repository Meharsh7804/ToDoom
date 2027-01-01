import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ImagePlus,
  Redo2,
  RotateCw,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react'
import {
  compressJournalImage,
  loadJournalImage,
  storeJournalImage,
} from '../services/journalCanvasService'
import { pinHighlightToQuote } from '../services/reflectionService'
import type {
  JournalCanvasDocument,
  JournalCanvasElement,
  JournalFontFamily,
  JournalImageElement,
  JournalEntry,
  JournalPaperStyle,
  JournalScope,
  JournalTextElement,
  Mood,
  Energy,
} from '../types'
import { uid } from '../utils'

const CANVAS_WIDTH = 1000
const CANVAS_HEIGHT = 1200
const GRID_SIZE = 20
const MAX_HISTORY = 30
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

const fontFamilies: Record<JournalFontFamily, string> = {
  sans: 'var(--font-sans)',
  serif: 'Georgia, serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
}

const tintColors: Record<NonNullable<JournalTextElement['stickyTint']>, string> = {
  none: 'transparent',
  yellow: 'rgb(245 225 163 / 72%)',
  blue: 'rgb(187 215 228 / 72%)',
  rose: 'rgb(235 198 194 / 72%)',
}

export interface JournalCanvasEditorHandle {
  flush: () => Promise<boolean>
}

interface JournalCanvasEditorProps {
  scope: JournalScope
  periodKey: string
  initialDocument: JournalCanvasDocument
  initialMood?: Mood
  initialEnergy?: Energy
  userId: string | null
  highlights: Array<{ date: string; text: string }>
  onSave: (
    scope: JournalScope,
    periodKey: string,
    document: JournalCanvasDocument,
    metadata?: Pick<JournalEntry, 'mood' | 'energy'>,
  ) => Promise<void>
}

type PointerMode = 'drag' | 'resize' | 'rotate'

interface PointerGesture {
  id: string
  mode: PointerMode
  pointerId: number
  startClientX: number
  startClientY: number
  startX: number
  startY: number
  startWidth: number
  startHeight: number
  startRotation: number
  startAngle: number
  before: JournalCanvasDocument
  moved: boolean
}

function cloneDocument(document: JournalCanvasDocument): JournalCanvasDocument {
  return {
    ...document,
    elements: document.elements.map((element) => ({ ...element })),
  }
}

function makeTextElement(text: string, zIndex: number, sourceHighlightDate?: string): JournalTextElement {
  return {
    id: uid('journal-text'),
    type: 'text',
    x: 90,
    y: 100,
    width: 600,
    height: 250,
    rotation: 0,
    zIndex,
    text,
    fontFamily: 'sans',
    fontSize: 40,
    color: '#25241f',
    stickyTint: 'none',
    sourceHighlightDate,
  }
}

function changeElement(
  document: JournalCanvasDocument,
  id: string,
  update: (element: JournalCanvasElement) => JournalCanvasElement,
): JournalCanvasDocument {
  return {
    ...document,
    elements: document.elements.map((element) => element.id === id ? update(element) : element),
  }
}

export const JournalCanvasEditor = forwardRef<JournalCanvasEditorHandle, JournalCanvasEditorProps>(
  function JournalCanvasEditor({ scope, periodKey, initialDocument, initialMood, initialEnergy, userId, highlights, onSave }, ref) {
    const [canvas, setCanvas] = useState(initialDocument)
    const canvasRef = useRef(canvas)
    const [mood, setMood] = useState(initialMood)
    const moodRef = useRef(initialMood)
    const [energy, setEnergy] = useState(initialEnergy)
    const energyRef = useRef(initialEnergy)
    const [revision, setRevision] = useState(0)
    const revisionRef = useRef(0)
    const savedRevisionRef = useRef(0)
    const saveTimerRef = useRef<number | null>(null)
    const saveChainRef = useRef<Promise<void>>(Promise.resolve())
    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved')
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [snap, setSnap] = useState(true)
    const [uploading, setUploading] = useState(false)
    const [fileOver, setFileOver] = useState(false)
    const [notice, setNotice] = useState('')
    const [, setHistoryVersion] = useState(0)
    const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
    const [imageErrors, setImageErrors] = useState<Record<string, string>>({})
    const stageRef = useRef<HTMLDivElement>(null)
    const gestureRef = useRef<PointerGesture | null>(null)
    const textEditStartRef = useRef<JournalCanvasDocument | null>(null)
    const pastRef = useRef<JournalCanvasDocument[]>([])
    const futureRef = useRef<JournalCanvasDocument[]>([])

    const selectedElement = canvas.elements.find((element) => element.id === selectedId)
    const selectedText = selectedElement?.type === 'text' ? selectedElement : undefined
    const imageSignature = useMemo(
      () => canvas.elements
        .filter((element): element is JournalImageElement => element.type === 'image')
        .map((element) => `${element.id}:${element.image.storage}:${element.image.id ?? element.image.path ?? ''}`)
        .join('|'),
      [canvas.elements],
    )

    const recordHistory = useCallback((snapshot: JournalCanvasDocument) => {
      pastRef.current = [...pastRef.current.slice(-(MAX_HISTORY - 1)), snapshot]
      futureRef.current = []
      setHistoryVersion((value) => value + 1)
    }, [])

    const markChanged = useCallback((next: JournalCanvasDocument, remember = true) => {
      const current = canvasRef.current
      if (next === current) return
      if (remember) recordHistory(current)
      canvasRef.current = next
      setCanvas(next)
      revisionRef.current += 1
      setRevision(revisionRef.current)
    }, [recordHistory])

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

    const saveNow = useCallback(async (): Promise<boolean> => {
      const revisionToSave = revisionRef.current
      if (revisionToSave === savedRevisionRef.current) return true
      const snapshot = cloneDocument(canvasRef.current)
      const metadata: Pick<JournalEntry, 'mood' | 'energy'> = {}
      if (moodRef.current) metadata.mood = moodRef.current
      if (energyRef.current) metadata.energy = energyRef.current
      setSaveStatus('saving')

      let result = true
      const nextSave = saveChainRef.current.then(async () => {
        try {
          await onSave(scope, periodKey, snapshot, metadata)
          savedRevisionRef.current = Math.max(savedRevisionRef.current, revisionToSave)
          if (savedRevisionRef.current === revisionRef.current) setSaveStatus('saved')
        } catch (error) {
          console.error('[journal] canvas save failed', error)
          setSaveStatus('error')
          result = false
        }
      })
      saveChainRef.current = nextSave
      await nextSave
      return result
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
      }, 700)
      saveTimerRef.current = timer
      return () => window.clearTimeout(timer)
    }, [revision, saveNow])

    useEffect(() => {
      let cancelled = false
      const objectUrls: string[] = []
      const images = canvasRef.current.elements.filter(
        (element): element is JournalImageElement => element.type === 'image',
      )
      const loadImages = async () => {
        const nextUrls: Record<string, string> = {}
        const nextErrors: Record<string, string> = {}
        await Promise.all(images.map(async (image) => {
          try {
            const loaded = await loadJournalImage(image.image)
            nextUrls[image.id] = loaded.url
            if (loaded.revoke) objectUrls.push(loaded.url)
          } catch (error) {
            nextErrors[image.id] = error instanceof Error ? error.message : 'Image is unavailable.'
          }
        }))
        if (!cancelled) {
          setImageUrls(nextUrls)
          setImageErrors(nextErrors)
        } else {
          objectUrls.forEach((url) => URL.revokeObjectURL(url))
        }
      }
      void loadImages()
      return () => {
        cancelled = true
        objectUrls.forEach((url) => URL.revokeObjectURL(url))
      }
    }, [imageSignature])

    const commit = useCallback((update: (current: JournalCanvasDocument) => JournalCanvasDocument) => {
      markChanged(update(canvasRef.current))
    }, [markChanged])

    const addText = useCallback((text = '') => {
      const topZ = canvasRef.current.elements.reduce((top, element) => Math.max(top, element.zIndex), 0)
      const newElement = makeTextElement(text, topZ + 1)
      commit((current) => ({
        ...current,
        elements: [...current.elements, newElement],
      }))
      setSelectedId(newElement.id)
    }, [commit])

    const addHighlight = (text: string, date: string) => {
      const topZ = canvasRef.current.elements.reduce((top, element) => Math.max(top, element.zIndex), 0)
      const newElement = makeTextElement(text, topZ + 1, date)
      newElement.y = Math.min(CANVAS_HEIGHT - newElement.height, 100 + canvasRef.current.elements.length * 36)
      commit((current) => ({ ...current, elements: [...current.elements, newElement] }))
      setSelectedId(newElement.id)
    }

    const addPhoto = async (file: File) => {
      if (!file) return
      setUploading(true)
      setNotice('')
      try {
        const compressed = await compressJournalImage(file)
        const id = uid('journal-image')
        const stored = await storeJournalImage(id, compressed, userId)
        const topZ = canvasRef.current.elements.reduce((top, element) => Math.max(top, element.zIndex), 0)
        const image: JournalImageElement = {
          id: uid('journal-photo'),
          type: 'image',
          x: 120,
          y: 180,
          width: 680,
          height: 480,
          rotation: 0,
          zIndex: topZ + 1,
          image: stored.reference,
          alt: file.name,
        }
        commit((current) => ({ ...current, elements: [...current.elements, image] }))
        setSelectedId(image.id)
        if (stored.warning) setNotice(stored.warning)
      } catch (error) {
        console.error('[journal] could not add image', error)
        setNotice(error instanceof Error ? `Could not add photo: ${error.message}` : 'Could not add this photo.')
      } finally {
        setUploading(false)
      }
    }

    const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (file) void addPhoto(file)
    }

    const duplicateSelected = () => {
      if (!selectedElement) return
      const duplicate = {
        ...selectedElement,
        id: uid(`journal-${selectedElement.type}`),
        x: Math.min(CANVAS_WIDTH - selectedElement.width, selectedElement.x + 36),
        y: Math.min(CANVAS_HEIGHT - selectedElement.height, selectedElement.y + 36),
        zIndex: Math.max(...canvasRef.current.elements.map((element) => element.zIndex), 0) + 1,
      }
      commit((current) => ({ ...current, elements: [...current.elements, duplicate] }))
      setSelectedId(duplicate.id)
    }

    const deleteSelected = () => {
      if (!selectedId) return
      const remaining = canvasRef.current.elements.filter((element) => element.id !== selectedId)
      commit((current) => ({ ...current, elements: remaining }))
      setSelectedId(remaining.at(-1)?.id ?? null)
    }

    const updateSelectedText = (update: Partial<JournalTextElement>) => {
      if (!selectedText) return
      commit((current) => changeElement(current, selectedText.id, (element) =>
        element.type === 'text' ? { ...element, ...update } : element,
      ))
    }

    const changeText = (id: string, text: string) => {
      if (!textEditStartRef.current) textEditStartRef.current = cloneDocument(canvasRef.current)
      const next = changeElement(canvasRef.current, id, (element) =>
        element.type === 'text' ? { ...element, text } : element,
      )
      markChanged(next, false)
    }

    const finishTextEdit = () => {
      const start = textEditStartRef.current
      if (start && JSON.stringify(start) !== JSON.stringify(canvasRef.current)) recordHistory(start)
      textEditStartRef.current = null
    }

    const handleGestureStart = (
      id: string,
      mode: PointerMode,
      event: ReactPointerEvent<HTMLButtonElement>,
    ) => {
      event.preventDefault()
      event.stopPropagation()
      const stage = stageRef.current
      const element = canvasRef.current.elements.find((item) => item.id === id)
      if (!stage || !element) return
      event.currentTarget.setPointerCapture(event.pointerId)
      const rect = stage.getBoundingClientRect()
      const centerX = rect.left + (element.x + element.width / 2) * rect.width / CANVAS_WIDTH
      const centerY = rect.top + (element.y + element.height / 2) * rect.height / CANVAS_HEIGHT
      gestureRef.current = {
        id,
        mode,
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startX: element.x,
        startY: element.y,
        startWidth: element.width,
        startHeight: element.height,
        startRotation: element.rotation,
        startAngle: Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180 / Math.PI,
        before: cloneDocument(canvasRef.current),
        moved: false,
      }
      setSelectedId(id)
      stage.dataset.interacting = 'true'
    }

    const handleGestureMove = (event: ReactPointerEvent<HTMLDivElement>) => {
      const gesture = gestureRef.current
      const stage = stageRef.current
      if (!gesture || !stage || gesture.pointerId !== event.pointerId) return
      event.preventDefault()
      const rect = stage.getBoundingClientRect()
      const dx = (event.clientX - gesture.startClientX) * CANVAS_WIDTH / rect.width
      const dy = (event.clientY - gesture.startClientY) * CANVAS_HEIGHT / rect.height
      const snapValue = (value: number, size = GRID_SIZE) => snap ? Math.round(value / size) * size : value
      gesture.moved = true

      const next = changeElement(canvasRef.current, gesture.id, (element) => {
        if (gesture.mode === 'drag') {
          const x = gesture.startX + dx
          const y = gesture.startY + dy
          return {
            ...element,
            x: Math.max(0, Math.min(CANVAS_WIDTH - element.width, snapValue(x))),
            y: Math.max(0, Math.min(CANVAS_HEIGHT - element.height, snapValue(y))),
          }
        }
        if (gesture.mode === 'resize') {
          const width = Math.max(160, gesture.startWidth + dx)
          const height = Math.max(100, gesture.startHeight + dy)
          return {
            ...element,
            width: Math.min(CANVAS_WIDTH - element.x, snapValue(width)),
            height: Math.min(CANVAS_HEIGHT - element.y, snapValue(height)),
          }
        }
        const centerX = rect.left + (element.x + element.width / 2) * rect.width / CANVAS_WIDTH
        const centerY = rect.top + (element.y + element.height / 2) * rect.height / CANVAS_HEIGHT
        const angle = Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180 / Math.PI
        const angleChange = ((angle - gesture.startAngle + 540) % 360) - 180
        const rotation = gesture.startRotation + angleChange
        return { ...element, rotation: snapValue(rotation, 15) }
      })
      markChanged(next, false)
    }

    const handleGestureEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
      const gesture = gestureRef.current
      if (!gesture || gesture.pointerId !== event.pointerId) return
      if (gesture.moved) recordHistory(gesture.before)
      gestureRef.current = null
      if (stageRef.current) delete stageRef.current.dataset.interacting
    }

    const bringForward = (direction: -1 | 1) => {
      if (!selectedElement) return
      const topZ = Math.max(...canvasRef.current.elements.map((element) => element.zIndex), 0)
      const bottomZ = Math.min(...canvasRef.current.elements.map((element) => element.zIndex), 0)
      commit((current) => changeElement(current, selectedElement.id, (element) => ({
        ...element,
        zIndex: direction > 0 ? topZ + 1 : bottomZ - 1,
      })))
    }

    const undo = () => {
      const previous = pastRef.current.pop()
      if (!previous) return
      futureRef.current = [...futureRef.current, cloneDocument(canvasRef.current)]
      setHistoryVersion((value) => value + 1)
      markChanged(previous, false)
    }

    const redo = () => {
      const next = futureRef.current.pop()
      if (!next) return
      pastRef.current = [...pastRef.current, cloneDocument(canvasRef.current)]
      setHistoryVersion((value) => value + 1)
      markChanged(next, false)
    }

    const addPaperStyle = (paper: JournalPaperStyle) => {
      if (canvasRef.current.paper === paper) return
      commit((current) => ({ ...current, paper }))
    }

    return (
      <section className="journal-canvas-editor" aria-label={`${scope} journal canvas`}>
        <div className="journal-editor-toolbar">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => addText()} className="canvas-toolbar-button">
              <Type size={14} /> + Text
            </button>
            <label className="canvas-toolbar-button cursor-pointer">
              <ImagePlus size={14} /> {uploading ? 'Compressing…' : '+ Photo'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => void handlePhoto(event)}
                disabled={uploading}
              />
            </label>
            <button type="button" onClick={() => bringForward(1)} disabled={!selectedElement}>
              <ArrowUp size={14} /> Bring Forward
            </button>
            <button type="button" onClick={() => bringForward(-1)} disabled={!selectedElement}>
              <ArrowDown size={14} /> Send Back
            </button>
            <button type="button" aria-pressed={snap} onClick={() => setSnap((enabled) => !enabled)}>
              {snap ? <Check size={14} /> : null} Snap
            </button>
            <button type="button" onClick={undo} disabled={pastRef.current.length === 0}>
              <Undo2 size={14} /> Undo
            </button>
            <button type="button" onClick={redo} disabled={futureRef.current.length === 0}>
              <Redo2 size={14} /> Redo
            </button>
          </div>
          <span className="journal-save-status" role="status" aria-live="polite">
            {saveStatus === 'saving' ? 'Saving' : saveStatus === 'error' ? 'Not saved' : 'Saved'}
            {saveStatus === 'error' && (
              <button type="button" onClick={() => void flush()} className="ml-2 text-[var(--accent)]">Retry</button>
            )}
          </span>
        </div>

        <div className="journal-paper-tools" aria-label="Canvas paper style">
          {([
            ['blank', 'Blank'],
            ['dots', 'Dot grid'],
            ['ruled', 'Ruled'],
          ] as const).map(([paper, label]) => (
            <button
              key={paper}
              type="button"
              aria-pressed={canvas.paper === paper}
              onClick={() => addPaperStyle(paper)}
              className={canvas.paper === paper ? 'is-selected' : ''}
            >
              {label}
            </button>
          ))}
        </div>

        {selectedText && (
          <div className="journal-text-tools" aria-label="Selected text formatting">
            <label>
              Font
              <select
                value={selectedText.fontFamily}
                onChange={(event) => {
                  const value = event.target.value
                  if (value === 'sans' || value === 'serif' || value === 'mono') {
                    updateSelectedText({ fontFamily: value })
                  }
                }}
              >
                <option value="sans">Sans</option>
                <option value="serif">Serif</option>
                <option value="mono">Mono</option>
              </select>
            </label>
            <label>
              Size
              <input
                type="range"
                min="28"
                max="72"
                step="1"
                value={selectedText.fontSize}
                onChange={(event) => updateSelectedText({ fontSize: Number(event.target.value) })}
              />
              <span>{selectedText.fontSize}px</span>
            </label>
            <label>
              Color
              <input
                type="color"
                value={selectedText.color}
                aria-label="Text color"
                onChange={(event) => updateSelectedText({ color: event.target.value })}
              />
            </label>
            <label>
              Sticky
              <select
                value={selectedText.stickyTint ?? 'none'}
                onChange={(event) => {
                  const value = event.target.value
                  if (value === 'none' || value === 'yellow' || value === 'blue' || value === 'rose') {
                    updateSelectedText({ stickyTint: value })
                  }
                }}
              >
                <option value="none">None</option>
                <option value="yellow">Yellow</option>
                <option value="blue">Blue</option>
                <option value="rose">Rose</option>
              </select>
            </label>
          </div>
        )}

        <div
          className="journal-canvas-frame"
          data-file-over={fileOver}
          onDragEnter={(event) => {
            event.preventDefault()
            setFileOver(true)
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            const target = event.relatedTarget
            if (!(target instanceof Node) || !event.currentTarget.contains(target)) setFileOver(false)
          }}
          onDrop={(event) => {
            event.preventDefault()
            setFileOver(false)
            if (uploading) return
            const file = Array.from(event.dataTransfer.files).find((item) => item.type.startsWith('image/'))
            if (file) void addPhoto(file)
            else setNotice('Drop an image file to add a photo to this page.')
          }}
        >
          <div
            ref={stageRef}
            className="journal-canvas-stage"
            data-paper={canvas.paper}
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) setSelectedId(null)
            }}
            onPointerMove={handleGestureMove}
            onPointerUp={handleGestureEnd}
            onPointerCancel={handleGestureEnd}
          >
            {canvas.elements.length === 0 && (
              <p className="journal-canvas-placeholder">Start with a thought, a photo, or a line worth keeping.</p>
            )}
            {[...canvas.elements]
              .sort((a, b) => a.zIndex - b.zIndex)
              .map((element) => (
                <div
                  key={element.id}
                  className={`journal-canvas-element ${selectedId === element.id ? 'is-selected' : ''}`}
                  style={{
                    left: `${element.x / CANVAS_WIDTH * 100}%`,
                    top: `${element.y / CANVAS_HEIGHT * 100}%`,
                    width: `${element.width / CANVAS_WIDTH * 100}%`,
                    height: `${element.height / CANVAS_HEIGHT * 100}%`,
                    zIndex: element.zIndex,
                    transform: `rotate(${element.rotation}deg)`,
                  }}
                  onPointerDown={() => setSelectedId(element.id)}
                >
                  {element.type === 'text' ? (
                    <textarea
                      value={element.text}
                      aria-label="Journal text block"
                      placeholder="Write freely…"
                      onFocus={() => {
                        setSelectedId(element.id)
                        if (!textEditStartRef.current) textEditStartRef.current = cloneDocument(canvasRef.current)
                      }}
                      onChange={(event) => changeText(element.id, event.target.value)}
                      onBlur={finishTextEdit}
                      style={{
                        fontFamily: fontFamilies[element.fontFamily],
                        fontSize: `calc(${element.fontSize} * 1cqw)`,
                        color: element.color,
                        backgroundColor: tintColors[element.stickyTint ?? 'none'],
                      }}
                    />
                  ) : (
                    imageUrls[element.id]
                      ? (
                        <div className="journal-canvas-image-content">
                          <img src={imageUrls[element.id]} alt={element.caption || element.alt} draggable={false} />
                          {element.caption && <span>{element.caption}</span>}
                        </div>
                      )
                      : <div className="journal-image-placeholder">{imageErrors[element.id] ?? 'Loading image…'}</div>
                  )}
                  {selectedId === element.id && (
                    <>
                      <div className="journal-element-tools">
                        <button type="button" className="canvas-icon-button" aria-label="Move block" onPointerDown={(event) => handleGestureStart(element.id, 'drag', event)}>
                          <span aria-hidden="true">⠿</span>
                        </button>
                        <button type="button" className="canvas-icon-button" aria-label="Rotate block" onPointerDown={(event) => handleGestureStart(element.id, 'rotate', event)}>
                          <RotateCw size={13} />
                        </button>
                        <button type="button" className="canvas-icon-button" aria-label="Duplicate block" onClick={duplicateSelected}>
                          <Copy size={13} />
                        </button>
                        <button type="button" className="canvas-icon-button is-danger" aria-label="Delete block" onClick={deleteSelected}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="canvas-resize-handle"
                        aria-label="Resize block"
                        onPointerDown={(event) => handleGestureStart(element.id, 'resize', event)}
                      />
                    </>
                  )}
                </div>
              ))}
          </div>
        </div>

        <section className="journal-canvas-checkin" aria-label="Journal mood and energy">
          <div>
            <h2>How are you feeling?</h2>
            <div className="journal-canvas-chips">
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
            <div className="journal-canvas-chips">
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

        {notice && <p role="status" className="journal-canvas-notice">{notice}</p>}

        <section className="journal-highlights-strip">
          <details>
            <summary>Highlights from this month <span>{highlights.length}</span></summary>
            <div className="journal-highlight-rail">
              {highlights.length === 0 && <p>No highlights saved for this month yet.</p>}
              {highlights.map((highlight) => (
                <article key={`${highlight.date}-${highlight.text}`} className="journal-highlight-card">
                  <time>{highlight.date}</time>
                  <p>{highlight.text}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => addHighlight(highlight.text, highlight.date)}>
                      Drop on canvas
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotice(
                        pinHighlightToQuote(highlight.date)
                          ? 'Pinned to your monthly line.'
                          : 'This highlight is no longer available.',
                      )}
                    >
                      Pin to Quote
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </details>
        </section>
      </section>
    )
  },
)
