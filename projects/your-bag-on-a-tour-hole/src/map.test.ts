import { expect, it } from "vitest";
import { HOLES } from "./holes.ts";
import { TOUR_BASELINES, getPreset } from "./bag.ts";
import { simulateHole } from "./sim.ts";
import { renderHoleMap, type MapOptions } from "./map.ts";
import { project } from "./projection.ts";

const options: MapOptions = {
  filter: "tee",
  showAmateur: true,
  showPro: true,
  showBoxes: true,
  showYardage: false,
};
it.each(HOLES)("places both 100-play tee clouds on $id", (hole) => {
  const report = simulateHole(
    hole,
    getPreset("dan"),
    TOUR_BASELINES.pga,
    205,
    100,
  );
  const map = renderHoleMap(hole, report, options);
  expect(project(hole, hole.tee)).toEqual({ x: 430, y: 852 });
  expect(project(hole, hole.pin).y).toBeCloseTo(274, -1);
  expect(map).toContain(`/${hole.id}.webp`);
  expect(map.match(/data-shot=/g)).toHaveLength(200);
  expect(map.match(/class="flight"/g)).toHaveLength(10);
  expect(map.match(/class="spread"/g)).toHaveLength(2);
  expect(map).not.toMatch(/NaN|undefined|Infinity/);
});
it("keeps approach filtering and guides independent of player visibility", () => {
  const hole = HOLES[0]!;
  const report = simulateHole(
    hole,
    getPreset("dan"),
    TOUR_BASELINES.kft,
    205,
    100,
  );
  const map = renderHoleMap(hole, report, {
    ...options,
    filter: "approach",
    showPro: false,
    showBoxes: false,
    showYardage: true,
  });
  expect(map).not.toContain('class="spread"');
  expect(map).not.toContain('class="pro"');
  expect(map).toContain("400y");
  expect(map.match(/data-shot=/g)).toHaveLength(
    report.amateur.plays.flatMap((p) =>
      p.shots.filter((s) => s.category === "app"),
    ).length,
  );
});
it("keeps imported club names inside the shot description", () => {
  const hole = HOLES[0]!;
  const report = simulateHole(
    hole,
    getPreset("dan"),
    TOUR_BASELINES.kft,
    205,
    100,
  );
  report.amateur.plays[0]!.shots[0]!.clubShort = '8" <iron>';
  expect(renderHoleMap(hole, report, options)).toContain(
    "8&quot; &lt;iron&gt;",
  );
});
