/** Easing helpers: pure functions of progress (0–1), no DOM. */

export type Ease = (t: number) => number

const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

/** CSS cubic-bezier(x1, y1, x2, y2), solved for x with Newton's method. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const curve = (a: number, b: number, s: number) => {
    const inv = 1 - s
    return 3 * inv * inv * s * a + 3 * inv * s * s * b + s * s * s
  }
  const slope = (a: number, b: number, s: number) => {
    const inv = 1 - s
    return 3 * inv * inv * a + 6 * inv * s * (b - a) + 3 * s * s * (1 - b)
  }
  return (t) => {
    const x = clamp01(t)
    if (x === 0 || x === 1) return x
    let s = x
    for (let i = 0; i < 8; i++) {
      const d = slope(x1, x2, s)
      if (Math.abs(d) < 1e-6) break
      s = clamp01(s - (curve(x1, x2, s) - x) / d)
    }
    return curve(y1, y2, s)
  }
}

export const linearCss = (samples: readonly number[]) => `linear(${samples.join(", ")})`

export const bezierCss = (b: readonly number[]) => `cubic-bezier(${b.join(", ")})`
