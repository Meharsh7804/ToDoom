import type { CSSProperties } from 'react'
import { COMPANION_MOOD_LABELS, type CompanionMood } from './moods'

export type CompanionSize = 'sm' | 'md' | 'lg' | 'xl'

interface CompanionProps {
  mood?: CompanionMood
  size?: CompanionSize
  /** Accessible description. When omitted the mascot is treated as decorative. */
  alt?: string
  /** Set to false to freeze the gentle idle motion. */
  animated?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * Momo — ToDoom's original, locally drawn SVG companion.
 *
 * The character is intentionally replaceable: colours come from the
 * --companion-* tokens and all motion lives in companion.css, so a future
 * illustrated asset set can swap in without touching consumers.
 */
export function Companion({
  mood = 'idle',
  size = 'md',
  alt,
  animated = true,
  className,
  style,
}: CompanionProps) {
  const active = (value: CompanionMood) => (mood === value ? 'true' : 'false')

  const a11yProps = alt
    ? { role: 'img' as const, 'aria-label': alt }
    : { 'aria-hidden': true as const }

  return (
    <div
      className={['companion', `companion--${size}`, className ?? ''].filter(Boolean).join(' ')}
      data-mood={mood}
      data-mood-label={COMPANION_MOOD_LABELS[mood]}
      data-animated={animated ? 'true' : 'false'}
      style={style}
      {...a11yProps}
    >
      <svg
        className="companion__svg"
        viewBox="0 0 176 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
      >
        {/* Thinking cloud */}
        <g className="companion__think-cloud">
          <rect className="companion__cloud" x="112" y="13" width="54" height="31" rx="15.5" />
          <circle className="companion__cloud-dot companion__cloud-dot--1" cx="126" cy="28.5" r="2.9" />
          <circle className="companion__cloud-dot companion__cloud-dot--2" cx="139" cy="28.5" r="2.9" />
          <circle className="companion__cloud-dot companion__cloud-dot--3" cx="152" cy="28.5" r="2.9" />
        </g>

        {/* Celebration sparkles */}
        <g className="companion__sparks">
          <path
            className="companion__spark companion__spark--1"
            d="M30 36 Q31.4 44.6 40 46 Q31.4 47.4 30 56 Q28.6 47.4 20 46 Q28.6 44.6 30 36 Z"
          />
          <path
            className="companion__spark companion__spark--2"
            d="M149 55 Q150.2 62.8 158 64 Q150.2 65.2 149 73 Q147.8 65.2 140 64 Q147.8 62.8 149 55 Z"
          />
          <path
            className="companion__spark companion__spark--3"
            d="M49 13 Q50 18.8 56 20 Q50 21.2 49 27 Q48 21.2 42 20 Q48 18.8 49 13 Z"
          />
          <circle className="companion__confetti companion__confetti--1" cx="18" cy="88" r="3.2" />
          <circle className="companion__confetti companion__confetti--2" cx="162" cy="96" r="3.6" />
          <rect
            className="companion__confetti companion__confetti--3"
            x="154"
            y="24"
            width="6.4"
            height="6.4"
            rx="1.8"
            transform="rotate(24 157 27)"
          />
          <rect
            className="companion__confetti companion__confetti--4"
            x="22"
            y="68"
            width="6.4"
            height="6.4"
            rx="1.8"
            transform="rotate(-18 25 71)"
          />
        </g>

        {/* Ground shadow */}
        <ellipse className="companion__shadow" cx="82" cy="148" rx="42" ry="7.5" />

        <g className="companion__character">
          {/* Sprout */}
          <g className="companion__sprout">
            <path className="companion__stem" d="M82 40 C82 32 82 26 82 21" />
            <path
              className="companion__leaf companion__leaf--left"
              d="M82 27 C74 14 60 12 51 17 C57 28 71 32 82 27 Z"
            />
            <path
              className="companion__leaf companion__leaf--right"
              d="M82 24 C88 10 103 7 113 11 C108 23 94 29 82 24 Z"
            />
          </g>

          {/* Feet */}
          <rect className="companion__foot companion__foot--left" x="58" y="128" width="21" height="14" rx="7" />
          <rect className="companion__foot companion__foot--right" x="85" y="128" width="21" height="14" rx="7" />

          {/* Arms */}
          <g className="companion__arm companion__arm--left">
            <rect x="23" y="86" width="26" height="13" rx="6.5" />
          </g>
          <g className="companion__arm companion__arm--right">
            <rect x="115" y="86" width="26" height="13" rx="6.5" />
          </g>

          {/* Body */}
          <path
            className="companion__body"
            d="M82 35 C106 35 126 54 128 83 C130 113 110 136 82 136 C54 136 34 113 36 83 C38 54 58 35 82 35 Z"
          />
          <ellipse className="companion__belly" cx="82" cy="113" rx="27" ry="17" />

          {/* Cheeks */}
          <ellipse className="companion__blush" cx="53" cy="98" rx="8" ry="4.6" />
          <ellipse className="companion__blush" cx="111" cy="98" rx="8" ry="4.6" />

          {/* Face: idle */}
          <g className="companion__face companion__face--idle" data-active={active('idle')}>
            <g className="companion__eyes companion__eyes--idle">
              <ellipse className="companion__eye" cx="65" cy="84" rx="5.4" ry="7" />
              <ellipse className="companion__eye" cx="99" cy="84" rx="5.4" ry="7" />
              <circle className="companion__eye-glint" cx="67" cy="81.4" r="1.8" />
              <circle className="companion__eye-glint" cx="101" cy="81.4" r="1.8" />
            </g>
            <path className="companion__mouth-line" d="M75 97 Q82 102.5 89 97" />
          </g>

          {/* Face: happy */}
          <g className="companion__face companion__face--happy" data-active={active('happy')}>
            <path className="companion__eye-line" d="M57 87 Q65 78 73 87" />
            <path className="companion__eye-line" d="M91 87 Q99 78 107 87" />
            <path className="companion__mouth-fill" d="M72 94 Q82 108 92 94 Z" />
          </g>

          {/* Face: thinking */}
          <g className="companion__face companion__face--thinking" data-active={active('thinking')}>
            <path className="companion__brow" d="M57 74 Q64 70 72 73" />
            <ellipse className="companion__eye" cx="65" cy="85" rx="5.4" ry="6.6" />
            <ellipse className="companion__eye" cx="99" cy="85" rx="5.4" ry="6.6" />
            <circle className="companion__eye-glint" cx="67.4" cy="82.3" r="1.8" />
            <circle className="companion__eye-glint" cx="101.4" cy="82.3" r="1.8" />
            <circle className="companion__mouth-o" cx="87" cy="100" r="3.6" />
          </g>

          {/* Face: celebrating */}
          <g className="companion__face companion__face--celebrating" data-active={active('celebrating')}>
            <path className="companion__eye-line" d="M56 86 Q65 75 74 86" />
            <path className="companion__eye-line" d="M90 86 Q99 75 108 86" />
            <path className="companion__mouth-fill" d="M71 93 Q82 112 93 93 Z" />
          </g>
        </g>
      </svg>
    </div>
  )
}
