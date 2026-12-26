import type { CSSProperties } from 'react'
import { COMPANION_MOOD_LABELS, type CompanionMood } from './moods'
import type { CompanionAppearance, CompanionCharacterId } from '../../domain/companion/types'
import type { CompanionGesture, CompanionProp } from '../../domain/companion/behaviour'

export type CompanionSize = 'sm' | 'md' | 'lg' | 'xl'

interface CompanionProps {
  mood?: CompanionMood
  size?: CompanionSize
  /** Accessible description. When omitted the mascot is treated as decorative. */
  alt?: string
  /** Set to false to freeze the gentle idle motion. */
  animated?: boolean
  characterId?: CompanionCharacterId
  appearance?: CompanionAppearance
  /** Non-verbal body pose driven by the shared companion behaviour system. */
  gesture?: CompanionGesture
  /** Optional prop held in the pose (dumbbell, magnifier, gift). */
  prop?: CompanionProp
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
  characterId = 'fox',
  appearance,
  gesture = 'idle',
  prop = 'none',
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
      data-character={characterId}
      data-eye-style={appearance?.eyeStyle ?? 'soft'}
      data-background={appearance?.background ?? 'none'}
      data-accessory={appearance?.accessory ?? 'none'}
      data-gesture={gesture}
      data-prop={prop}
      data-animated={animated ? 'true' : 'false'}
      style={{
        ...style,
        '--companion-body': appearance?.bodyColor,
        '--companion-body-light': appearance?.bodyColor,
        '--companion-body-shade': appearance?.accentColor,
        '--companion-accent': appearance?.accentColor,
      } as CSSProperties}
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

        {/* Sleep zzz */}
        <g className="companion__zzz" aria-hidden="true">
          <path d="M130 15 H141 L130 27 H141" />
          <path d="M148 5 H157 L148 15 H157" />
        </g>

        {appearance?.background && appearance.background !== 'none' && (
          <g className="companion__environment" aria-hidden="true">
            <circle className="companion__environment-glow" cx="82" cy="91" r="63" />
            {appearance.background === 'garden' && <path className="companion__environment-mark" d="M28 126 Q40 108 53 124 M115 124 Q129 105 142 126" />}
            {appearance.background === 'orbit' && <ellipse className="companion__orbit" cx="82" cy="89" rx="69" ry="23" transform="rotate(-22 82 89)" />}
            {appearance.background === 'dusk' && <circle className="companion__moon" cx="132" cy="38" r="9" />}
          </g>
        )}

        {/* Ground shadow */}
        <ellipse className="companion__shadow" cx="82" cy="148" rx="42" ry="7.5" />

        <g className="companion__character">
          {['fox', 'cyber-fox'].includes(characterId) && (
            <g className="companion__ears">
              <path className="companion__ear" d="M47 67 L42 31 Q61 38 68 59 Z" />
              <path className="companion__ear companion__ear--right" d="M98 59 Q105 38 124 31 L119 67 Z" />
              <path className="companion__ear-inner" d="M51 55 L48 40 Q57 44 61 56 Z" />
              <path className="companion__ear-inner" d="M105 56 Q109 44 118 40 L115 55 Z" />
            </g>
          )}
          {characterId === 'bunny' && (
            <g className="companion__ears">
              <ellipse className="companion__ear" cx="63" cy="38" rx="12" ry="30" transform="rotate(-15 63 38)" />
              <ellipse className="companion__ear" cx="101" cy="38" rx="12" ry="30" transform="rotate(15 101 38)" />
              <ellipse className="companion__ear-inner" cx="63" cy="38" rx="5" ry="20" transform="rotate(-15 63 38)" />
              <ellipse className="companion__ear-inner" cx="101" cy="38" rx="5" ry="20" transform="rotate(15 101 38)" />
            </g>
          )}
          {['cat', 'raven'].includes(characterId) && (
            <g className="companion__ears">
              <path className="companion__ear" d="M49 66 L48 32 L73 53 Z" />
              <path className="companion__ear" d="M91 53 L116 32 L115 66 Z" />
              {characterId === 'cat' && <path className="companion__ear-inner" d="M54 53 L53 41 L64 53 Z M100 53 L111 41 L110 53 Z" />}
              {characterId === 'raven' && <path className="companion__feather" d="M81 39 Q71 23 77 17 Q91 25 87 41" />}
            </g>
          )}
          {['bear', 'panda'].includes(characterId) && (
            <g className="companion__ears">
              <circle className="companion__ear" cx="49" cy="53" r="16" />
              <circle className="companion__ear" cx="115" cy="53" r="16" />
              <circle className="companion__ear-inner" cx="49" cy="53" r="7" />
              <circle className="companion__ear-inner" cx="115" cy="53" r="7" />
            </g>
          )}
          {characterId === 'penguin' && <path className="companion__feather" d="M74 41 Q72 25 84 20 Q96 25 94 41" />}
          {characterId === 'dragon' && (
            <g className="companion__ears">
              <path className="companion__horn" d="M50 61 Q42 40 47 27 Q62 37 68 53 Z" />
              <path className="companion__horn" d="M96 53 Q102 37 117 27 Q122 40 114 61 Z" />
            </g>
          )}
          {characterId === 'robot' && (
            <g className="companion__antenna">
              <path d="M82 37 V21" />
              <circle cx="82" cy="17" r="6" />
            </g>
          )}
          {characterId === 'orb' && <ellipse className="companion__orb-ring" cx="82" cy="84" rx="70" ry="26" transform="rotate(-22 82 84)" />}
          {characterId === 'wanderer' && (
            <path className="companion__star" d="M82 13 L86 22 L96 23 L88 29 L91 39 L82 33 L73 39 L76 29 L68 23 L78 22 Z" />
          )}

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

          {characterId === 'panda' && (
            <g className="companion__panda-patches">
              <ellipse cx="65" cy="84" rx="10" ry="13" transform="rotate(28 65 84)" />
              <ellipse cx="99" cy="84" rx="10" ry="13" transform="rotate(-28 99 84)" />
            </g>
          )}
          {characterId === 'penguin' && <ellipse className="companion__penguin-face" cx="82" cy="88" rx="39" ry="36" />}

          {appearance?.accessory === 'scarf' && (
            <g className="companion__scarf">
              <path d="M48 105 Q82 116 116 105 L112 115 Q82 125 52 115 Z" />
              <path d="M99 113 L110 114 L107 132 L98 127 Z" />
            </g>
          )}
          {appearance?.accessory === 'leaf-pin' && (
            <path className="companion__leaf-pin" d="M112 57 Q124 45 133 49 Q129 61 116 63 Z" />
          )}
          {appearance?.accessory === 'growth-bloom' && (
            <g className="companion__growth-bloom">
              <circle cx="121" cy="54" r="4" />
              <circle cx="121" cy="47" r="3.5" />
              <circle cx="127" cy="52" r="3.5" />
              <circle cx="124" cy="59" r="3.5" />
              <circle cx="117" cy="59" r="3.5" />
              <circle cx="114" cy="52" r="3.5" />
            </g>
          )}
          {appearance?.accessory === 'star-pin' && (
            <path className="companion__star-pin" d="M120 44 L123 51 L131 52 L125 57 L127 65 L120 61 L113 65 L115 57 L109 52 L117 51 Z" />
          )}
          {appearance?.accessory === 'glasses' && (
            <g className="companion__glasses">
              <circle cx="65" cy="84" r="11" />
              <circle cx="99" cy="84" r="11" />
              <path d="M76 84 H88 M54 82 L48 78 M110 82 L116 78" />
            </g>
          )}
          {appearance?.accessory === 'halo' && <ellipse className="companion__halo" cx="82" cy="28" rx="23" ry="7" />}
          {appearance?.accessory === 'bow' && (
            <g className="companion__bow">
              <path d="M78 40 Q64 27 61 39 Q63 49 79 44 Z M84 40 Q98 27 101 39 Q99 49 83 44 Z" />
              <circle cx="81" cy="41" r="4" />
            </g>
          )}

          {/* Held props (shared gesture language) */}
          <g className="companion__prop companion__prop--dumbbell" aria-hidden="true">
            <rect className="companion__dumbbell-bar" x="14" y="89" width="28" height="5" rx="2.5" />
            <rect className="companion__dumbbell-weight" x="8" y="79" width="8" height="25" rx="3" />
            <rect className="companion__dumbbell-weight" x="40" y="79" width="8" height="25" rx="3" />
          </g>
          <g className="companion__prop companion__prop--magnifier" aria-hidden="true">
            <circle className="companion__magnifier-lens" cx="138" cy="69" r="14" />
            <path className="companion__magnifier-handle" d="M148 79 L161 95" />
          </g>
          <g className="companion__prop companion__prop--gift" aria-hidden="true">
            <rect className="companion__gift-box" x="122" y="88" width="30" height="25" rx="4" />
            <rect className="companion__gift-lid" x="118" y="81" width="38" height="10" rx="3" />
            <rect className="companion__gift-ribbon" x="133" y="81" width="8" height="32" />
            <path className="companion__gift-bow" d="M137 82 C128 72 120 78 127 84 Z M137 82 C146 72 154 78 147 84 Z" />
          </g>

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
            <g className="companion__eyes">
              <path className="companion__eye-line" d="M57 87 Q65 78 73 87" />
              <path className="companion__eye-line" d="M91 87 Q99 78 107 87" />
            </g>
            <path className="companion__mouth-fill" d="M72 94 Q82 108 92 94 Z" />
          </g>

          {/* Face: thinking */}
          <g className="companion__face companion__face--thinking" data-active={active('thinking')}>
            <path className="companion__brow" d="M57 74 Q64 70 72 73" />
            <g className="companion__eyes">
              <ellipse className="companion__eye" cx="65" cy="85" rx="5.4" ry="6.6" />
              <ellipse className="companion__eye" cx="99" cy="85" rx="5.4" ry="6.6" />
              <circle className="companion__eye-glint" cx="67.4" cy="82.3" r="1.8" />
              <circle className="companion__eye-glint" cx="101.4" cy="82.3" r="1.8" />
            </g>
            <circle className="companion__mouth-o" cx="87" cy="100" r="3.6" />
          </g>

          {/* Face: celebrating */}
          <g className="companion__face companion__face--celebrating" data-active={active('celebrating')}>
            <g className="companion__eyes">
              <path className="companion__eye-line" d="M56 86 Q65 75 74 86" />
              <path className="companion__eye-line" d="M90 86 Q99 75 108 86" />
            </g>
            <path className="companion__mouth-fill" d="M71 93 Q82 112 93 93 Z" />
          </g>

          <g className="companion__face companion__face--excited" data-active={active('excited')}>
            <g className="companion__eyes">
              <path className="companion__eye-line" d="M56 86 Q65 73 74 86 M90 86 Q99 73 108 86" />
            </g>
            <path className="companion__mouth-fill" d="M71 93 Q82 115 93 93 Z" />
          </g>
          <g className="companion__face companion__face--curious" data-active={active('curious')}>
            <g className="companion__eyes">
              <circle className="companion__eye" cx="65" cy="84" r="7" />
              <ellipse className="companion__eye" cx="99" cy="84" rx="5" ry="7" />
            </g>
            <circle className="companion__mouth-o" cx="84" cy="100" r="3" />
          </g>
          <g className="companion__face companion__face--sleepy" data-active={active('sleepy')}>
            <g className="companion__eyes">
              <path className="companion__eye-line" d="M57 86 Q65 92 73 86 M91 86 Q99 92 107 86" />
            </g>
            <path className="companion__mouth-line" d="M76 99 Q82 102 88 99" />
          </g>
          <g className="companion__face companion__face--sad" data-active={active('sad')}>
            <g className="companion__eyes">
              <path className="companion__eye-line" d="M57 88 Q65 82 73 88 M91 88 Q99 82 107 88" />
            </g>
            <path className="companion__mouth-line" d="M73 104 Q82 95 91 104" />
          </g>
          <g className="companion__face companion__face--supportive" data-active={active('supportive')}>
            <g className="companion__eyes">
              <ellipse className="companion__eye" cx="65" cy="84" rx="5" ry="6" />
              <ellipse className="companion__eye" cx="99" cy="84" rx="5" ry="6" />
            </g>
            <path className="companion__mouth-line" d="M74 97 Q82 104 90 97" />
          </g>
          <g className="companion__face companion__face--confused" data-active={active('confused')}>
            <path className="companion__brow" d="M57 76 Q65 71 73 76 M91 78 Q99 76 107 79" />
            <g className="companion__eyes">
              <ellipse className="companion__eye" cx="65" cy="86" rx="5" ry="6" />
              <ellipse className="companion__eye" cx="99" cy="86" rx="5" ry="6" />
            </g>
            <path className="companion__mouth-line" d="M76 101 Q82 96 89 101" />
          </g>
        </g>
      </svg>
    </div>
  )
}
