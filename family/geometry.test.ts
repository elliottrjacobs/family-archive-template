import { describe, expect, it } from "vitest"

import { arrivalFrom, fitRect, FLIGHT_END, flightStart, isOnScreen } from "./geometry"

describe("viewer geometry", () => {
  it("fits a portrait inside an area, centered", () => {
    expect(fitRect({ left: 0, top: 0, width: 1000, height: 500 }, 0.8)).toEqual({ left: 300, top: 0, width: 400, height: 500 })
  })

  it("starts the flight on the tile and ends unclipped", () => {
    const final = { left: 400, top: 40, width: 400, height: 500 }
    const start = flightStart(final, { left: 100, top: 100, width: 132, height: 165 })
    expect(start.transform).toBe("translate(-434.00px, -107.50px) scale(0.33000)")
    expect(flightStart(final, final).transform).toBe("translate(0.00px, 0.00px) scale(1.00000)")
    expect(FLIGHT_END.clipPath).toContain("round 16px")
  })

  it("only flies back to tiles that are mostly on screen", () => {
    const viewport = { w: 1000, h: 800 }
    expect(isOnScreen({ left: 10, top: 10, width: 100, height: 120 }, viewport)).toBe(true)
    expect(isOnScreen({ left: -95, top: 10, width: 100, height: 120 }, viewport)).toBe(false)
  })

  it("points from one relative's tile to the other's", () => {
    expect(arrivalFrom({ x: 0, y: 0 }, { x: 0, y: 300 })).toEqual({ x: 0, y: 1 })
    expect(arrivalFrom(null, { x: 0, y: 300 })).toEqual({ x: 0, y: 0 })
  })
})
