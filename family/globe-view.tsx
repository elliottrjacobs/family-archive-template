"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { BirthPins, type Birthplace } from "./birth-pins";
import { memories, people, places } from "./data";
import type { GlobeEngine } from "./globe-engine";
import { GlobeExplorer } from "./globe-explorer";
import { JourneyCards } from "./journey-cards";
import {
  familyPlaces,
  everyLeg,
  legsOf,
  memoriesOf,
  placesOf,
  stopsOf,
  type PlaceFilter,
} from "./journeys";
import { PlaceSheet } from "./place-sheet";
import type { Relations } from "./relations";
import { useGlobeEngine } from "./use-globe-engine";

type Props = {
  relations: Relations;
  /** Whose journey is shown; null shows everyone's recorded places. */
  selected: string | null;
  /** The other view is showing: fade out and ignore input. */
  hidden: boolean;
  /** The viewer or a memory is open on top. */
  covered: boolean;
  onSelect: (id: string | null) => void;
  onOpen: (id: string) => void;
  onReady: (engine: GlobeEngine | null) => void;
};

/** The map view: a dotted globe with recorded places, or one person's journey across it. */
export function GlobeView({
  relations,
  selected,
  hidden,
  covered,
  onSelect,
  onOpen,
  onReady,
}: Props) {
  const [sheet, setSheet] = useState<Birthplace | null>(null);
  const [sheetSelection, setSheetSelection] = useState(selected);
  // Selection can change outside this view, through the top picker or history.
  // Reset the transient list before rendering the new person's journey.
  if (sheetSelection !== selected) {
    setSheetSelection(selected);
    setSheet(null);
  }
  const sheetTrigger = useRef<HTMLElement | null>(null);
  const openSheet = (group: Birthplace) => {
    sheetTrigger.current = document.activeElement as HTMLElement | null;
    setSheet(group);
  };
  const closeSheet = () => {
    setSheet(null);
    // Wait until the search panel is visible and no longer inert.
    requestAnimationFrame(() => {
      const trigger = sheetTrigger.current;
      if (trigger?.isConnected && !trigger.closest("[inert]")) trigger.focus({ preventScroll: true });
    });
  };
  const [filter, setFilter] = useState<PlaceFilter>("all");
  // The archive's data arrives with the page, so these are worked out once it has.
  const groups = useMemo(() => familyPlaces(people, places, filter), [filter]);
  const legs = useMemo(() => everyLeg(people, places), []);
  const { stageRef, hostRef, overlayRef, engineRef, unavailable } = useGlobeEngine(() => {
    setSheet(null);
    onSelect(null);
  }, onReady);
  const person = selected ? relations.get(selected) : null;
  const stops = useMemo(
    () => (person ? stopsOf(person, places) : []),
    [person],
  );

  // Draw the journey (or everyone's moves), then let the engine pick up the new pins and cards.
  // (After the engine hook's own effect, so the engine exists on the first run.)
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (person) {
      engine.draw(
        [],
        legsOf(stops).map((leg) => ({ from: leg.from.at, to: leg.to.at })),
        true,
      );
    } else engine.draw([], filter === "all" ? legs : [], false);
    engine.refresh();
  }, [engineRef, legs, stops, person, filter, groups]);

  // A cluster zooms in until its places separate; then a place with one person shows their journey, otherwise a list.
  const pick = (group: Birthplace, pin: HTMLElement) => {
    const engine = engineRef.current;
    if (!engine) return;
    const cluster = pin.hasAttribute("data-cluster");
    if (cluster && engine.zoomInOn(group.at)) return;
    const together = [...new Map(engine
      .membersOf(pin)
      .flatMap((place) => groups.find((g) => g.place === place)?.people ?? []).map((p) => [p.id, p])).values()];
    if (together.length === 1) onSelect(together[0].id);
    else openSheet({ ...group, near: cluster, people: together });
  };

  return (
    <>
      <div
        ref={stageRef}
        className="fg-stage"
        role="group"
        aria-label="Family globe. Arrow keys turn; plus and minus zoom."
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          const steps: Record<string, [number, number]> = { ArrowLeft: [-70, 0], ArrowRight: [70, 0], ArrowUp: [0, -70], ArrowDown: [0, 70] };
          if (steps[event.key]) { event.preventDefault(); engineRef.current?.pan(...steps[event.key]); }
        }}
        inert={hidden || covered}
        data-hidden={hidden || undefined}
      >
        <div ref={hostRef} className="fg-host" />
        <div
          ref={overlayRef}
          className="fg-overlay"
          data-journey={person ? "" : undefined}
        >
          {person ? (
            <JourneyCards
              key={person.id}
              person={person}
              places={placesOf(stops)}
              memories={memoriesOf(person.id, memories)}
              onOpen={onOpen}
            />
          ) : (
            <BirthPins groups={groups} filter={filter} onPick={pick} />
          )}
        </div>
      </div>
      {!hidden && !covered && <div hidden={Boolean(sheet)} inert={Boolean(sheet)}><GlobeExplorer
        key={person?.id ?? "everyone"}
        groups={groups} people={people} filter={filter} onFilter={setFilter}
        person={person} stops={stops} unavailable={unavailable}
        onPlace={(group) => { engineRef.current?.frame([group.at]); openSheet(group); }}
        onSelect={onSelect} onOpen={onOpen} onStop={(stop) => engineRef.current?.frame([stop.at])}
      /></div>}
      {/* Outside the stage, so a tap on the sheet isn't a tap on the globe. */}
      {sheet && !person && !hidden && !covered && (
        <PlaceSheet
          key={sheet.place}
          group={sheet}
          filter={filter}
          onPick={(id) => {
            setSheet(null);
            onSelect(id);
          }}
          onClose={closeSheet}
        />
      )}
    </>
  );
}
