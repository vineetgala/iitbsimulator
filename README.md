# IITB virtual campus

A fan-made, just-for-fun 3D map of the IIT Bombay campus. **Not made or approved by IIT Bombay.** Plain HTML and JavaScript with three.js, no build step.

**[Open the map](https://iitbsimulator.vercel.app)**, on a phone or a computer.

![The campus from above](tex/share.jpg)

Something wrong? Press B, or Menu, "Report a problem". It takes a picture for you. You can also [open an issue](https://github.com/vineetgala/iitbsimulator/issues/new/choose), also when you want something taken out, your name for example.

Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md). You do not need to code: a photo of a place we got wrong is worth a lot.

Run it from this folder, then open http://localhost:8765

    python3 -m http.server 8765

## Views

| Mode | First view | Second view (V) |
| --- | --- | --- |
| Map | Tilted, orbit around a point | From above, like a paper map |
| Drone | Free flight, stops at walls, starts above the trees | |
| Walk | My eyes: first person at 1.6 m | Behind me |
| Cycle | My eyes | Behind me |
| Tum-tum | My seat | Outside |

The camera behind you is a boom tested against walls and ground every frame (`js/views.js`). When something is in the way it swings aside, then shortens, and drops into first person when there is no room. Leaves close to the lens dissolve.

## Things to do on foot

| Key | What it does |
| --- | --- |
| E, or the blue button | Ride a parked or passing cycle or scooter, ride an animal, climb a tree, hop over the campus wall, board a tum-tum, get off |
| E next to a person | Talk. Tap a question (or press 1 to 3), or type one. Ask the way to any place on the map and the route is drawn on the road |
| W, S, Shift | On a mount: go, brake, speed. In a tree: up, down. In the lake: swim, front crawl |
| F, or the fist button | Punch, on foot. Keep pressing for a combination, or hit while running. People reel, fall, flee or hit back |
| Space, or the arrow button | Jump, also on a cycle, a scooter and most animals |
| T, on a cricket ground | Cricket: start a game or join one. Every button in a match shows its key. One person is enough, the computer plays the rest. You can join and leave at any time, between two balls |
| 1 to 5 | Walk, cycle, tum-tum, drone, map |
| H | Hides or shows the see-through buttons on a computer |
| Mouse | Looks around, no button held. Click once to keep it in the game, Esc lets go and opens the menu |
| `moodi` | Cheat code: the Mood Indigo guest list turns up. Type it again to send them off. On a phone, go to Map and type it in the search box |

Solid things are circles and boxes in one grid (`js/solid.js`). Everything that moves is listed there again each frame, so people, animals and vehicles bump into you and each other. Shrubs, flower beds and small signs are left passable on purpose.

## Files

- `index.html`: page and styles
- `js/core.js`: data loading, terrain height, collisions, haze and lamp light
- `js/world.js`: ground, water, roads, sky, time of day (the real time in Mumbai unless you move the slider), rain
- `js/buildings.js`: campus buildings, facade shader, the city around
- `js/trees.js`, `js/species.js`, `js/leaves.js`: 33,000 mapped trees in 12 kinds, 57,000 more scattered on the hills, shrubs and grass. Near ones are models, far ones are pre-rendered pictures
- `js/streets.js`: road edges as measured: fences, railings, hedges, the outer wall, and keeping tree trunks off roads and footpaths
- `js/inside.js`: floors, stairs, walls and ceilings of the buildings you can enter, for you and for the camera
- `data/light.json`: how much daylight reaches each spot inside the places. After changing a place, run `node tools/bake.mjs`
- `js/kit.js`: the building kit: walls with openings, slabs, stairs, vaults, railings, furniture, signs
- `js/places/`: the rebuilt places, one file per group. `index.js` lists them. Each file says which map buildings it opens, what ground it levels, which trees and fences give way, and how to build it
  - `main.js`: Main Building, P. C. Saxena Auditorium (LT PCSA) and the covered corridor between them
  - `som.js`: School of Management, the SOM Well, the bridge, Cafe 92 with its rooftop, the Shack
  - `lhc.js`: Lecture Hall Complexes 1, 2 and 3 and the Shiru deck that joins them on the first floor
  - `lhc2.js`: the Infinite Corridor, Electrical, Girish Gaitonde, Metallurgy, Civil, Mechanical, Humanities, the Seminar Hall
  - `deptb.js`: the Computing Complex, the Gymkhana indoor courts, and notes on departments
  - `land.js`, `land2.js`: Central Library, Convocation Hall, KReSIT, Victor Menezes Convention Centre
  - `sac.js`: old SAC, swimming pool, badminton hall, open-air theatre, sports grounds
  - `hosta.js`: Hostels 1 to 4. `hostel.js`: Hostel 5. `hostb.js`: Hostels 6 to 9 and 21. `hostc.js`: Hostels 10 to 14. `hostd.js`: Hostels 15 to 19 and Tansa House
  - `street.js`: the campus gates, the motto arch, sign boards
- `js/cars.js`: cars, vans and trucks: how they are built and how they drive
- `js/unsure.js`: the "Not verified" notes and the list of them under (i)
- `js/scenes.js`: what people are busy with: the graduation, photographs, dance, football, cricket, the guitar
- `js/tour.js`: the first-visit tour
- `js/missions.js`: the 8:30 dash and Proxy for Gau Mata, the attendance sheet in LA 002 and the line that leads to it
- `js/talk.js`, `js/voices.js`, `js/tales.js`: talking to people, and what they say
- `js/props.js`: benches, bus shelters, cycles, cars, power lines, metro, pipelines
- `js/solid.js`: what is solid, and how far away its edge is
- `js/player.js`: you: walking, bumping into things, riding, climbing, swimming, hopping walls
- `js/moves.js`: the body poses for all of that, and for waving and dancing
- `js/cast.js`: people, cycles, scooters, autos and tum-tums
- `js/beasts.js`: cow, dogs, leopard, crocodile, butterflies, and how they carry you
- `js/profs.js`, `data/profs.json`: faculty boards and real professors: facts from official IIT Bombay pages, with the link, nothing invented
- `js/voices.js`, `js/talk.js`: what people say (insti Hindi with an English meaning) and how a conversation runs
- `js/tales.js`: longer conversations with follow-up questions; how to write one is at the top of the file
- `js/kinds.js`: watchmen, professors, students, joggers and children: clothes, caps, cards, books, and how they stand
- `js/folk.js`: who stands where: posts at hostels, halls and gates, friends talking, children playing tag
- `js/fight.js`: who gets hit, how they take it, and who runs, stares or hits back. Children are left out of it
- `js/fists.js`: punches, footwork, falling and getting up
- `js/codes.js`: the cheat codes, and the animals that follow you. `js/crew.js`: the guests of one of them
- `js/lake.js`: floating water hyacinth that parts around a swimmer, wake and spray
- `js/life.js`: routes, traffic that gives way, wildlife
- `js/sound.js`: all the sound, worked out in code: air, birds, crickets, water, rain, traffic, steps. No recordings
- `js/timeline.js`, `data/timeline.json`: who changed what, and when
- `js/stats.js`: visitor numbers, sent only from the public address. Open the site with `?nocount` to leave your own browser out, and share `?from=some-name` links to see which one people used
- `js/chat.js` and `api/_chat.mjs`: the campus chat. It shows once the host has a Redis database (on Vercel: Storage, Upstash for Redis). `CHAT_ADMIN`, 12 letters or more, is the moderator's password: type `/mod` and the password in the chat to remove and ban, `/pause` and `/resume` to stop and start it
- `campus/`: everybody on one campus. `node campus/local.mjs` serves the map with it on your computer: open the address in two windows and you are two people (`--wifi` lets phones on the same wifi in). `world.mjs` holds the rules (who sees whom, crews, punches, cycles), `worker.mjs` puts the same world on Cloudflare (`npx wrangler deploy` inside `campus/`). Up to 500 people at once; when it is full, down or used up for the day, everybody walks on alone and is told so. The page finds its server in `<meta name="campus">` in `index.html`; only the address in `data-on` uses it, so a copy of the site is on its own until you put your own server and address there
- `js/people.js` draws the others and `js/along.js` does tagging along, following and links. `js/looks.js` is what players can look like
- Cricket, alone against the computer or with others, on the four grounds of the campus. `js/ball.mjs` is how a ball flies, bounces and rolls, the same sum in the browser and on the server. `campus/cricket.mjs` is the game: teams, captains, overs, runs, wickets, power-ups. `js/cricket.js` is playing it, `js/pitch.js` what it looks like, `js/teams.js` the panel with the teams. `node tests/cricket.mjs` checks the rules, `node tests/match.mjs` plays with real browsers
- `node tests/campus.mjs` checks the campus server, `node tests/together.mjs crew` and `node tests/together.mjs rides` do it with real browsers, and `node tests/alone.mjs` breaks the server in every way we could think of
- `js/report.js`: "Report a problem". `api/` and `functions/` pass a report on to a private Discord channel, when `REPORT_WEBHOOK` is set at the host
- `js/split.js`: cuts big meshes into squares, so that only what is in view is drawn
- `js/bodies.js`: puts people and animals together from sculpted parts, plus skin, cloth, hair, fur and scales
- `js/motion.js`: walking and running with planted feet, arms and hands, cycling, sitting, four-legged gaits
- `js/views.js`: cameras
- `js/post.js`: ambient shadow, bloom, sun shafts, film colour
- `js/main.js`: search, labels, directions, modes
- `data/`, `tex/`: the campus, already processed
- `tests/`: `check.mjs` (quick, no browser) and `run.mjs` (tries the map in Chrome)
- `tools/bootmap.mjs`: draws the campus plan of the loading screen again and puts it into `index.html`. Run it after changing roads, buildings or lakes
- `tools/bake.mjs`: saves the daylight again. The Python scripts in `tools/` made the data and are kept for reference. They expect their inputs in sibling folders, so they will not run as they are. `tools/streets.py` holds the measured road widths, footpaths, kerbs, markings and fences and writes them into `data/roads.json`. The exception is `tools/sculpt/`, which makes the people and animals in `data/bodies.json` and needs numpy, scipy and numba. From that folder: `python3 build_h.py`, `python3 beast.py`, then `python3 packup.py ../../data/bodies.json` and `python3 ../shrink_bodies.py`, and put the new file size in `FILES` in `js/core.js`

## Sources

| What | Source | Licence |
| --- | --- | --- |
| Footprints, roads, names, courts, sculptures, benches, power lines, pipelines, metro | OpenStreetMap, December 2026 (`tools/overpass-query.txt`) | ODbL |
| City buildings around the campus | Overture Maps 2026-12-16.0 | ODbL |
| Building heights | Google Open Buildings 2.5D Temporal, 2023 | CC BY 4.0 |
| Colour of ground, roofs and hills, lake weed, lakes further out | Sentinel-2 L2A, 12 December 2026, via Earth Search on AWS. Contains modified Copernicus Sentinel data 2026 | free and open |
| Where there are trees, and how tall | Canopy Height Maps v2, Meta and World Resources Institute, source imagery © Vantor | CC BY 4.0 |
| Mix of species | WWF-India campus biodiversity report 2008-09, https://www.iitb.ac.in/deanpl/images/basic/WWF_Report.pdf | facts only |
| Terrain on campus | Terrain Tiles on AWS (SRTM and others) | see registry.opendata.aws/terrain-tiles |
| Terrain further out | Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA | free with this notice |
| Land cover classes inside `data/terrain.json` (no longer drawn) | ESA WorldCover 2021, contains modified Copernicus Sentinel data | CC BY 4.0 |
| Close-up textures | Poly Haven | CC0 |

The code is under the MIT licence (`LICENSE`). Files in `data/` that come from OpenStreetMap or Overture stay under the ODbL. Details are in [LICENSE-DATA.md](LICENSE-DATA.md).

## Photos looked at, not used

Shapes, colours, road widths, fences and rooms were read off photos, videos and Google Street View by eye and rebuilt from scratch. No photo or frame from them is in this folder. Some Street View pictures are ten years old or more, so a gate or a coat of paint may have changed since.

## Known guesses

- Inside the buildings you can enter, the main spaces follow photos, videos and plans. Rooms with no source stay shut. Spots built on a guess, and spots nobody could verify, carry a note you can switch on under (i). Everything people say is made up.
- Hostels 6 and 9 are shown as last seen in pictures. Whether they still stand is not known.
- Road widths come from Street View and satellite pictures, to about half a metre. Roads nobody has filmed keep a typical width for their kind.

- Satellite heights read low for old hostels under trees and high for towers. `tools/final.py` corrects these from photos.
- About one campus building in four has no reading and uses a typical height for its type. The card says "estimated".
- The survey gives how many trees of each species there are, not where they stand. Each tree gets a likely species from its height and whether it is by a road, near buildings or in the forest.
- Trees outside the detailed area are scattered where the satellite sees forest. Shrubs are invented.
- Windows, most wall colours, rooftop tanks and panels, lamp posts, parked cars, people and traffic are invented. People and animals are generic sculpts, not scans or likenesses of anyone.
- Metro Line 6 is still being built, so it has no trains.
