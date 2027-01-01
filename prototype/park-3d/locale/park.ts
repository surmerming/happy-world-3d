import type { ParkConfig } from "../core/types";
import stops from "./stops.json";

const categories: Record<string, string> = {
  landmark: "Landmarks & shows",
  ocean: "Ocean & ice",
  ride: "Rides",
  family: "Family fun",
  nature: "Nature",
  service: "Food & services",
};
const acts: Record<string, string[]> = {
  dolphin: [
    "Meet the dolphins",
    "Hoop jump",
    "Spin jump",
    "Ball tricks",
    "Parade",
    "Final bow",
  ],
  sealion: [
    "Meet the sea lions",
    "Ball balance",
    "Hoop jump",
    "Spin dance",
    "Final bow",
  ],
  beluga: [
    "Meet the belugas",
    "Synchronized jump",
    "Water spray",
    "High hoop",
    "Duet",
    "Farewell wave",
  ],
  lake: [
    "Welcome fountains",
    "Boat parade",
    "Wall of water",
    "Dancing lights",
    "Fountain finale",
    "Starlight farewell",
  ],
};

// Short display names keep map labels readable on narrow screens.
const attractions: Record<string, [string, string, string, string[]]> = {
  gate: [
    "Entrance Plaza",
    "Start your visit under the clock.",
    "Walk through the arches and follow Main Street past the shops to Central Lake.",
    ["Clock tower", "Photo frame", "Shops"],
  ],
  center_lake: [
    "Central Lake",
    "A water show on the lake.",
    "Watch the boats set off from the shell stage as fountains dance to music.",
    ["Fountains", "Boats", "Lights"],
  ],
  tide_eye: [
    "Tide Eye",
    "Glide from the falls to the crown of the spiral.",
    "Drag to look around. Choose Next stop to pause at a viewpoint or light the pearl to start the show.",
    ["Falls terrace", "Pearl window", "Sky panorama"],
  ],
  polar_world: [
    "Polar World",
    "Meet animals from icy habitats.",
    "Look for penguins, seals and a polar bear among the ice floes, then explore a glowing cave.",
    ["Penguins", "Polar bear", "Ice cave"],
  ],
  ocean_wonder: [
    "Ocean Wonder",
    "Travel from the reef to the deep sea.",
    "Follow the glass to compare the swimming styles of rays, sharks and jellyfish.",
    ["Ocean window", "Rays", "Jellyfish"],
  ],
  beluga_theater: [
    "Beluga Hall",
    "Four belugas under the northern lights.",
    "Watch for synchronized leaps, spinning sprays and a graceful duet.",
    ["Belugas", "Duets", "Aurora"],
  ],
  zipline: [
    "Sky Zipline", "Glide from the Sky Garden to the west side of the forest.",
    "Fly over the railway and look around for snowy peaks and the Ferris wheel.",
    ["Tree canopy", "First person", "Smooth landing"],
  ],
  alpine_slide: [
    "Alpine Slide", "Race down the switchbacks beside Sakura Station.",
    "Lean into the turns. Hold Brake or the space bar to slow down and release to pick up speed.",
    ["Banked turns", "First person", "Manual brake"],
  ],
  ridge_bridge: [
    "Glass Bridge", "Look through the glass floor for the train below.",
    "Follow the ridge between Pine and Sakura stations. Pause, drag to look around or jump to the next stop.",
    ["Glass Bridge", "Sky Garden", "Cliff Deck"],
  ],
  ridge_garden: [
    "Sky Garden", "Follow the blossoms to a green-roofed pavilion.",
    "Follow the ridge between Pine and Sakura stations. Pause, drag to look around or jump to the next stop.",
    ["Glass Bridge", "Sky Garden", "Cliff Deck"],
  ],
  ridge_view: [
    "Cliff Deck", "Look across the treetops toward Central Lake.",
    "Follow the ridge between Pine and Sakura stations. Pause, drag to look around or jump to the next stop.",
    ["Glass Bridge", "Sky Garden", "Cliff Deck"],
  ],
  cable_west: [
    "Pine Skyway", "Ride the cable car from Pine to Sakura.",
    "Look for the pearl in the spiral above the falls. Drag to look around. Stay aboard for the return trip.",
    ["Cable car", "Round trip", "Ridge views"],
  ],
  cable_east: [
    "Sakura Skyway", "Ride the cable car from Sakura to Pine.",
    "Look for the pearl in the spiral above the falls. Drag to look around. Stay aboard for the return trip.",
    ["Cable car", "Round trip", "Ridge views"],
  ],
  treehouse: [
    "Fairy Treehouse Kingdom",
    "Three colorful cottages sit above a railway tunnel formed by giant roots.",
    "Walk from Leaf Library across two rope bridges to Star Lodge and Sun Garden. Take the spiral slide from the far deck down to the pond.",
    ["Cabin walk", "Rope bridges", "Spiral slide"],
  ],
  lighthouse: [
    "Whale Bay Lighthouse",
    "Swing out over the surf beside the striped lighthouse.",
    "Follow the boardwalk to the tower and take a whale seat. Watch for the train below. The beacon turns toward it and the gulls take flight.",
    ["Sky swings", "Reef tunnel", "Rotating beacon"],
  ],
  balloon: [
    "Hot Air Balloon",
    "Lift off from the lawn beside the entrance for a view of the park.",
    "Fly around the park and land back where you started. Drag to look around or tap Face park for a wider view toward the lake.",
    ["Park circuit", "Look around", "Hover for photos"],
  ],
  kitty: [
    "Kitty Dreamland",
    "A giant tabby naps among the cherry blossoms.",
    "Tap the cat for a stretch and a yawn. Watch for one sleepy eye opening when the train goes by. Can you spot the red panda hiding in the flowers?",
    ["Tail arch", "Heart garden", "Mushroom cottages"],
  ],
  flower_wheel: [
    "Cherry Lake",
    "Swan boats glide across the lake as the train passes beneath cherry blossoms.",
    "Ride the Ferris wheel above Cherry Lake. Drag to look around and spot the snowy peaks, waterfalls and roller coaster.",
    ["Ferris wheel", "Swan boats", "Cherry blossom train"],
  ],
  dolphin_theater: [
    "Dolphin Theater",
    "A pool beneath a blue dome.",
    "Take a seat to see dolphins leap through hoops, spin and balance balls.",
    ["Hoops", "Spins", "Ball tricks"],
  ],
  aquarium: [
    "Whale Shark Hall",
    "Meet the biggest fish in the sea.",
    "Follow a spotted giant past rays, green turtles and schools of tiny fish.",
    ["Whale shark", "Turtle", "Reef"],
  ],
  sea_lion_theater: [
    "Sea Lion Theater",
    "Meet the stars of the pool.",
    "Look for balancing tricks, hoop jumps and a spinning dance.",
    ["Sea lions", "Hoops", "Dance"],
  ],
  wetlands: [
    "Bird Paradise",
    "Meet six remarkable birds.",
    "Compare colorful bills, wings and feathers as you explore the aviary.",
    ["Toucan", "Hornbill", "Black swan"],
  ],
  river_rafting: [
    "River Rafting",
    "A river ride through the rainforest.",
    "Launch beside an icy waterfall, splash down the slope and pass under three wooden bridges.",
    ["Rapids", "Bridges", "Waterfall"],
  ],
  underwater_restaurant: [
    "Ocean Café",
    "Dine beneath a glass dome.",
    "Watch rays and turtles swim overhead or relax at a shaded table outside.",
    ["Seafood", "Kids’ meals", "Lake views"],
  ],
  forest: [
    "Forest",
    "A playground beneath an ancient tree.",
    "Find the treehouse, trace the winding slide and light the lanterns.",
    ["Butterflies", "Treehouse", "Fireflies"],
  ],
  savanna: [
    "Savanna", "Meet nine animals on a lakeside boardwalk.",
    "Get off at the Petting Zoo station and follow the path to the giraffe gate. Circle the watering hole to visit the acacia grove, the zebra herd and Lion Rock.",
    ["Giraffe and zebras", "Elephant and hippo pool", "Lion Rock"],
  ],
  petting_zoo: [
    "Petting Zoo",
    "Meet the animals in the meadow.",
    "Visit the alpaca and pony, find the rabbit and offer the animals a treat.",
    ["Feeding", "Goat", "Rabbit"],
  ],
  jungle_coaster: [
    "Pup Rescue Coaster",
    "A fast ride through the treetops.",
    "Join the rescue pups for sweeping turns and steep dives. Switch views to follow the track from above.",
    ["Speed", "Dives", "Turns"],
  ],
  drop_tower: [
    "Drop Tower",
    "A pause high above the park.",
    "Rise 22 meters, hover at the top and drop before bouncing to a gentle stop.",
    ["Heights", "Free fall", "Rebound"],
  ],
  carousel: [
    "Carousel",
    "A gentle ride on a painted horse.",
    "Look around as the horses rise and fall under a canopy of lights.",
    ["Horses", "Lights", "Music"],
  ],
  polar_teacups: [
    "Polar Teacups",
    "Spin around the snowman.",
    "Choose a colorful cup and watch the snowman in his top hat as you whirl past.",
    ["Teacups", "Snowman", "Spinning"],
  ],
  cinema_5d: [
    "5D Cinema",
    "A movie with motion effects.",
    "Take your seat for the film. You can switch motion effects on and off during the show.",
    ["Big screen", "Motion", "Mist"],
  ],
  splash_pad: [
    "Splash Pad",
    "Cool off at the fountains.",
    "Run through water arches, find the hidden jets and make a splash on the colorful mats.",
    ["Jets", "Water arches", "Shade"],
  ],
  cheer_playland: [
    "Playland",
    "A colorful playground for kids.",
    "Explore the climbing tower and rainbow slide, then play in the ball pit.",
    ["Swings", "Slide", "Ball pit"],
  ],
  kids_driving_school: [
    "Pup Rescue Kart",
    "Race three laps in the red kart.",
    "Steer through the golden gates, drift on turns and use the blue arrows to boost.",
    ["Racing", "Drifting", "Boosts"],
  ],
  fossil_dig: [
    "Fossil Dig",
    "Uncover a dinosaur in the sand.",
    "Look for bones and amber under the striped canopy. Brush away sand to reveal more clues.",
    ["Dinosaur", "Amber", "Digging"],
  ],
  family_service: [
    "Family Center",
    "Help for families on the go.",
    "Visit the pink desk for information, stroller rentals, baby care and first aid.",
    ["Help desk", "Strollers", "Baby care"],
  ],
};

export function applyEnglish(config: ParkConfig) {
  Object.assign(config.park, {
    name: "Happy World",
    subtitle: "EXPLORE THE PARK",
    rideLabel: "Pup Express",
    searchPlaceholder: "Find animals, rides or shows…",
  });
  for (const [key, cat] of Object.entries(config.categories))
    cat.name = categories[key];
  for (const station of config.stations)
    station.name = station.nameEn
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  for (const f of config.facilities) {
    const [name, summary, desc, highlights] = attractions[f.id];
    Object.assign(f, {
      name,
      summary,
      desc,
      highlights,
      tags: [config.categories[f.category].name],
    });
    if (!f.interior) continue;
    const room = config.interiors[f.interior];
    room.title = name;
    room.enterLabel = room.show
      ? "Watch show"
      : room.ride
        ? "Start ride"
        : room.film
          ? "Enter cinema"
          : "Explore";
    room.intro = desc;
    if (room.film) room.film.title = "Dunhuang Adventure";
    if (room.ride?.startLabel) room.ride.startLabel = "Board";
    if (room.ride?.statusLabel) room.ride.statusLabel = name + " · Spinning";
    if (room.show) {
      const names = acts[room.show.type];
      room.show.acts.forEach((act, i) => (act.name = names[i]));
    }
    for (const h of room.hotspots ?? []) {
      const key = f.interior + "/" + h.id;
      [h.title, h.desc] = stops[key as keyof typeof stops];
    }
  }
}
