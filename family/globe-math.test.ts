import { describe, expect, it } from "vitest"

import { clampGlobe, facing, frame, homeCamera, mixGlobe, project, radiusPx, scaleFor, wrap } from "./globe-math"

const viewport = { w: 1280, h: 800 }

describe("globe math", () => {
  it("puts the place it faces in the middle of the screen, in front", () => {
    for (const place of [[42.36, -71.06], [51.9, -8.47], [-33.9, 151.2], [0, 0]] as [number, number][]) {
      const at = project(place, { ...facing(place), scale: 1 }, viewport)
      expect(at.x).toBeCloseTo(640)
      expect(at.y).toBeCloseTo(400)
      expect(at.visible).toBe(true)
    }
  })

  it("hides places round the back, and puts north up and east right", () => {
    const camera = { ...facing([0, 0]), scale: 1 }
    expect(project([0, 180], camera, viewport).visible).toBe(false)
    expect(project([30, 0], camera, viewport).y).toBeLessThan(400)
    expect(project([0, 30], camera, viewport).x).toBeGreaterThan(640)
  })

  it("converts between scale and radius in pixels", () => {
    expect(radiusPx(scaleFor(300, viewport), viewport)).toBeCloseTo(300)
  })

  it("turns the short way round", () => {
    expect(wrap(3 * Math.PI)).toBeCloseTo(-Math.PI)
    const mid = mixGlobe({ phi: 3, theta: 0, scale: 1 }, { phi: -3, theta: 0, scale: 4 }, 0.5)
    expect(Math.abs(wrap(mid.phi))).toBeGreaterThan(3)
    expect(mid.scale).toBeCloseTo(2)
  })

  it("frames journeys closer the smaller they are, within limits", () => {
    const wide = frame([45, -40], 40, viewport)
    const narrow = frame([42, -71], 2, viewport)
    expect(narrow.scale).toBeGreaterThan(wide.scale)
    expect(clampGlobe({ phi: 0, theta: 3, scale: 1e6 }, viewport)).toEqual(clampGlobe({ phi: 0, theta: 1.2, scale: 1e9 }, viewport))
    expect(homeCamera(viewport).scale).toBeGreaterThan(0)
  })
})
