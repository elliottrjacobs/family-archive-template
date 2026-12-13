import { describe, expect, it } from "vitest"

import { clampCamera, fitCamera, fitScale, glideStep, initialCamera, mixCamera, sliderFraction, sliderScale, toTree, zoomAround } from "./camera"
import { CAMERA, TREE } from "./data"

const tree = { width: 2000, height: 1400 }
const desktop = { w: 1280, h: 800 }
const phone = { w: 375, h: 740 }

describe("camera", () => {
  it("keeps the tree point under the anchor while zooming", () => {
    const camera = { x: 500, y: 400, scale: 0.8 }
    const anchor = { x: 900, y: 150 }
    const before = toTree(anchor, camera, desktop)
    const after = toTree(anchor, zoomAround(camera, 1.6, anchor, desktop), desktop)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it("fits the whole tree on a desktop and opens on the oldest couple on a phone", () => {
    const fit = fitCamera(tree, desktop)
    expect(tree.width * fit.scale).toBeLessThanOrEqual(desktop.w)
    expect(tree.height * fit.scale).toBeLessThanOrEqual(desktop.h)
    expect(initialCamera(tree, desktop, { x: 1000, y: 0, edge: "top" })).toEqual(fit)
    const start = initialCamera(tree, phone, { x: 1000, y: 0, edge: "top" })
    expect(fitScale(tree, phone)).toBeLessThan(CAMERA.readableScale)
    expect(start.scale).toBe(CAMERA.phoneScale)
    expect(start.x).toBe(1000)
    // From someone's point of view, the phone opens on them near the bottom.
    const mine = initialCamera(tree, phone, { x: 400, y: 2000, edge: "bottom" })
    expect((2000 - mine.y) * mine.scale + phone.h / 2).toBeCloseTo(phone.h - 140)
  })

  it("keeps the screen center over the tree", () => {
    const far = clampCamera({ x: -5000, y: 9000, scale: 1 }, tree)
    expect(far.x).toBe(-TREE.margin)
    expect(far.y).toBe(tree.height + TREE.margin)
  })

  it("mixes cameras with the zoom in log space", () => {
    const a = { x: 0, y: 0, scale: 0.5 }
    const b = { x: 100, y: 50, scale: 2 }
    expect(mixCamera(a, b, 0)).toEqual(a)
    expect(mixCamera(a, b, 1).scale).toBeCloseTo(2)
    expect(mixCamera(a, b, 0.5).scale).toBeCloseTo(1)
  })

  it("maps the slider on a log scale, both ways", () => {
    expect(sliderScale(sliderFraction(0.9, 0.3), 0.3)).toBeCloseTo(0.9)
    expect(sliderScale(-1, 0.3)).toBeCloseTo(0.3)
    expect(sliderScale(2, 0.3)).toBeCloseTo(CAMERA.maxScale)
  })

  it("decays a fling to rest", () => {
    let velocity: { x: number; y: number } | null = { x: 30, y: -10 }
    let frames = 0
    while (velocity && frames < 1000) {
      velocity = glideStep(velocity, CAMERA.frameMs).velocity
      frames += 1
    }
    expect(velocity).toBeNull()
    expect(frames).toBeLessThan(200)
  })
})
