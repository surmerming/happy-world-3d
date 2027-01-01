import type { Vector3 } from "three";
import type { Facility } from "../../core/types";
import { seeded } from "../realm/kit";

interface Household {
  size: number;
  budget: number;
  at: string;
  remaining: number;
  preference: string;
}

// Independent of frame rate. The background population uses one record per
// party. A dispatch never separates a child from their companions.
export function attendance(
  facilities: Facility[],
  anchors: Map<string, Vector3>,
) {
  const random = seeded(3481);
  const sites = facilities.map(({ id, category }) => {
    const ride =
      /coaster|tower|rafting|slide|zipline|cable|carousel|teacups|wheel|balloon|driving/.test(
        id,
      );
    const food = id === "underwater_restaurant";
    const capacity = food ? 12 : ride ? 8 : 26;
    const cycle = food ? 65 : ride ? 48 : 22;
    return {
      id,
      category,
      capacity,
      cycle,
      ride,
      food,
      next: Math.ceil(random() * cycle),
      line: [] as Household[],
      admitted: 0,
      people: 0,
      minutes: 0,
    };
  });
  const byId = new Map(sites.map((s) => [s.id, s]));
  const moving: Household[] = Array.from({ length: 264 }, (_, i) => ({
    size: 1 + (i % 4),
    budget: 30,
    at: "gate",
    remaining: 1 + (i % 35),
    preference: sites[i % sites.length].category,
  }));
  const totals = {
    guests: moving.reduce((n, g) => n + g.size, 0),
    tickets: 0,
    meals: 0,
    coins: 0,
    departures: 0,
  };
  let clock = 0;
  function tick(night: boolean, rain: boolean, parade: boolean) {
    for (let i = moving.length - 1; i >= 0; i--) {
      const g = moving[i];
      if (--g.remaining > 0) continue;
      if (g.budget < 2) {
        totals.departures += g.size;
        g.budget = 30;
        g.at = "gate";
        g.remaining = 20;
        continue;
      }
      const current = anchors.get(g.at)!;
      let best = -Infinity,
        goal = sites[0];
      for (const site of sites) {
        if (site.id === g.at) continue;
        const cost = site.food ? 4 : site.ride ? 3 : 1;
        if (cost > g.budget) continue;
        const event =
          (night && /center_lake|tide_eye/.test(site.id)) ||
          (parade && site.id === "gate");
        const shelter =
          rain && /aquarium|restaurant|cinema|theater/.test(site.id);
        const score =
          random() * 6 +
          (site.category === g.preference ? 1 : 0) +
          (event ? 2 : 0) +
          (shelter ? 1.8 : 0) +
          (site.ride ? 0.75 : 0) -
          (site.line.length * 2) / site.capacity -
          current.distanceTo(anchors.get(site.id)!) / 180;
        if (score > best) {
          best = score;
          goal = site;
        }
      }
      goal.line.push(g);
      moving.splice(i, 1);
    }
    for (const site of sites) {
      if (--site.next <= 0) {
        site.next = site.cycle;
        let seats = site.capacity;
        while (site.line.length && site.line[0].size <= seats) {
          const g = site.line.shift()!;
          seats -= g.size;
          site.admitted += g.size;
          g.at = site.id;
          const price = site.food ? 4 : site.ride ? 3 : 1;
          g.budget -= price;
          totals.coins += price * g.size;
          if (site.food) totals.meals += g.size;
          if (site.ride) totals.tickets += g.size;
          g.remaining = site.cycle + 10 + Math.floor(25 * random());
          moving.push(g);
        }
      }
      let seats = site.capacity,
        batches = 0;
      site.people = 0;
      for (const g of site.line) {
        if (g.size > seats) {
          batches++;
          seats = site.capacity;
        }
        seats -= g.size;
        site.people += g.size;
      }
      site.minutes = Math.ceil(
        (site.next + (batches + (seats === 0 ? 1 : 0)) * site.cycle) / 60,
      );
    }
  }
  return {
    byId,
    totals,
    population: () =>
      moving.reduce((n, g) => n + g.size, 0) +
      sites.reduce((n, s) => n + s.people, 0),
    update(dt: number, status: Record<string, unknown>) {
      clock += dt;
      while (clock >= 1) {
        tick(status.lightMode === "night", !!status.rain, !!status.parade);
        clock--;
      }
    },
  };
}
