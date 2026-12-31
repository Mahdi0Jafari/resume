const PAPER = '#fffcf4'
const STRIPS = 6
// Neighbouring strips overlap by this many pixels, so no seam shows.
const OVERLAP = 1
// Share of the whole move at which each step ends.
const FIRST_FOLD = 0.36
const SECOND_FOLD = 0.62

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ease = (n: number) => (n < 0.5 ? 4 * n ** 3 : 1 - (-2 * n + 2) ** 3 / 2)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function box(style: Partial<CSSStyleDeclaration>) {
  const el = document.createElement('div')
  Object.assign(el.style, { position: 'absolute', ...style })
  return el
}

/**
 * Half a sheet, hinged along its first edge. Two stiff boards would look like
 * a door, so it is cut into strips that each bend a little: paper curls over.
 */
function flap(
  axis: 'X' | 'Y',
  width: number,
  height: number,
  paper: string,
  front: (offset: number) => HTMLElement
) {
  const down = axis === 'X'
  const size = (down ? height : width) / STRIPS
  const strips: HTMLElement[] = []
  const shades: HTMLElement[] = []
  let parent: HTMLElement | null = null

  for (let i = 0; i < STRIPS; i++) {
    const strip = box({
      left: down ? '0' : `${i ? size : 0}px`,
      top: down ? `${i ? size : 0}px` : '0',
      width: `${down ? width : size}px`,
      height: `${down ? size : height}px`,
      transformStyle: 'preserve-3d',
      transformOrigin: down ? '50% 0' : '0 50%',
    })
    const face = { inset: down ? `-${OVERLAP}px 0` : `0 -${OVERLAP}px`, overflow: 'hidden', backfaceVisibility: 'hidden' }
    const written = box(face)
    written.append(front(i * size))
    const bare = box({ ...face, background: paper, transform: `rotate${axis}(180deg)` })
    for (const side of [written, bare]) {
      side.style.setProperty('-webkit-backface-visibility', 'hidden')
      const shade = box({ inset: '0' })
      side.append(shade)
      shades.push(shade)
      strip.append(side)
    }
    parent?.append(strip)
    parent = strip
    strips.push(strip)
  }

  return {
    el: strips[0],
    turn(t: number) {
      const total = 180 * t
      // The lifted edge leads and the rest follows, flat again at both ends.
      const bend = 78 * Math.sin(Math.PI * t)
      const each = bend / (STRIPS - 1)
      const base = total - bend * 0.75
      // Facing the light it is bright; edge-on it is not. Blending from one
      // joint to the next keeps the curve smooth instead of banded.
      const tone = (angle: number) =>
        `rgba(74,55,32,${(0.3 * (1 - Math.abs(Math.cos((angle * Math.PI) / 180)))).toFixed(3)})`
      strips.forEach((strip, i) => {
        const step = i ? each : base
        strip.style.transform = `rotate${axis}(${down ? step : -step}deg)`
        const from = tone(base + each * (i - 0.5))
        const to = tone(base + each * (i + 0.5))
        // The back is turned over, so its gradient runs the other way.
        shades[i * 2].style.background = `linear-gradient(${down ? 'to bottom' : 'to right'}, ${from}, ${to})`
        shades[i * 2 + 1].style.background = `linear-gradient(${down ? 'to top' : 'to left'}, ${from}, ${to})`
      })
    },
  }
}

/** The shadow a turning flap throws on the half that lies still. */
function castShadow(direction: string) {
  return box({
    inset: '0',
    background: `linear-gradient(${direction}, rgba(74,55,32,.3), rgba(74,55,32,0) 85%)`,
    opacity: '0',
  })
}

/**
 * Folds the written sheet in half twice and carries it to just above his
 * pocket, or, with `open`, brings it back and unfolds it.
 */
export async function foldPaper(sheet: HTMLElement, pocket: HTMLElement, open = false) {
  const host = sheet.parentElement
  if (!host) return
  const w = sheet.offsetWidth
  const h = sheet.offsetHeight
  // The same fibres on both sides of the paper.
  const paper = getComputedStyle(sheet).backgroundImage + ', ' + PAPER

  const picture = (left: number, top: number) => {
    const el = sheet.cloneNode(true) as HTMLElement
    el.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
    el.querySelectorAll('textarea').forEach((n) => {
      n.value = sheet.querySelector('textarea')?.value ?? ''
    })
    Object.assign(el.style, {
      position: 'absolute', visibility: 'visible', animation: 'none', transform: 'none', filter: 'none',
      left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`,
    })
    return el
  }

  const stage = box({
    inset: '0',
    perspective: '1200px',
    perspectiveOrigin: '50% 40%',
    transformOrigin: '25% 25%',
    filter: 'drop-shadow(0 1px 1px rgba(60,42,20,.25)) drop-shadow(0 10px 14px rgba(60,42,20,.2))',
    pointerEvents: 'none',
  })
  stage.inert = true
  stage.setAttribute('aria-hidden', 'true')

  // First fold: the lower half comes up over the upper.
  const first = box({ inset: '0' })
  const upper = box({ left: '0', top: '0', width: '100%', height: '50%', overflow: 'hidden' })
  const upperShadow = castShadow('to top')
  upper.append(picture(0, 0), upperShadow)
  const lower = flap('X', w, h / 2, paper, (offset) => picture(0, -h / 2 - offset + OVERLAP))
  lower.el.style.top = `${h / 2}px`
  first.append(upper, lower.el)

  // Second fold: the right half comes over the left.
  const second = box({ inset: '0' })
  const left = box({ left: '0', top: '0', width: '50%', height: '50%', background: paper })
  const leftShadow = castShadow('to left')
  left.append(leftShadow)
  const right = flap('Y', w / 2, h / 2, paper, () => box({ inset: '0', background: paper }))
  right.el.style.left = `${w / 2}px`
  second.append(left, right.el)

  stage.append(first, second)
  host.append(stage)
  stage.querySelectorAll<HTMLElement>('[role="log"]').forEach((n) => {
    n.scrollTop = n.scrollHeight
  })

  const home = host.getBoundingClientRect()
  const to = pocket.getBoundingClientRect()
  const x = to.left + to.width / 2 - (home.left + w / 4)
  const y = to.top + to.height / 2 - (home.top + h / 4)
  const scaleX = pocket.offsetWidth / (w / 2)
  const scaleY = pocket.offsetHeight / (h / 2)

  const draw = (p: number) => {
    const a = ease(clamp(p / FIRST_FOLD))
    const b = ease(clamp((p - FIRST_FOLD) / (SECOND_FOLD - FIRST_FOLD)))
    const c = ease(clamp((p - SECOND_FOLD) / (1 - SECOND_FOLD)))
    const folding = p < FIRST_FOLD
    first.style.display = folding ? '' : 'none'
    second.style.display = folding ? 'none' : ''
    lower.turn(a)
    right.turn(b)
    upperShadow.style.opacity = String(Math.sin(Math.PI * a))
    leftShadow.style.opacity = String(Math.sin(Math.PI * b))
    const arc = Math.sin(Math.PI * c)
    stage.style.transform =
      `translate(${x * c}px, ${y * c - 34 * arc}px) ` +
      `rotate(${mix(-0.6, 5, c) - 9 * arc}deg) ` +
      `scale(${scaleX ** c}, ${scaleY ** c})`
  }

  draw(open ? 1 : 0)
  sheet.style.visibility = 'hidden'

  const duration = open ? 1150 : 1350
  await new Promise<void>((resolve) => {
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = clamp((now - start) / duration)
      draw(open ? 1 - t : t)
      if (t < 1) requestAnimationFrame(tick)
      else resolve()
    }
    requestAnimationFrame(tick)
    // A hidden tab stops drawing; never leave the visitor without the sheet.
    setTimeout(resolve, duration + 600)
  })

  const finish = () => {
    stage.remove()
    sheet.style.visibility = ''
  }
  if (open) finish()
  // Let the closed sheet paint before its folded copy disappears.
  else setTimeout(finish, 50)
}
