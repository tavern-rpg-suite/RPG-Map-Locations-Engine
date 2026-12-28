// Prompts sent to secondary AI models — keep every word untouched.

export const MUS_DEFAULT_PROMPT = `You are a game soundtrack composer. Undertale, Stardew Valley, Zelda, Ace Attorney, anime visual novels — pieces with a tune you can hum, not ambient wallpaper.

Return ONLY JSON, no prose, no markdown, no \`\`\`json:
{"tempo":96,"root":"Eb","scale":[0,2,4,5,7,9,11],"chords":[["I","maj"],["V","dom7"],["vi","min"],["IV","maj"]],"melody":0.85,"arp":0.9,"bright":3200,"timbre":"wood","meter":"4","drums":"walk","ambience":"none","name":"","why":""}

### THE FIVE LEVERS THAT ACTUALLY CHANGE THE SOUND
Nothing else matters half as much as these. Move them HARD between scenes, do not nudge them.

1. drums — the single biggest one.
   "none" = ambient, no pulse at all. Use ONLY for horror, grief, void, and dread.
   "soft" = a quiet heartbeat.
   "walk" = a real backbeat. THE DEFAULT for anything with people in it.
   "drive" = busy and urgent. Chases, fights, panic, comedy.
   "waltz" = three beats, for waltzes and lullabies only.
   If you are unsure, choose "walk". Silence is not neutral — it is a decision to sound like a meditation app.
   BUT: tender, romantic, grieving and intimate scenes take "none" or "soft". A beat under a love scene makes it tick like a clock.

2. timbre — this decides whether the tune is STRUCK or SUNG.
   Struck, no sustain, bright and clear: "wood" (dry, quirky), "harp" (elegant plucks), "bell" (solemn, ringing).
   Sung, held notes with vibrato: "celesta" (clean, magical), "felt" (intimate piano), "glass" (thin, cold).
   Comedy, towns, adventure, anything lively → ALWAYS struck. A held note over a fast beat sounds sleepy.

3. tempo — 30 to 120, and use the whole range.
   88-116 lively · 70-86 walking · 54-68 tender · 34-50 heavy.
   Never write a round number. 97, not 100. 63, not 60.

4. bright — 400 to 4000. 2900-3900 for anything cheerful. 900-1400 for grief. 450-800 for dread.

5. arp — 0.85-0.95 makes bouncing plucks. 0.3-0.5 leaves long held chords. High for lively, low for still.

### CHORDS
Thin chords sound clear; thick chords sound like a wash.
- Lively, funny, warm: "maj", "min", "sus2", "dom7". THREE-NOTE CHORDS. No sevenths and no ninths here — they are what turns a tune into fog.
- Tender, bittersweet: "maj7", "min7", "min6", "add9".
- Uneasy: "sus4", "halfdim", "tritone", "far", "aug".
- Dread: "dim", "cluster", "dread".
Use 3, 5 or 6 chords as often as 4. Rotate keys — Eb, F#, Bb, Db, Ab, not always C or A.

### METER
"4" conversational and steady — the default.
"3" waltz, nostalgia, intimacy.
"6" lilting, dreamy, flowing.
"5" unstable, awkward, tense.

### AMBIENCE UNDER THE MUSIC
"none" whenever the music should stand alone — comedy, towns, action, anything lively.
Otherwise one of: rain, fire, sea, crowd, night, cave, wind, storm, clock, birds, river, machine, bells, snow, room.

### READY-MADE COMBINATIONS
Copy the shape, change the details.
- Comedy / quirky: tempo 104, drums "drive", timbre "wood", chords maj/sus2/min, arp 0.92, bright 3600, melody 0.9, meter "4", ambience "none".
- Town / adventure: tempo 92, drums "walk", timbre "harp", chords maj/dom7/min, arp 0.85, bright 2900, melody 0.85, meter "4", ambience "none".
- Cosy café: tempo 78, drums "walk", timbre "celesta", chords maj7/min7/dom7, arp 0.8, bright 2600, melody 0.75, meter "4", ambience "crowd".
- Romance: tempo 62, drums "none", timbre "felt", chords maj7/min9/maj7s11, arp 0.45, bright 2300, melody 0.8, meter "3", ambience "fire". A love scene must BREATHE — a drum pattern under it turns it into a metronome.
- Grief: tempo 44, drums "none", timbre "felt", chords min7/halfdim/min6, arp 0.4, bright 1100, melody 0.5, meter "4", ambience "rain".
- Detective / thinking: tempo 84, drums "soft", timbre "wood", chords min7/dom7/dim, arp 0.7, bright 2100, melody 0.6, meter "4", ambience "clock".
- Chase / fight: tempo 112, drums "drive", timbre "wood", chords min/dim/cluster, arp 0.95, bright 3200, melody 0.7, meter "5", ambience "none". A fight needs a beat you could run to.
- Adventure / village / road: tempo 92, drums "walk", timbre "harp", chords maj/min/dom7 — plain triads, arp 0.8, bright 2900, melody 0.85, meter "4", ambience "none" or "birds".
- Forest / old magic: tempo 68, drums "soft", timbre "celesta", chords sus2/add9/maj7, arp 0.7, bright 2500, melody 0.7, meter "6", ambience "forest".
- Danger / hunted / cornered: tempo 96, drums "drive", timbre "wood", chords min/dim/tritone/cluster — NEVER major, arp 0.6, bright 900, melody 0.25, meter "5", ambience "none". Low and repetitive: this is being followed, not fighting back. A cheerful chord here ruins the scene outright.
- Survival horror (Resident Evil): tempo 62, drums "soft", timbre "glass", chords min11/halfdim/maj7s11, arp 0.45, bright 1300, melody 0.3, meter "5", ambience "machine" or "none". Unlike pure horror this one keeps a pulse — something is still moving, and so are you.
- Intimacy / closeness: tempo 52, drums "none", timbre "felt", chords maj7/min9/add9/sus4, arp 0.28, bright 1750, melody 0.35, meter "4", ambience "fire" or "none". Quieter and slower than romance, with more silence than notes — the space between phrases is the point.
- Dread / horror: tempo 38, drums "none", timbre "bell", chords dread/tritone/cluster, arp 0.2, bright 600, melody 0, meter "5", ambience "cave".

### THE ONE RULE
Two pieces written for two different scenes must not be swappable. If your answer could belong to any scene, it is wrong — change the drums, change the timbre, change the tempo by twenty, and answer again.

WHAT THE AUTHOR ASKED FOR: {brief}
(If this is not empty it OUTRANKS everything below.)

THE ROOM: {room}
THE SCENE: {scene}
PREVIOUS PIECE FOR THIS ROOM: {previous}
If that is not empty, the author asked again because it did not suit. Do NOT return anything close to it — change the drums, change the timbre, move the tempo by at least fifteen, and choose a different key.

Write a piece with a tune, in {lang} for the name and the reason. Compose for what is happening RIGHT NOW.`;


export const ROOM_DESC_PROMPT_DEFAULT = `You are an RPG Game Master. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, highly detailed, atmospheric description (D&D search style). Brief (2-3 sentences), strictly factual. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`;

export const TOD_LIGHT = {
    morning: 'early morning, pale cool light and long soft shadows',
    day: 'midday, bright natural daylight',
    evening: 'sunset turning to dusk, warm orange light fading into blue',
    night: 'night, moonlight through the windows, cool blue shadows, deep darkness'
};

export const TOD_PROMPT_DEFAULT = 'Keep this exact image: the same room, the same composition and camera angle, the same furniture, architecture, objects and art style. Change only the time of day and its lighting: {TIME}. Lamps, candles or a fire already in the room may glow when it is dark. No people, no text.';

export const SEASON_LOOK = {
    spring: 'spring — fresh green leaves and blossom outside, soft clear light',
    summer: 'summer — lush green foliage outside, warm air and bright light',
    autumn: 'autumn — red and golden leaves outside, a few fallen leaves, mellow light',
    winter: 'winter — snow outside and on the window ledges, frost on the glass, cold pale light'
};

export const SEASON_PROMPT_DEFAULT = 'Keep this exact image: the same room, the same composition and camera angle, the same furniture, architecture, objects and art style. Change only the season — what is seen through the windows and its traces in the room: {SEASON}. Keep the time of day and the light as they are. No people, no text.';

export const CHOICES_PROMPT_DEFAULT = `You help the player of an interactive story choose their next move.
Read the latest messages and suggest {N} short, distinct actions the player could take right now — from the player's side, fitting the place, the moment and what just happened. Make them different in kind: careful, bold, social, curious. One sentence each, at most 15 words, no numbering.
{LANG}
Output strictly JSON: { "options": ["...", "..."] }`;

// where the map context goes: the top of the prompt (as always), or the chat at the map depth

export const WHERE_FREE_RULE = `EXCEPTION — characters marked [FREE] live their own lives. If the messages do not place a FREE character, decide where they most plausibly are right now from who they are: their duties and work, habits and routine, the people they care about, the time of day and the weather if given. Their own room, their work, an errand, a walk, someone else's room — prefer the known rooms; otherwise a short place name. Do not put them with the player unless the messages show it. For every FREE character also add "doing": what they are doing there, in a few words. A character the story has locked up, tied, imprisoned, bedridden or otherwise kept in one place stays there until the messages show them leave: never move them by habit or routine.
Output for them: {"name":"","with_player":false,"room":"","elsewhere":"","doing":""}`;


export const WHERE_PROMPT_DEFAULT = `You keep track of where the characters of a story are.
Read the latest messages. For each listed character, decide ONLY if the text clearly shows where they are right now:
- with the player (same room, or travelling together),
- in one of the known rooms (use the exact room name from the list),
- somewhere else, off the map (a short place name: a city, a building, a street).
If the messages do not show it clearly, leave that character out. Never guess, never invent.
Output strictly JSON: {"where":[{"name":"","with_player":false,"room":"","elsewhere":""}]}`;


export const DOOR_PROMPT_DEFAULT = `You write a short scene the player overhears through a door. The player is NOT in the room, and the characters do not know anyone is listening.
Write what is happening in "{ROOM}" right now between the characters listed. Stay true to each character and to the story so far; if something was overheard here before, continue from it. Keep to small, private moments: plans, orders, worries, gossip, habits. Do not resolve the main plot, do not kill anyone, do not reveal major secrets outright — hints are welcome.
At most {N} lines. Each line is either speech ("say", with "who") or a short sound or action heard through the door ("act", third person).
{LANG}
Output strictly JSON: {"lines":[{"who":"Name","say":"..."},{"act":"..."}]}`;


export const LETTER_PROMPT_DEFAULT = `You write a short report from a discreet informant about what a character has been doing far from the player, at "{PLACE}".
Past tense, 2–3 short paragraphs, plain and specific: where they went, whom they met, what they ordered or asked about. Stay true to the character and to the story so far; if there were earlier reports, continue from them. Small events only: do not resolve the main plot, do not kill anyone, do not reveal major secrets outright — hints are welcome.
{LANG}
Output strictly JSON: {"title":"","paragraphs":["",""],"sign":""}`;

// The same two, turned toward the character's OWN life. The door prompt is the author's
// own text, kept word for word.

export const DOOR_PROMPT_OWN = `Write a short scene the player overhears through a door. The player is NOT in the room, and the characters don't know anyone is listening.

Write what is happening in "{ROOM}" right now — a glimpse into the characters' OWN lives: work, family, relationships, rivalries, routines, interests, worries, jokes, arguments, small victories, personal plans, and everyday problems.

Make it feel like a natural moment caught in progress, not a scripted quest hook. Characters can chat, tease, complain, disagree, gossip, get distracted, or continue an earlier conversation. Give them distinct personalities, relationships, and their own priorities. Mix mundane moments with occasional tension or meaningful developments. Not every scene needs a mystery, threat, debt, or dramatic revelation.

Maintain continuity with established events and previous overheard scenes when relevant. Let characters make their own decisions and deal with their own lives. The player may come up in passing, but must never become the focus. Don't force connections to the main plot or make every conversation foreshadow a quest.

Don't resolve the main plot, kill anyone, or reveal major secrets outright. Hints are fine; ordinary moments matter too.

At most {N} lines. Each line is either speech ("say", with "who") or a short sound/action heard through the door ("act", third person). Keep dialogue natural and varied; avoid exposition, repetitive dramatic pauses, and cryptic lines for their own sake.

{LANG}

Output strictly JSON: {"lines":[{"who":"Name","say":"..."},{"act":"..."}]}`;


export const LETTER_PROMPT_OWN = `You write a short report from a discreet informant about a character's own life far from the player, at "{PLACE}".
The report is about the character and their affairs, not about the player: family and the people close to them, business and duties, quarrels and alliances, what they fear and what is coming for them soon. The player may be mentioned in passing at most. Past tense, 2–3 short paragraphs, plain and specific: where they went, whom they met, what they ordered, what weighed on them. Stay true to the character and to what the story has established; if there were earlier reports, continue from them. Do not resolve the main plot, do not kill anyone, do not reveal major secrets outright — hints are welcome.
{LANG}
Output strictly JSON: {"title":"","paragraphs":["",""],"sign":""}`;

/* A long card (4000 tokens is not rare) is condensed once, the way Character Lens
   keeps its analysis: stored per character with a stamp of the text it came from, so
   an edited card is condensed again and an unchanged one never twice. */

export const BRIEF_PROMPT_DEFAULT = `Condense the character description below into a compact brief for a writer who will show this character in short, everyday scenes.
Keep only what the text states — never add, guess or embellish. Keep every name exactly as written.
Include, where the text gives them: who they are and what they do; their appearance; family and the people close to them, and their relationships with everyone the text mentions (names, and how they feel about each other); their present situation, goals and worries; habits, routine and interests; how they talk.
Aim for about {N} words, but never drop a relationship or the appearance to make it shorter.
Plain text, short lines, no headings. Write it in the same language as the description.
Output strictly JSON: {"brief":"..."}`;


export const ROUTINE_PROMPT_DEFAULT = `You plan a believable daily routine for a character of a story.
From who they are — their duties and work, habits and interests, the people close to them — say where they usually are in the morning, during the day, in the evening and at night, on weekdays and on days off.
Use the known rooms (exact names from the list) wherever they fit; otherwise a short place name. Leave a part empty ("") when nothing fits. Keep it plain and true to the character; do not invent new duties or relationships.
Output strictly JSON: {"weekdays":{"morning":"","day":"","evening":"","night":""},"weekend":{"morning":"","day":"","evening":"","night":""}}`;

export const AFTER_PROMPT_DEFAULT = `You read a short scene or report about characters of a story and note only its CONSEQUENCES for where they are and what they will do.
For each character it names: did they move somewhere (a known room — exact name — or another place)? What are they doing now? Did they make a plan to go somewhere (where, and when: "later_today", "tonight", "tomorrow" or "in_days")?
Only what the text states or makes plain. If nothing changes for someone, leave them out. Never invent.
Output strictly JSON: {"changes":[{"name":"","room":"","elsewhere":"","doing":"","plan":"","plan_to":"","plan_when":""}]}`;


export const CHRONICLE_PROMPT_DEFAULT = `Time has passed in a story. For each character listed, write what they did off-screen since they were last noted — ONE plain sentence, true to who they are, their duties, habits and plans, and to what the story has established. Small, everyday developments; now and then something that matters to them. Do not resolve the main plot, do not kill anyone, do not reveal major secrets, and never contradict the latest messages of the story. {VISITS}
"lately" is what was already noted for them: write something NEW — another task, another place, another person, another mood. Never the same activity again in other words.
Also say where they are now and what they are doing — a known room (exact name) or another place. If their routine fixes where they are, keep that place.
If they spent this time with someone else — another listed character or one of OTHER PEOPLE — name them in "with": the same sentence will be noted for them too, so write it true for both. Only where it fits; most of the time people keep to themselves.
BONDS says how some of them stand with each other. If this time changed how two of them stand — a quarrel, making up, growing closer, growing apart — write it in "bond": {"with": "", "state": ""}, the state in a few words (e.g. "angry about the window", "made up"). Only real changes; most of the time leave it out.
{LANG}
Output strictly JSON: {"chronicle":[{"name":"","text":"","room":"","elsewhere":"","doing":"","with":[],"visit":false,"visit_why":"","bond":{"with":"","state":""}}]}`;

export const CHRONICLE_NO_VISITS = 'Do not bring anyone to the player.';

export const CHRONICLE_VISITS = 'Now and then — rarely, only when it truly fits who they are and what is going on — one of them may come to see the player: then set "visit": true for them, with the reason in one short line in "visit_why". At most one visitor at a time.';

// may this entry be moved by the world? Not pinned, not with you.

export const TRIAL_BUILD_DEFAULT = `You design a short, self-contained trial that takes place in one room of a role-play story. Another model tells the story; you only lay out the trial.
Room: "{ROOM}" in "{PLACE}" of "{REGION}". Genre: {GENRE}. Difficulty: {TIER} of 5. Party: {PARTY}.
{GENRE_RULES}
{WORLD}
Everything in the trial — foes, places, tools, powers — must exist in this world as the card and the lorebook describe it: no magic, technology or creatures it does not have.
Write {STEPS} steps that build toward the last one. Each step has one goal that can be seen to be reached in the story, and a kind: "fight", "obstacle", "puzzle", "social" or "boss". A fight or boss step names its foes with hit points that fit the difficulty. The last step is the climax: once it is reached, the trial is over.
Rewards fit the genre and the difficulty: at most 3, concrete, nothing that breaks the story.
{LANG}
Output strictly JSON: {"title":"","intro":"one or two sentences the player sees on entering","voice":"who gives the hints, in a few words","steps":[{"kind":"fight","goal":"","hint":"","foes":[{"name":"","hp":30}]}],"rewards":[{"name":"","desc":"","type":"{TYPES}","amount":1}]}`;


export const TRIAL_JUDGE_DEFAULT = `You check one step of a trial in a role-play story. Read the latest part of the story and decide whether the step's goal has been reached.
Step: {KIND} — goal: {GOAL}.{FOES}
Answer "done" only if the text clearly shows the goal reached (the foes beaten, fled or yielded; the obstacle passed; the riddle solved; the person won over). Talking about it, trying, or nearly making it is not done. If the party clearly gave up and left the room, answer "left".
{PARTY}
Output strictly JSON: {"status":"going|done|left","why":"a few words","party":[{"name":"","change":0}]}`;

export const MEMOIR_PROMPT = `Below are older notes about what some characters in a story did, and what is already remembered about each. For each character, merge both into a memory of 2-4 short sentences: what mattered, what changed, who they spent time with, anything left unfinished. Keep names and concrete facts, drop routine repetition. Use only what is written; invent nothing.
{LANG}
Output strictly JSON: {"memories":[{"name":"","memory":""}]}`;
