# 🗺️ RPG Map & Locations Engine

<p align="center">
  <img src="screenshots/main.jpg" alt="RPG Map & Locations Engine banner" width="100%" />
</p>

<p align="center">
  <b>🇬🇧 English</b> &nbsp;·&nbsp; <a href="README_RU.md">🇷🇺 Русский</a>
</p>

An extension for SillyTavern that brings interactive, AI-generated maps (**regions → locations → rooms**) into your roleplay. Travel with companions or explore solo, unlock doors with inventory items, generate room illustrations across times of day and seasons, track where every character is, listen at doors or read informant letters, launch room trials, and score scenes with browser-synthesized ambience and music.

**Version 1.10.21**

---

## ✨ Features

* 🗺️ **AI Map Builder** — Automatically drafts regions, locations, and rooms from your character cards, lorebooks, or recent chat messages.
* 🧭 **Multi-Map Tabs** — Keep several maps (cities, estates, realms) inside a single chat.
* ✏️ **Visual Editor & Drag-and-Drop** — Add, rename, lock/unlock, reorder, move across regions, or delete any entry right on the map.
* 🖼️ **Room Descriptions, Illustrations & Styles** — Generate or edit room descriptions with literary tone presets, paint room scenes via Image APIs or custom local files, and save custom art style presets.
* 🌤️ **Times of Day & Seasons** — Build lighting (`Morning`, `Day`, `Evening`, `Night`) and seasonal (`Spring`, `Summer`, `Autumn`, `Winter`) variants for any room and let them follow your story clock.
* 🌅 **Chat Background Sync & Scene Transitions** — Update the SillyTavern chat background when entering a room with smooth transitions (*Dissolve*, *Through the dark*, *Living camera*).
* 🧍 **Solo Exploration & `[A]–[D]` Choices** — Step away while your companion waits behind; get clickable `[A]–[D]` action buttons in every reply.
* 🚪 **Locked Doors & Inventory Keys** — Open locked rooms using keys or lockpicks from your companion inventory (`tavern_rpg_engine`).
* 👥 **Who Is Where** — Track every character via manual pins, companion movement, second-model checks, or autonomous **Lives their own life** schedules and daily routines.
* 👂 **Overhearing & Informant Letters** — Listen behind the door of someone in the same building (with optional muffled words) or read editable dispatch letters from afar.
* 🌍 **Bonds, Chronicle & Morning Digest** — Watch off-screen happenings, evolving relationships across the cast, and optional morning notes.
* ⚔️ **Room Trials (Dungeons)** — Turn any room into a multi-step encounter with themed genres, difficulty tiers, a floating objective card, and wax-sealed reward dispatches.
* 🎼 **Procedural Sound & Music** — Lightweight room soundscapes and bar-by-bar scene music synthesized directly in your browser (no audio files or external services needed), plus a Music Library.
* 💾 **Import & Export Maps** — Back up or share map tabs as compact JSON files or full portable archives with embedded room images (SVG data URLs are blocked on import for safety).
* 🌐 **Bilingual Interface** — Switch between English and Russian with one click; easy to extend via `locales/`.

---

## 📦 Installation

### Recommended: Tavern RPG Hub
Install and update **RPG Map & Locations Engine** with one click through **Tavern RPG Hub**.

### Manual Installation
1. Copy the `RPG Map & Locations Engine` folder into:
   ```
   SillyTavern/data/<user>/extensions/
   ```
2. Restart or reload SillyTavern.
3. Open **Extensions → RPG Map Engine (Maps)** and enable **Enable Location Maps**.

---

## ⚙️ Quick Start: APIs & Styles

Open **Extensions → RPG Map Engine (Maps)** to connect your text and image endpoints. Both cloud endpoints (such as OpenRouter) and local OpenAI-compatible servers are supported.

![Setup: Text API, description styles, Image API, and custom art styles](screenshots/en/01-setup-api.png)

1. **Text API Settings** — Enable **Location Maps**, choose your **Interface language**, and enter the **URL**, **API Key** (optional for local servers), and **Model** used to build maps, write descriptions, generate choices, and check character locations.
2. **Room descriptions** — Expand this section to pick a **Room description style** (literary tone remembered per character) or customize the room description prompt.
3. **Image API** — Turn on **Enable AI room images** and choose your **Image API type** (OpenRouter chat image or OpenAI-images compatible endpoints), then fill in the **URL**, **Key**, and **Image model**.
4. **Picture & Custom Art Styles** — Set the image **Size** and type your own **Style** prompt (or save reusable presets under **Style for this chat**, suggest one from the character card, pick a photo frame, and enable **Seasons**).

> 💡 Open any character chat and the 🗺️ map button appears in the bottom-right corner. On a new chat with **Build the map by itself** enabled, the first map is drafted automatically.

---

## 🗺️ Map Editor, Regions, Locations & Rooms

Click the 🗺️ button to open the parchment map notebook.

![Map Editor, multi-map tabs, regions, locations, and rooms](screenshots/en/02-map-editor-regions.png)

1. **Multi-map tabs** — Switch between maps inside the same chat or click **`+`** to create a new city, manor, or realm.
2. **Hierarchy (Region → Location → Room)** — In Editor mode each row shows inline buttons to **rename (`✎`)**, **add a child (`+`)**, **lock/unlock** a room, or **delete (`🗑`)**. Drag and drop rows to reorder them or move rooms and locations into another region.
3. **Editor toggle** — Switch between clean play view and full editing controls.
4. **Add region / Regenerate with AI** — Add a blank region manually or let the AI draft a fresh layout from your character card, lorebook, and chat.

> 📍 **Already standing in a room?** Open the room card and click **`📍 We're here`** beside the title to update the background and AI context instantly without posting a travel message to chat.

---

## 🖼️ Room Descriptions, Art Styles, Times of Day & Seasons

Select any unlocked room to manage its story description, illustration, and lighting or seasonal variants.

![Room photo, description generator, times of day strip, and seasons strip](screenshots/en/03-room-desc-images-seasons.png)

1. **Room illustration** — Displays the active picture pinned to the room card (saved in your browser's `IndexedDB` so chat saves stay compact; you can also pick a local image file with **Pick image from file** or remove it at any time).
2. **Description tools** — Enter an optional creative note, click **Regenerate description (AI)** to write or refresh it in your chosen literary tone, or click **Edit manually**.
3. **Times of Day strip** — Shows `Morning`, `Day ★` (base image marker), `Evening`, and `Night` thumbnails. Click a thumbnail to preview/pin it (click again to return to automatic story clock sync), use **`Make the missing`** to generate absent variants, or open **`⋯`** on any tile to redraw, upload your own file, or delete just that variant.
4. **Seasons strip** — When **Seasons** is enabled in settings, create `Spring`, `Summer`, `Autumn`, and `Winter` variations (including full time-of-day × season cycles when set to **Full cycle**).

With **RPG Scene Card**, the room picture switches automatically as the in-story time of day and season advance.

---

## 🧍 Solo Exploration & Locked Doors

When you leave your companion behind, the map shifts the AI into Game Master mode and attaches clickable choices to each reply.

![Solo exploration settings, clickable A-D choices, and solo status bar](screenshots/en/04-explore-solo.png)

1. **Exploring alone settings** — Choose how **`[A]–[D]` choices** are generated (**Second model (reliable)** is recommended; you can also let the main model write them or turn choices off), set the **Rule depth**, optional dedicated model, **Messages read**, and number of choices (**2–6**).
2. **Action buttons in chat** — Every reply while exploring alone gets a pinned paper card with `[A]–[D]` buttons. Click one to send that move immediately, or press the refresh icon to reroll the suggestions.
3. **Solo bar** — Shows where you are exploring alone and provides a one-click **Return to group** button to rejoin your companion.

> ⚠️ **Model didn't notice you moved alone?** Simply **swipe to regenerate** that reply.
>
> 🔑 **Locked doors & Inventory:** When connected to **Tavern RPG Engine** (`tavern_rpg_engine`), items whose names contain keywords like *key*, *pick*, *ключ*, or *отмычка* unlock sealed rooms (keys succeed ~85% of the time; lockpicks ~10%, up to 2 attempts per door; successful use consumes the item).

---

## 👥 Who Is Where

**Who Is Where** keeps your cast alive even when they are not standing next to you. Open the map and click **`👥`** in the top header.

![Who Is Where panel with character switches, locations, and bonds](screenshots/en/05-who-is-where.png)

1. **`👥` Header button** — Opens the **Who is where** ledger on the right page of the map notebook (click again to return to the selected room).
2. **Character switches** — Five compact toggles beside each name:
   * **Thumbtack (`pin`)** — Locks a location you chose manually so background updates never overwrite it.
   * **Lock (`hold`)** — Keeps a character inside their current room/place even while away.
   * **`🚶` Lives their own life** — Lets the character move around, run errands, visit others, and keep schedules independently between scenes.
   * **`⏰` Daily routine** — Opens a morning / day / evening / night schedule editor (can also follow the clock from **RPG Scene Card**).
   * **`📜` Include in story prompt** — Controls whether this character's overheard scenes and letters are injected as secret knowledge for the main model.
3. **Location & quick actions** — Pick **`with you`**, any room on the map, **`unknown`**, or type a custom off-map place. The round button on the right shows:
   * **`👂`** when the character is in another room of the **same building/region** (listen at the door),
   * **`✉`** when the character is in another building or **far away** (read an informant letter),
   * **`·`** when they are right beside you or unknown.
4. **Bonds between them** — Tracks evolving relationships across the cast (edit or delete any bond directly). Below bonds sit **`Where is everyone?`** (asks the model to update locations from recent messages) and your **Overheard** history list.

> ➕ **Adding & hiding characters:** Type any name in **Add a character…** and click **`+`** to track NPCs who don't have their own card. Clicking **`✕`** deletes custom names or hides card/diary characters (hidden names stay recoverable under the collapsed hidden list).

---

## 👂 Overhearing & Informant Letters

Find out what characters say and do off-screen — either through a crack in the door or via a sealed letter.

![Overhearing settings, door listening card, and wax-sealed dispatch letter](screenshots/en/06-overhear-letters.png)

1. **Auto-check settings** — Under **Who is where · overhearing**, enable **Check who is where by itself** and choose **Every N replies** and **Messages read**. Optional toggles below enable **Portraits on the map**, **Off-screen chronicle**, **Morning summary of the night**, **Bonds between them**, **Guests**, and **Voices from a room nearby**.
2. **Secret knowledge injection** — Turn on **Add what I overheard at doors to the main prompt** and/or **Add letters to the main prompt**, and configure **Depth** and **Last letters**. Your main story model treats these as knowledge the player quietly discovered — characters never know they were overheard, and blurred words stay excluded.
3. **Door card (*middle*)** — Click **`👂`** beside someone in the same building (or on the room card) to crack the door open. Lines appear with optional muffled words; click **`Keep listening`** to continue or **`Not for the story`** to keep the memory out of prompts.
4. **Dispatch letter (*right*)** — Click **`✉`** for someone far away to receive a wax-sealed report. Click **`Edit`** to fix the title, text, or signature right on the paper, **`Another report`** to request a fresh update, or **`Not for the story`** to exclude it.

The last **10** overheard scenes and letters per chat are saved under **Overheard** in **Who is where**, where you can reopen, forget, delete individual entries, or purge forgotten ones.

---

## ⚔️ Room Trials (Dungeons)

Turn any room into a structured, multi-step adventure with a floating objective card and wax-sealed reward dispatches.

![Room Trials settings, floating objective card, and wax-sealed reward dispatch](screenshots/en/07-room-trials.png)

1. **Trials settings** — Enable **Dungeons in rooms**, optionally add them automatically when building a new map, scan combat from **RPG Vitals**, and let trials read the **character card** and **lorebooks**.
2. **Pick dungeons from the card** — Scans your card (and lorebook if enabled) and marks fitting rooms on the open map automatically. You can also click **`Make this room a dungeon`** on any individual room card to pick a **genre** (*danger zone*, *investigation*, *slice of life*, *raid*, *sparring*, *Endless Tower*) and **tier (1–5)**.
3. **Floating objective card (*middle*)** — Once started, the draggable paper card tracks progress pips, the current step goal and hint, enemy and companion HP, and reply counter. It advances automatically as you play; buttons along the bottom let you mark **`Step done`**, step back, retreat/pause, or stop.
4. **Wax-sealed reward dispatch (*right*)** — Clearing a trial opens a letter listing earned items, keys, secrets, gold, XP, or skill points. Toggle any reward you want to leave behind and press **`Take it`** to claim the rest into **Tavern RPG Engine**, **RPG Vitals**, **RPG Diary**, or map trophies.

---

## 🎼 Sound & Procedural Music

A lightweight extra layer synthesized directly in your browser — no audio files, downloads, or external streaming services required. Sound is **off by default** (browsers require a click before audio starts).

![Ambience & music settings and map header audio controls](screenshots/en/08-music-ambience.png)

1. **Room ambience** — Check **Play room ambience** and adjust **Volume**. Rain, wind, fires, crowds, clocks, forests, and period streets are matched from each room's name and description.
2. **Procedural music** — Check **Play music** and adjust **Music volume** for bar-by-bar music adapted to the scene's mood.
3. **Ambience header controls** — Override the active room's soundscape from the dropdown, toggle it on the badge, or edit a custom ambience brief with **`✎`**.
4. **Music header controls** — Pick a mood, click **`🎲`** to reroll the theme, **`✎`** to describe the scene vibe, **`🎼`** to ask the AI to compose parameters, or **`⭐`** to save your favourite theme to the **Music Library** and pin it to the room.

---

## 🎬 Scene Changes, Import & Export

Customize how rooms transition and back up or share your maps between chats and devices.

![Scene change settings, Export tabs, Import tabs, and full rebuild](screenshots/en/09-import-export.png)

1. **Transition style** (*Scene change*) — Pick **Dissolve** (smooth fade), **Through the dark**, or **Living camera** (slow zoom). Picture, room ambience, and music shift together in one beat.
2. **Title card & living background** — Enable **Show the room name on entering** for a brief title card, and **Living background** for a breathing camera, time-of-day light, and drifting dust.
3. **Export maps** — All map data lives inside your chat file. Choose **Export tabs (JSON)** for a tiny backup of structure and web links, or **Export tabs + images (full)** to embed local room images for moving to another device.
4. **Import tabs (JSON)** — Restore a backup or load maps from another chat or player. Imported files are validated safely (only `png`, `jpg`, `webp`, `gif`, `avif`, `http(s)` links, and local `idb:` references are accepted; SVG data URLs and unsafe keys are rejected). Below sits **Fully regenerate the map with AI** if you want a fresh draft from scratch.

* **Suite integration**: Works standalone and connects seamlessly with [**RPG Scene Card**](https://github.com/tavern-rpg-suite/RPG-Scene-Card) (automatic room/time/season sync), **Tavern RPG Engine** (keys & loot), **RPG Vitals** (combat HP, XP, party), **RPG Diary** (NPCs & discoveries), and **RPG Living Scene** (shared character presence).
* **Adding a translation**: Copy `locales/en.js` or `locales/ru.js`, translate every string, and register it in `locales/i18n.js`.

---

## 📁 Project Structure (`v1.10.21`)

```text
RPG Map & Locations Engine/
├── index.js                 # Extension entry point & event wiring
├── suite-core.js            # Shared suite bridge helpers
├── manifest.json            # Extension metadata (v1.10.21)
├── style.css                # Parchment UI & themed settings styling
├── core/
│   ├── api.js               # OpenAI-compatible text API client & routing
│   ├── memoir.js            # Past-days chronicle condensation
│   ├── prompts.js           # Prompt templates
│   ├── state.js             # Chat state, persistence, cast & room helpers
│   └── utils.js             # Escaping, normalization & safe utilities
├── features/
│   ├── ambience.js          # Procedural room soundscapes
│   ├── backdrop.js          # Chat background overlay & transitions
│   ├── images.js            # Image API, IndexedDB cache, times & seasons
│   ├── map-gen.js           # AI map builder & room description styles
│   ├── music.js             # Procedural bar-by-bar music & Music Library
│   ├── overhear.js          # Door overhearing, letters & prompt injection
│   ├── scene-sync.js        # RPG Scene Card location synchronization
│   ├── travel.js            # Solo exploration, choices & locked doors
│   ├── trials.js            # Room trials, objective card & reward dispatches
│   └── world.js             # Who Is Where, routines, bonds & morning digest
├── ui/
│   ├── map-ui.js            # Parchment map modal, editor, tabs & import/export
│   ├── picks.js             # Theme-matched opaque custom dropdowns
│   └── settings-ui.js       # Extension settings panel & live bindings
└── locales/
    ├── i18n.js              # Locale registry & t() helper
    ├── en.js                # English strings (652 keys)
    └── ru.js                # Russian strings (652 keys)
```

---

## 🛠️ Troubleshooting

* **Map icon is missing?** Open a character chat (the icon stays hidden on the SillyTavern home screen) and make sure **Enable Location Maps** is checked.
* **No sound or music?** Enable it under **Ambience**, press **`▶ Try it`**, and click inside the page so the browser unlocks audio playback.
* **AI ignores solo travel?** Swipe to regenerate the response, or click **`📍 We're here`** inside the destination room to sync context silently.
* **Imported map won't show images?** Only safe raster images (`png`, `jpg`, `webp`, `gif`, `avif`), `http(s)` links, and local `idb:` references are accepted. SVG data URLs are blocked for security.
