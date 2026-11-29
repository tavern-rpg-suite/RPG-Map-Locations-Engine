import { getContext, extension_settings } from '../../../extensions.js';
import { eventSource, event_types, saveChatDebounced, saveSettingsDebounced, setExtensionPrompt, extension_prompt_roles, characters } from '../../../../script.js';
import { selected_group, groups } from '../../../group-chats.js';
import { selected_world_info } from '../../../world-info.js';
import './suite-core.js';   // the suite's shared core: one seal for the floating buttons, the request queue, one "when and where"

const MODULE_NAME = 'rpg_map_engine';
const PROMPT_KEY = 'rpg_map_injection';
const SOLO_KEY = 'rpg_map_solo';   // the explore rule, kept apart so it can sit near the end of the chat

/* ============================================================
   LOCALIZATION (RU / EN)
   All user-facing strings live here. The rest of the code never
   hard-codes visible text, so switching `settings.language`
   fully re-skins the interface. AI output language also follows.
   ============================================================ */
const I18N = {
    en: {
        // toasts
        toast_restored: "Location map restored from the chat backup!",
        toast_designing: "AI architect is designing the map structure...",
        toast_designed: "Map structure designed successfully!",
        toast_gen_fail: "AI could not generate the map",
        err_no_key: "No API key. Fill in the key in this extension's settings (or install a suite extension it can borrow one from).",
        err_no_model: "No model selected. Enter a model name in this extension's settings.",
        err_no_chat: "Open a chat first — the map is built from the story.",
        err_network: "The request did not reach the model. Check the address and your network (VPN, ad blocker, http on an https page). NVIDIA NIM does not work from a browser.",
        err_auth: "The provider rejected the key (401/403). Check the key and that it has credit.",
        err_rate: "Rate limited (429). Wait a moment and try again.",
        err_404: "Endpoint not found (404). Check the API URL — it usually ends in /v1.",
        err_shape: "The model answered with something that is not the JSON this needs. Try another model.",
        err_unknown: "Unknown error — see the console.",
        toast_describing: "AI is describing the room...",
        toast_desc_done: "Room description generated!",
        toast_desc_junk: "The model answered with nothing usable — the old description was kept.",
        default_room_name: "Room",
        toast_desc_junk: "Модель ответила бессмыслицей — старое описание оставлено.",
        default_room_name: "Комната",
        toast_desc_fail: "AI error while describing the room.",
        toast_building_region: "AI is building the new region...",
        toast_region_done: "Region built by AI successfully!",
        toast_ai_failed: "AI request failed.",
        toast_pick_success: "A miracle! The lock gave way to the pin!",
        toast_pick_fail: "Lockpicking failed! The lock jammed even more ({n}/2).",
        toast_key_success: "The lock gave way! The door is open.",
        toast_key_fail: "The attempt failed! The item broke.",
        toast_scan_success: "The character let you in!",
        toast_scan_fail: "In the last 5 messages the character did not give you access to this room.",
        toast_solo_enter: "You went into \"{name}\" ALONE. The AI now plays the world!",
        toast_return: "You returned to the character.",
        choices_title: "What do you do next?", choices_busy: "Wait — the reply is still being written.",
        choices_loading: "Thinking of what you could do…", choices_retry: "Suggest moves", choices_again: "Other moves",
        ex_h: "🧭 Exploring alone", ex_depth: "Rule depth", ex_rule: "Game Master rule · {ROOM} {DESC} {LANG}", ex_reset: "Restore default",
        ex_from: "Choices", ex_from_model2: "Second model (reliable)", ex_from_main: "Main model, inside its reply", ex_from_off: "Off",
        ex_model: "Model for choices", ex_model_ph: "empty — the map's model", ex_scan: "Messages read", ex_count: "How many",
        ex_prompt: "Choices prompt · {N} {LANG}",
        desc_sub: "Room descriptions", ds_lbl: "Room description style", ds_default: "Default", ds_otome: "Otome", ds_cozy: "Cosy / everyday", ds_dark: "Dark", ds_fairy: "Fairy tale", ds_modern: "Modern city", ds_card: "Remembered for this character.", ds_own: "Your own prompt below is filled in: it is used instead of the style.", tab_main: "Main", ms_stamp: "NEW MAP", ms_title: "Where does the story take place?", ms_dir: "The place, if you want to name it (optional)", ms_dir_ph: "e.g. a seaside academy", ms_create: "Build from the story", ms_import: "Import a map", set_autobuild: "Build the map by itself in a new chat", desc_prompt: "Room description prompt · {ROOM} {PLACE} {REGION} {LANG} {GUIDANCE}", desc_prompt_hint: "{GUIDANCE} is what you type for one room. Keep the last line (the JSON answer) — the map reads the description from it.",
        toast_exported: "Map file exported!",
        toast_imported: "Map tabs imported successfully!",
        toast_import_bad: "Invalid map file format.",
        toast_import_err: "File read error.",
        // prompts / confirms
        default_new_region: "New Region",
        prompt_block_name: "Enter the name of the new region (Block):",
        confirm_ai_fill_region: "Do you want AI to automatically fill this region with locations and rooms?",
        prompt_loc_name: "Enter the location name:",
        prompt_room_name: "Enter the room name:",
        confirm_room_locked: "Make this room locked?\n[OK] – Yes (Locked)\n[Cancel] – No (Open)",
        confirm_delete_element: "Are you sure you want to delete this element?",
        confirm_force_regen: "Are you sure? This will erase the current chat map and generate a new one based on the AI settings.",
        confirm_regen: "Are you sure? This will erase the current map and create a new one with AI.",
        prompt_tab_name: "Enter the name of the new map tab (e.g. Liyue or Hampstead):",
        confirm_ai_tab: "Do you want AI to automatically build this new tab from the lore?",
        prompt_tab_directions: "Describe what this place is (AI will build the map from this):\n[For example: Hampstead, a country villa]",
        confirm_tab_delete: "Delete the map tab \"{name}\" and all its regions?",
        prompt_rename_tab: "Rename the map tab:",
        prompt_rename_block: "Rename the region:",
        prompt_rename_loc: "Rename the location:",
        prompt_rename_room: "Rename the room:",
        // info panel
        info_switched: "Switched to tab \"{name}\". Select a room on the map.",
        info_select_room: "Select a room on the map to inspect it or travel.",
        status_locked: "Locked 🔒",
        status_open: "Open 🔓",
        desc_locked: "This room is locked. Unlock it using items or the story.",
        desc_empty: "[No description yet. Generate one with AI or write it manually.]",
        btn_open_door: "Open the door",
        ph_ai_prompt: "Optional prompt for AI generation...",
        btn_gen_desc: "Generate description (AI)",
        btn_regen_desc: "Regenerate description (AI)",
        btn_edit_manual: "Edit manually",
        btn_call_char: "Call the character here",
        btn_move_alone: "Move here alone",
        btn_return_char: "Return to the character",
        btn_go_together: "Go together with the character",
        btn_go_alone: "Go alone (Explore)",
        mus_on: 'Play music', mus_vol: 'Music volume',
        mus_hint: 'Endless, written as you play. Mood and 🎲 — in the map header.',
        mus_mood: 'Mood for this room', mus_auto: 'By the room', mus_reroll: 'Another piece',
        mus_now: 'Music: {what} — click to stop',
        mus_brief: 'Say what you want to hear here',
        mus_brief_ask: 'What should play in this room?\nA few words are enough — cosy, fireplace, romance, night.',
        mus_brief_now: 'You asked for: {text}', mus_noroom: 'Step into a room first',
        mus_compose: 'Let the model write a piece for this scene',
        mus_save: 'Save this piece to the library', mus_saveas: 'Name for this piece:',
        mus_saved: 'Saved to the library', mus_nothing: 'Nothing is playing yet',
        mus_lib: 'Saved pieces', mus_ai: 'written for this room', mus_piece: 'piece',
        mus_composed: 'Written', mus_failed: 'Could not write it — check URL / key / model.',
        mus_badjson: 'The reply was not usable; keeping what was playing.',
        mus_nokey: 'No API key — the model cannot write anything.',
        mus_lines: 'Lines of scene to read',
        mus_prompt: 'Composer prompt', mus_reset: 'Restore default',
        mus_prompt_hint: 'Sent by the 🎼 button; the numbers are checked before playing.',
        mus_horror: 'something is in here', mus_danger: 'something is following', mus_quest: 'the road ahead', mus_woodland: 'old green places', mus_survival: 'still moving', mus_intimate: 'closeness, kept quiet', mus_romance: 'almost said aloud', mus_space: 'the cold outside', mus_vampire: 'courteous and dead',
        mus_cafe: 'a warm room', mus_noir: 'something is off', mus_tender: 'tender',
        mus_sad: 'quiet grief', mus_tense: 'on edge', mus_grand: 'grand', mus_curious: 'thinking it through',
        amb_h: 'Ambience', amb_on: 'Play room ambience',
        amb_hint: 'Synthesised in the browser from the room\'s name and description.',
        amb_vol: 'Volume', amb_room: 'Room sounds', amb_pad: 'Play a drone when music is off',
        amb_pad_hint: 'Only while music is off.',
        amb_street: 'hooves on stone', amb_traffic: 'traffic', amb_forest: 'the forest', amb_pad: 'a soft drone', amb_storm: 'thunder', amb_clock: 'a clock', amb_birds: 'birds', amb_river: 'water',
        amb_machine: 'machinery', amb_bells: 'bells', amb_snow: 'snow',
        amb_brief: 'Say in words what should be heard here',
        amb_brief_ask: 'What should be heard in this room?\nA few words are enough — a clock, rain outside, a fire.',
        mus_del: 'Delete this saved piece', mus_del_ask: 'Delete "{name}" from the library?',
        mus_deleted: 'Deleted',
        amb_nomatch: 'Could not tell what that should sound like — pick one from the list.',
        amb_pick: 'Sound for this room', amb_auto: 'By the room', amb_none: 'Silent',
        amb_now: 'Ambience: {what} — click to silence', amb_off: 'Ambience is off — click to start it',
        mus_off: 'Music is off — click to start it',
        amb_rain: 'rain', amb_fire: 'fire', amb_sea: 'the sea', amb_crowd: 'a crowd',
        amb_night: 'night', amb_cave: 'dripping stone', amb_wind: 'wind', amb_room_p: 'a quiet room',
        amb_test: 'Try it',
        btn_set_here: "📍 We're already here (no message)",
        btn_here_mini: "We're here",
        btn_save: "Save",
        btn_cancel: "Cancel",
        // unlock modal
        unlock_title: "How to open the door?",
        unlock_attempts: "Lockpick attempts made: {n}/2",
        unlock_use_key: "Use: {name} ({chance}% success)",
        unlock_broken: "Use: {name} (Lock is broken)",
        unlock_ask_char: "Ask the character (scan chat)",
        unlock_force: "Try to force the lock (10% chance)",
        // encounter
        enc_tag: "Sudden event",
        enc_default_situation: "Something stirs as you step into {name}...",
        enc_default_success: "You react in time and keep the upper hand.",
        enc_default_fail: "You react a moment too late, and it goes badly.",
        enc_items_title: "Use an item to gain the upper hand?",
        enc_instructions: "Wait for the button to turn green, then hit it as fast as you can!",
        enc_wait: "Wait...",
        enc_react: "REACT!",
        enc_early: "Too early! You flinched before the moment came.",
        enc_send: "Send to chat",
        enc_item_outcome: "Using {item}, you turn the situation to your advantage. {success}",
        enc_skip: "Skip",
        enc_loading: "Something is happening as you arrive…",
        enc_send_merged: "Add to my arrival",
        enc_hold_send: "Deal with the sudden event first — its outcome goes into this message.",
        sync_label: "The scene is now in",
        sync_go: "Go there",
        sync_moved: "Map moved to \"{room}\" to follow the scene.",
        sync_new_label: "This place is not on the map",
        sync_new_name: "Room",
        sync_new_where: "Where",
        sync_new_building: "＋ New building in «{block}»",
        sync_new_bname: "Building name",
        sync_new_add: "Add the room",
        sync_new_later: "Not now",
        sync_new_done: "Added «{room}» — the map is there now.",
        set_sync: "Follow the Scene Card",
        set_sync_ask: "Suggest moving (button)",
        set_sync_auto: "Move automatically",
        set_sync_off: "Off",
        style_chat: "Style for this chat",
        style_default_opt: "Default (the field above)",
        style_text: "Style text of the chosen preset",
        style_new: "New preset",
        style_del: "Delete",
        style_auto: "Suggest from the card",
        style_char: "Use for every chat with this character",
        style_new_name: "Name of the new style preset:",
        style_del_confirm: "Delete the style preset \"{name}\"?",
        style_auto_busy: "Reading the card…",
        style_auto_done: "Style \"{name}\" created and chosen for this chat.",
        style_auto_fail: "Could not suggest a style: {err}",
        style_in_use: "Background style: {name}",
        style_global: "default",
        // solo bar
        solo_title: "Explore · alone",
        solo_at: "You are at:",
        // settings
        set_header: "RPG Map Engine (Maps)",
        set_enable: "Enable Location Maps",
        set_language: "Interface language",
        set_api: "🔌 API Settings",
        set_url: "URL",
        set_key: "API Key",
        set_model: "Model",
        set_depth: "Map depth", set_inchat: "Insert in chat", set_depth_off: "Works with \"Insert in chat\"",
        set_event_chance: "Event chance (0–1)",
        set_gen_counts: "When the AI builds a map or a region", set_gen_blocks: "Regions", set_gen_locs: "Places in a region", set_gen_rooms: "Rooms in a place",
        set_scan: "📖 AI lore scan on build",
        set_use_card: "Use Character Card",
        set_use_lore: "Use Lorebook",
        set_saves: "💾 Saves",
        set_export: "Export tabs (JSON)",
        set_export_full: "Export tabs + images (full)",
        set_import: "Import tabs (JSON)",
        toast_bundling: "Bundling images into the file...",
        toast_export_fail: "Export failed.",
        set_force_regen: "Fully regenerate the map with AI",
        // modal / tree
        modal_title: "Area map",
        pane_tree: "Places",
        pane_info: "Room",
        btn_editor: "⚙️ Editor",
        tree_add_block: "Add region (Block)",
        tree_regen: "Regenerate with AI",
        title_add_loc: "Add location",
        title_del_region: "Delete region",
        title_add_room: "Add room",
        title_del_loc: "Delete location",
        title_del_room: "Delete room",
        title_rename: "Rename",
        title_lock_open: "Open the door manually",
        title_lock_close: "Lock the door manually",
        title_new_tab: "Create a new map tab",
        title_rename_tab: "Double-click to rename",
        // in-world (AI-facing) messages
        sys_travel: "*[System: Travel from {old} to {new}. Distance: {dist}. Time: {time}. The player sets off. {char}, react to our journey and the road!]*",
        sys_go_alone: "*I head off alone to explore \"{name}\".*",
        sys_here_now: "*[Here right now: {list}.]*",
        sys_go_together: "*[We enter the room \"{name}\" together. Room description: {desc}. Describe our arrival here.]*",
        sys_end_solo: "*I finished exploring \"{name}\" alone and returned to you. (The character does not know exactly what happened there, but may guess and ask about it). Play out our reunion!*",
        sys_encounter: "*[Hidden event at {name}: {situation} Outcome: {outcome}]*",
        travel_default_distance: "a short distance",
        travel_default_time: "a little while",
        default_room: "An ordinary room",
        // AI-output language clauses
        ai_lang_names: "All names must be in English and match the requested theme/setting.",
        ai_lang_text: "Write in English.",
        // trials (1.12.0)
        tr_h: "⚔️ Dungeons", tr_set_enabled: "Dungeons in rooms",
        tr_set_oncreate: "Add dungeons when a map is made",
        tr_set_combat: "Combat scan of RPG Vitals during a dungeon",
        tr_set_depth: "Dungeon line depth", tr_set_every: "Check a step every N replies", tr_set_long: "Bring a step to a head after N replies",
        tr_set_steps: "Steps in a dungeon", tr_set_bosses: "Bosses in a raid", tr_set_max: "Dungeons picked at most",
        tr_set_model: "Model for dungeons",
        tr_pick_btn: "Pick dungeons from the card", tr_pick_note: "Reads the character card (and the lore, if that is on above) and marks fitting rooms of the open map.",
        tr_p_build: "Building a dungeon · {ROOM} {PLACE} {REGION} {GENRE} {TIER} {PARTY} {GENRE_RULES} {WORLD} {STEPS} {LANG} {TYPES}",
        tr_p_judge: "Checking a step · {KIND} {GOAL} {FOES}", tr_p_pick: "Picking rooms · {N} {GENRES} {ROOMS}",
        tr_p_rule: "Line for the storyteller · {TITLE} {N} {M} {KIND} {GOAL} {FOES_LINE}",
        tr_need_on: "Turn the map on first.", tr_need_trials: "Turn dungeons on first.",
        tr_g_fantasy: "Danger zone", tr_gd_fantasy: "Foes and traps of this world: a crypt under a vampire school, a breached deck on a starship.", tr_gd_detective: "Clues, suspects, an interrogation: a theft at the academy, a stowaway aboard.", tr_gd_everyday: "Small absurd stakes taken seriously: the last pastry in the canteen, a queue at the dock.", tr_gd_raid: "A party against several bosses, each with its own trick.", tr_gd_tower: "Floor after floor, harder each time, a guardian every fifth.", tr_set_scancard: "Dungeons read the character card", tr_set_scanlore: "Dungeons read the lorebooks", tr_g_detective: "Detective", tr_g_everyday: "Everyday", tr_g_raid: "Raid", tr_g_tower: "Endless tower", tr_g_training: "Training", tr_gd_training: "Sparring, drills, dummies: nobody's life is at stake; a defeat just ends the session. Pays in experience and skill, no items.", tr_sys_fall_training: "*The training “{title}” is over — rest and try again.*",
        tr_k_fight: "Fight", tr_k_obstacle: "Obstacle", tr_k_puzzle: "Puzzle", tr_k_social: "Talk", tr_k_boss: "Boss",
        tr_room_title: "Dungeon", tr_make: "Make this room a dungeon", tr_genre: "Genre", tr_tier: "Danger",
        tr_edit: "Genre and danger", tr_edit_note: "A change builds the dungeon anew.",
        tr_reroll: "Build anew", tr_reroll_q: "Build this dungeon anew? Its progress is dropped.",
        tr_remove: "Remove the dungeon", tr_remove_q: "Make \"{name}\" a plain room again?",
        tr_tower_reset: "Back to floor 1", tr_tower_reset_q: "Send the tower back to floor 1? The record stays.",
        tr_start: "Start the dungeon", tr_continue: "Continue", tr_again: "Go again", tr_climb: "Climb · floor {n}", tr_open_card: "Show the card",
        tr_st_new: "Not entered yet", tr_st_running: "Under way · step {n} of {m}", tr_st_paused: "Left halfway · {p}",
        tr_st_done: "Passed · {n}×", tr_st_floor: "Floor {n} · record {best}",
        tr_floor: "floor {n}", tr_untitled: "Dungeon",
        tr_building: "Laying out the dungeon…", tr_build_fail: "The dungeon could not be built",
        tr_raid_alone: "A raid with no party: you are going in alone.",
        tr_card_label: "Dungeon under way", tr_fold: "Fold", tr_unfold: "Unfold",
        tr_step_of: "Step {n} of {m}", tr_replies: "Replies on this step: {n}", tr_checking: "Checking the step…",
        tr_long: "time to bring it to a head", tr_foes_note: "HP for reference: without RPG Vitals the fight is judged by the story.",
        tr_sys_start: "*The dungeon \"{title}\" begins. {intro}*", tr_note_step: "✓ Step {n} of {m} passed: {goal}", tr_step_undone: "That reply is gone: back to step {n}.", tr_sys_resume: "*Back to the dungeon \"{title}\": step {n} of {m}.*", tr_sys_fall: "*The party has fallen. The dungeon “{title}” is lost — you can come back and start again.*", tr_note_end: "🏆 The dungeon \"{title}\" is passed", tr_stage_desc: "Describing the room…", tr_send_wait: "The arrival is in the message box: send it when the reply is done.", tr_send_ready: "The start of the dungeon is in your message: add your own words and send.", choice_skill_t: "Uses the skill \"{name}\": its price is taken", tr_auto: "Just play: each step is checked by itself after a reply. The buttons are for when the AI gets stuck.", tr_btn_done: "Step done", tr_btn_back: "Back one step", tr_btn_retreat: "Retreat", tr_btn_stop: "Stop",
        tr_btn_stop_t: "Drop the dungeon: no rewards, progress gone",
        tr_stop_q: "Stop the dungeon? Progress is dropped and there are no rewards.",
        tr_stopped: "The dungeon is stopped.", tr_retreated: "You retreated from \"{name}\". Progress is kept.",
        tr_left_seen: "The party left the room: the dungeon waits for you.",
        tr_step_done: "Step {n} of {m} done", tr_foes_down: "the foes are down",
        tr_end_title: "Dungeon passed", tr_end_badge: "Dungeon passed", tr_end_floor: "Floor {n} cleared",
        tr_end_none: "Only the glory this time.", tr_end_ok: "Take it", tr_end_pick: "Tap what to leave behind.", tr_end_none_take: "Leave it all", tr_end_taken: "Taken", tr_drag: "Drag to move", tr_r_xp_n: "+{n} experience", tr_r_skill: "Skill points: +{n}", tr_r_key_n: "opens a locked room", tr_next_floor: "Up to floor {n}", tr_leave_tower: "Leave the tower",
        tr_r_gold: "+{n} coins", tr_r_xp: "+{n} experience", tr_r_key: "{name} — opens \"{room}\"",
        tr_r_inv: "in the inventory", tr_r_trophy: "in the map's trophies", tr_r_diary: "in the diary",
        tr_picking: "Looking for rooms that fit a dungeon…", tr_picked: "Dungeons added: {n}", tr_pick_fail: "Could not pick the rooms",
        tr_no_rooms: "This map has no rooms yet.",
        tr_list_rooms: "Dungeons in this chat", tr_list_empty: "None yet.", tr_list_nochat: "Open a chat to see its dungeons.",
        tr_trophies: "Trophies", tr_trophies_empty: "Nothing yet. Rewards land here when the inventory (Tavern RPG Engine) or the diary is off.",
        tr_trophy_del: "Remove the trophy",
        inject_solo_lang: "Write strictly in English, keep the tone descriptive and atmospheric.",
        // room images
        img_section: "🖼️ Room images (AI)",
        img_enable: "Enable AI room images",
        img_api_url: "Image API URL",
        img_from_hub: "Drawing with the cloud from the Suite Hub ({model}). The fields below stay yours — they come back when the hub is set to «own».",
        img_mode: "Image API type",
        img_mode_auto: "Auto-detect",
        img_mode_openai: "OpenAI images (/images/generations)",
        img_mode_openrouter: "OpenRouter / chat image (nano-banana, grok)",
        img_api_key: "Image API key",
        img_model: "Image model",
        img_size: "Image size (e.g. 1024x576)", img_size_custom: "Size preset (or type a custom one below)",
        img_style: "Style",
        img_time: "Time of day (default)",
        img_weather: "Weather (default)",
        img_frame: "Photo frame",
        img_frame_plain: "Plain",
        img_frame_worn: "Worn anime photo",
        img_template: "Prompt template · {ROOM} {STYLE} {TIME} {WEATHER} {SIZE}",
        tod_btn: "Make morning, evening and night",
        strip_tod: "Times of day", strip_sea: "Seasons", strip_make_missing: "Make the missing", strip_remove_all: "Remove all", tile_more: "More: {name}", m_show: "Show this one", m_follow: "Follow the Scene Card again", m_make: "Make it (AI)", m_redo: "Make it again (AI)", m_file: "Your own picture from a file", m_room_file: "The room's picture from a file", m_del: "Delete only this one", m_deleted: "Deleted: {name}",
        tod_remove: "Remove the times of day",
        tod_morning: "Morning", tod_day: "Day", tod_evening: "Evening", tod_night: "Night", tod_main: "the picture itself",
        tod_making: "Making: {part}…", tod_done: "The times of day are ready — the background follows the Scene Card's clock.",
        tod_fail: "Could not make “{part}”: {err}", tod_nosrc: "This picture cannot be sent for editing (it lives on another site). Pick it or generate it again.", tod_gone: "This room's picture link no longer opens — the service keeps its pictures only for a while. Draw the room's picture again: new pictures are now kept here, and the times of day will work.",
        tod_prompt: "Times of day: the edit prompt · {TIME}", tod_reset: "Default",
        sea_mode: "Seasons", sea_off: "Off", sea_season: "Seasons only (morning, evening and night shared)", sea_full: "The full cycle (every season its own morning, evening and night)",
        sea_south: "Southern hemisphere (December is summer)",
        sea_prompt: "Seasons: the edit prompt · {SEASON}",
        sea_spring: "Spring", sea_summer: "Summer", sea_autumn: "Autumn", sea_winter: "Winter",
        sea_btn: "Make spring, summer, autumn and winter", sea_all_for: "All seasons for “{part}”", sea_remove: "Remove the seasons",
        sea_done: "The seasons are ready — the background follows the Scene Card's date.",
        tod_pin: "Click: show this time of day (again: follow the Scene Card)", tod_pinned: "Shown by hand — click again to follow the Scene Card", tod_make_one: "Click: make this time of day", tod_redo: "Make this time of day again", tod_base_redo: "Draw «{part}» again from «{from}» (the other times stay)",
        tod_own: "Your own picture for it, from a file", tod_own_one: "Click: choose your own picture for it",
        oh_h: "👂 Who is where · overhearing",
        oh_model: "Model for who-is-where and overhearing",
        oh_auto: "Check who is where by itself",
        oh_every: "Every N replies",
        oh_scan: "Messages read",
        oh_muffle_set: "Some words at the door are hard to catch",
        oh_lines: "Lines at the door",
        oh_inject: "Add what I overheard at doors to the main prompt",
        oh_inject_letters: "Add letters to the main prompt",
        oh_keep_letters: "Last letters",
        oh_depth: "Depth",
        oh_keep: "Last scenes",
        oh_inject_hint: "The characters will not know they were overheard.",
        oh_preset: "Template for scenes and letters",
        oh_preset_main: "Usual",
        oh_preset_own: "The character's own life",
        oh_preset_custom: "My own (the fields below)",
        oh_p_where: "Who-is-where prompt",
        oh_p_door: "Door prompt · {ROOM} {N} {LANG}",
        oh_p_letter: "Letter prompt · {PLACE} {LANG}",
        where_title: "Who is where",
        where_you_are: "You are in",
        where_with_you: "with you",
        where_unknown: "unknown",
        where_away: "far away",
        where_other: "another place…",
        where_other_ph: "e.g. London",
        where_nobody: "Nobody to track yet — add a name below.",
        where_add_ph: "Add a character…",
        where_add: "Add",
        where_remove: "Remove from the list",
        where_hide: "Hide from the list",
        where_inj_on: "What is overheard about them goes into the prompt",
        where_inj_off: "Kept out of the prompt",
        oh_delete: "Delete",
        oh_edit: "Edit",
        where_free_on: "Lives their own life: placed by the model even when the chat is silent",
        where_free_off: "Moves only when the chat says so",
        oh_scenetime: "Send date, time and weather from Scene Card",
        oh_announce: "Say who is in the room on entering",
        oh_scenecast: "Scene Card's present characters are with you",
        oh_onclock: "Check who is where when the part of the day changes",
        oh_voices: "Tell me when voices come from a room nearby",
        voices_from: "Voices from «{room}»",
        oh_after: "What I overhear or read changes \"Who is where\"",
        oh_chron: "Off-screen chronicle when the part of the day changes",
        oh_digest: "Morning summary of the night", oh_bonds: "Bonds between them: the chronicle remembers quarrels and making up", oh_visits: "Guests: now and then someone comes to you (at most once a story day)", oh_todiary: "Write the chronicle into the Diary's events", visit_title: "A knock at the door — {name}", visit_in: "Let them in", visit_later: "Not now", visit_turned: "{name} came by, but {user} was busy.", bonds_title: "Bonds between them", bonds_none: "No bonds yet — the chronicle writes them, or add one.", bond_add: "Add a bond", bond_state_ph: "How they stand (a few words)", bond_today: "today", bond_days: "{n} d ago", bond_cool: "cooled — no longer told to the model", bond_edit: "Edit", bond_del: "Delete",
        digest_title: "While you were away",
        oh_faces: "Portraits on the map",
        oh_injwhere: "\"Who is where\" summary in the main prompt",
        oh_p_after: "Consequences prompt",
        oh_p_chron: "Chronicle prompt · {LANG}",
        inj_where_head: "Where people are right now (background for consistency — bring it up only if the story leads there):",
        inj_where_with: "with {user}",
        routine_title: "Daily routine",
        routine_week: "Weekdays", routine_weekend: "Days off",
        routine_weekend_hint: "Used on Saturday and Sunday, by the Scene Card's date. An empty part is as on weekdays.",
        routine_gen: "Make a routine", routine_gen_busy: "Thinking of their day…", routine_gen_done: "A routine for {name} is ready — change any part you like.",
        oh_p_routine: "Routine prompt",
        routine_hint: "Moves them by the Scene Card's clock, no model asked. An empty part is left to the model.",
        routine_for_map: "This routine is for the map «{map}»; another tab has its own.", routine_clear: "Clear routine", routine_clear_t: "Remove every part of this routine on this map, weekdays and days off",
        part_morning: "Morning", part_day: "Day", part_evening: "Evening", part_night: "Night",
        oh_scenetime_none: "RPG Scene Card is not installed or not loaded.",
        oh_edit_hint: "Correct the letter right here",
        oh_save: "Save",
        oh_cancel: "Cancel",
        oh_purge: "Delete the ones not for the story ({n})",
        oh_compress: "Condense long character cards",
        oh_compress_over: "Condense above (tokens)",
        oh_briefs_reset: "Condense again",
        oh_p_brief: "Condensing prompt · {N}",
        where_hidden: "Hidden: {n}",
        where_unhide: "Bring back",
        where_pinned: "Pinned: only you change it",
        where_held_on: "Held here (locked up, tied, bedridden): the routine, plans and life off-screen do not move them",
        where_held_off: "Not held: the routine, plans and their own life may move them",
        where_unpinned: "Not pinned: the map and the model may update it",
        where_ask: "Where is everyone?",
        where_updated: "Updated: {n}",
        where_same: "Nothing new about who is where.",
        where_src_diary: "From the diary",
        where_place_of: "Where is {name}",
        where_here: "Here",
        oh_title_door: "Listen at the door",
        oh_title_letter: "News from afar",
        oh_listen: "Listen",
        oh_news: "News",
        oh_ajar: "the door is ajar",
        oh_listening: "Listening…",
        oh_writing: "The informant is writing…",
        oh_meanwhile: "meanwhile",
        oh_letter_title: "While you were away…",
        oh_sign: "your faithful informant",
        oh_more: "Keep listening",
        oh_more_letter: "Another report",
        oh_forget: "Not for the story",
        oh_remember: "For the story",
        oh_forget_hint: "Just to read: it stays in the list but never goes to the model. Press again to put it back into the story",
        oh_muffled: "hard to make out",
        oh_close: "Close",
        oh_failed: "Nothing came of it — try again.",
        oh_unknown: "Where {name} is, is unknown — set it in “Who is where”.",
        oh_with_you: "{name} is right here with you.",
        oh_history: "Overheard",
        inj_oh_head: "{user} secretly overheard or learned the following. The characters do NOT know {user} knows it: it may shape {user}'s choices, but they must not refer to it unless {user} reveals it.",
        inj_oh_door: "At the door of \"{place}\":",
        inj_oh_letter: "Report ({place}):",
        scene_h: "🎬 Scene change", scene_style: "Transition", scene_fade: "Dissolve", scene_dark: "Through the dark", scene_drift: "Living camera (slow zoom)",
        scene_hint: "Picture, room sound and music change in one beat.", scene_title: "Show the room name on entering", scene_life: "Living background: a breathing camera, the light of the time of day, drifting dust",
        sub_prompts: "Prompts", sub_composer: "Composer", sub_img_api: "Image API", sub_img_look: "Picture", img_size_lbl: "Size",
        set_sync_bg: "Change chat background when entering a room",
        set_save_bg: "Also save generated images to backgrounds folder (experimental)",
        btn_pick_image: "Pick image from file",
        toast_bg_uploaded: "Image saved to the backgrounds folder.",
        toast_bg_upload_fail: "Couldn't save to backgrounds folder (experimental).", toast_bg_link: "Not saved to the backgrounds folder: the image service sent only a link this page may not download. The picture is shown from that link for now — such links expire.",
        btn_gen_image: "Generate image (AI)",
        btn_regen_image: "Regenerate image (AI)",
        btn_remove_image: "Remove image",
        toast_img_generating: "AI is painting the room...", img_generating_status: "Generating image...",
        toast_img_done: "Room image generated!",
        toast_img_fail: "Image generation failed.",
        toast_img_disabled: "Enable & configure room images in settings first.",
        // scan / key matching
        scan_keywords: ["open", "enter", "inside", "let you", "come in", "welcome", "unlock"],
        key_words: ["key", "pick", "lockpick"],
    },
    ru: {
        toast_restored: "Карта локаций восстановлена из резервной копии чата!",
        toast_designing: "ИИ-архитектор проектирует структуру карты...",
        toast_designed: "Структура карты успешно создана!",
        toast_gen_fail: "ИИ не смог сгенерировать карту",
        err_no_key: "Не задан ключ API. Впиши ключ в настройках расширения (или поставь расширение комплекта, у которого он возьмётся).",
        err_no_model: "Не выбрана модель. Впиши название модели в настройках расширения.",
        err_no_chat: "Сначала открой чат — карта строится по истории.",
        err_network: "Запрос не дошёл до модели. Проверь адрес и сеть (VPN, блокировщик рекламы, http на странице https). NVIDIA NIM из браузера не работает.",
        err_auth: "Провайдер отклонил ключ (401/403). Проверь ключ и баланс.",
        err_rate: "Слишком много запросов (429). Подожди немного.",
        err_404: "Адрес не найден (404). Проверь URL API — обычно он заканчивается на /v1.",
        err_shape: "Модель ответила не тем JSON, который нужен. Попробуй другую модель.",
        err_unknown: "Неизвестная ошибка — смотри консоль.",
        toast_describing: "ИИ описывает комнату...",
        toast_desc_done: "Описание комнаты сгенерировано!",
        toast_desc_fail: "Ошибка ИИ при описании комнаты.",
        toast_building_region: "ИИ строит новый регион...",
        toast_region_done: "Регион успешно создан ИИ!",
        toast_ai_failed: "Запрос к ИИ не удался.",
        toast_pick_success: "Чудо! Замок поддался отмычке!",
        toast_pick_fail: "Взлом не удался! Замок заклинило ещё сильнее ({n}/2).",
        toast_key_success: "Замок поддался! Дверь открыта.",
        toast_key_fail: "Попытка не удалась! Предмет сломался.",
        toast_scan_success: "Персонаж впустил вас!",
        toast_scan_fail: "В последних 5 сообщениях персонаж не давал доступ к этой комнате.",
        toast_solo_enter: "Вы вошли в «{name}» ОДИН. Теперь ИИ отыгрывает мир!",
        toast_return: "Вы вернулись к персонажу.",
        choices_title: "Что делать дальше?", choices_busy: "Подожди — ответ ещё пишется.",
        choices_loading: "Подбираю, что можно сделать…", choices_retry: "Предложить варианты", choices_again: "Другие варианты",
        ex_h: "🧭 Бродилка (в одиночку)", ex_depth: "Глубина правила", ex_rule: "Правило Мастера игры · {ROOM} {DESC} {LANG}", ex_reset: "Вернуть стандартное",
        ex_from: "Варианты действий", ex_from_model2: "Вторая модель (надёжнее)", ex_from_main: "Основная модель, в своём ответе", ex_from_off: "Выключены",
        ex_model: "Модель для вариантов", ex_model_ph: "пусто — модель карты", ex_scan: "Читать сообщений", ex_count: "Сколько",
        ex_prompt: "Промпт вариантов · {N} {LANG}",
        desc_sub: "Описания комнат", ds_lbl: "Стиль описаний комнат", ds_default: "По умолчанию", ds_otome: "Отоме", ds_cozy: "Уют / повседневность", ds_dark: "Мрачное", ds_fairy: "Сказка", ds_modern: "Современный город", ds_card: "Запоминается за этим персонажем.", ds_own: "Ниже заполнен твой промпт: он работает вместо стиля.", tab_main: "Основная", ms_stamp: "НОВАЯ КАРТА", ms_title: "Где происходит история?", ms_dir: "Место, если хочешь назвать (необязательно)", ms_dir_ph: "например, приморская академия", ms_create: "Создать по сюжету", ms_import: "Импортировать карту", set_autobuild: "Строить карту сама в новом чате", desc_prompt: "Промпт описания комнаты · {ROOM} {PLACE} {REGION} {LANG} {GUIDANCE}", desc_prompt_hint: "{GUIDANCE} — то, что ты пишешь для одной комнаты. Последнюю строку (ответ в JSON) оставь — карта берёт описание из неё.",
        toast_exported: "Файл карты экспортирован!",
        toast_imported: "Вкладки карты успешно импортированы!",
        toast_import_bad: "Неверный формат файла карты.",
        toast_import_err: "Ошибка чтения файла.",
        default_new_region: "Новый регион",
        prompt_block_name: "Введите название нового региона (Блок):",
        confirm_ai_fill_region: "Хотите, чтобы ИИ автоматически заполнил регион локациями и комнатами?",
        prompt_loc_name: "Введите название локации:",
        prompt_room_name: "Введите название комнаты:",
        confirm_room_locked: "Сделать комнату запертой?\n[OK] – Да (Заперта)\n[Отмена] – Нет (Открыта)",
        confirm_delete_element: "Вы уверены, что хотите удалить этот элемент?",
        confirm_force_regen: "Вы уверены? Текущая карта чата будет стёрта, и создана новая по настройкам ИИ.",
        confirm_regen: "Вы уверены? Текущая карта будет стёрта, и создана новая с помощью ИИ.",
        prompt_tab_name: "Введите название новой вкладки карты (например, Ли Юэ или Хампстед):",
        confirm_ai_tab: "Хотите, чтобы ИИ автоматически построил эту вкладку из лора?",
        prompt_tab_directions: "Опишите, что это за место (ИИ построит по нему карту):\n[Например: Хампстед, загородная вилла]",
        confirm_tab_delete: "Удалить вкладку карты «{name}» и все её регионы?",
        prompt_rename_tab: "Переименовать вкладку карты:",
        prompt_rename_block: "Переименовать регион:",
        prompt_rename_loc: "Переименовать локацию:",
        prompt_rename_room: "Переименовать комнату:",
        info_switched: "Открыта вкладка «{name}». Выберите комнату на карте.",
        info_select_room: "Выберите комнату на карте, чтобы осмотреть её или переместиться.",
        status_locked: "Заперто 🔒",
        status_open: "Открыто 🔓",
        desc_locked: "Комната заперта. Откройте её предметами или по сюжету.",
        desc_empty: "[Описания пока нет. Сгенерируйте его ИИ или напишите вручную.]",
        btn_open_door: "Открыть дверь",
        ph_ai_prompt: "Необязательная подсказка для генерации ИИ...",
        btn_gen_desc: "Сгенерировать описание (ИИ)",
        btn_regen_desc: "Перегенерировать описание (ИИ)",
        btn_edit_manual: "Редактировать вручную",
        btn_call_char: "Позвать персонажа сюда",
        btn_move_alone: "Переместиться сюда одному",
        btn_return_char: "Вернуться к персонажу",
        btn_go_together: "Пойти вместе с персонажем",
        btn_go_alone: "Пойти одному (Исследовать)",
        mus_on: 'Играть музыку', mus_vol: 'Громкость музыки',
        mus_hint: 'Бесконечная, пишется по ходу игры. Настроение и 🎲 — в шапке карты.',
        mus_mood: 'Настроение для этой комнаты', mus_auto: 'По комнате', mus_reroll: 'Другая вещь',
        mus_now: 'Музыка: {what} — клик, чтобы выключить',
        mus_brief: 'Сказать словами, что тут должно играть',
        mus_brief_ask: 'Что должно играть в этой комнате?\nХватит нескольких слов — уют, камин, романтика, ночь.',
        mus_brief_now: 'Ты просила: {text}', mus_noroom: 'Сначала зайди в комнату',
        mus_compose: 'Пусть модель напишет вещь под эту сцену',
        mus_save: 'Сохранить эту вещь в библиотеку', mus_saveas: 'Название вещи:',
        mus_saved: 'Сохранено в библиотеку', mus_nothing: 'Пока ничего не играет',
        mus_lib: 'Сохранённые вещи', mus_ai: 'написано для этой комнаты', mus_piece: 'вещь',
        mus_composed: 'Написано', mus_failed: 'Не удалось написать — проверь URL / ключ / модель.',
        mus_badjson: 'Ответ не годится, оставляю то, что играло.',
        mus_nokey: 'Нет API-ключа — писать некому.',
        mus_lines: 'Реплик сцены читать',
        mus_prompt: 'Промпт композитора', mus_reset: 'Вернуть по умолчанию',
        mus_prompt_hint: 'Уходит по кнопке 🎼; числа проверяются перед игрой.',
        mus_horror: 'здесь кто-то есть', mus_danger: 'за тобой идут', mus_quest: 'дорога вперёд', mus_woodland: 'старый лес', mus_survival: 'ещё живой', mus_intimate: 'тихая близость', mus_romance: 'почти сказано вслух', mus_space: 'холод снаружи', mus_vampire: 'учтивый и мёртвый',
        mus_cafe: 'тёплая комната', mus_noir: 'что-то не так', mus_tender: 'нежное',
        mus_sad: 'тихая печаль', mus_tense: 'на нерве', mus_grand: 'торжественное', mus_curious: 'размышление',
        amb_h: 'Атмосфера', amb_on: 'Озвучивать комнаты',
        amb_hint: 'Синтезируется в браузере по названию и описанию комнаты.',
        amb_vol: 'Громкость', amb_room: 'Звуки комнаты', amb_pad: 'Гудеть фоном, когда музыка выключена',
        amb_pad_hint: 'Звучит только когда музыка выключена.',
        amb_street: 'мостовая', amb_traffic: 'машины', amb_forest: 'лес', amb_pad: 'мягкий фон', amb_storm: 'гроза', amb_clock: 'часы', amb_birds: 'птицы', amb_river: 'вода',
        amb_machine: 'механизмы', amb_bells: 'колокола', amb_snow: 'снег',
        amb_brief: 'Сказать словами, что тут должно быть слышно',
        amb_brief_ask: 'Что должно быть слышно в этой комнате?\nХватит нескольких слов — часы, дождь за окном, огонь.',
        mus_del: 'Удалить эту сохранённую вещь', mus_del_ask: 'Удалить «{name}» из библиотеки?',
        mus_deleted: 'Удалено',
        amb_nomatch: 'Не понял, как это должно звучать — выбери из списка.',
        amb_pick: 'Звук этой комнаты', amb_auto: 'По комнате', amb_none: 'Тишина',
        amb_now: 'Атмосфера: {what} — клик, чтобы выключить', amb_off: 'Атмосфера выключена — клик, чтобы включить',
        mus_off: 'Музыка выключена — клик, чтобы включить',
        amb_rain: 'дождь', amb_fire: 'огонь', amb_sea: 'море', amb_crowd: 'гомон',
        amb_night: 'ночь', amb_cave: 'капель', amb_wind: 'ветер', amb_room_p: 'тихая комната',
        amb_test: 'Послушать',
        btn_set_here: "📍 Мы уже здесь (без сообщения)",
        btn_here_mini: "Мы здесь",
        btn_save: "Сохранить",
        btn_cancel: "Отмена",
        unlock_title: "Как открыть дверь?",
        unlock_attempts: "Попыток взлома: {n}/2",
        unlock_use_key: "Использовать: {name} ({chance}% успеха)",
        unlock_broken: "Использовать: {name} (Замок сломан)",
        unlock_ask_char: "Спросить персонажа (сканировать чат)",
        unlock_force: "Попытаться выбить замок (шанс 10%)",
        enc_tag: "Внезапное событие",
        enc_default_situation: "Что-то шевелится, стоит вам войти в {name}...",
        enc_default_success: "Вы реагируете вовремя и сохраняете преимущество.",
        enc_default_fail: "Вы среагировали на миг позже — и всё пошло плохо.",
        enc_items_title: "Использовать предмет, чтобы получить преимущество?",
        enc_instructions: "Дождитесь, пока кнопка станет зелёной, и жмите как можно быстрее!",
        enc_wait: "Ждите...",
        enc_react: "ЖМИ!",
        enc_early: "Слишком рано! Вы дёрнулись раньше времени.",
        enc_send: "Отправить в чат",
        enc_item_outcome: "Используя {item}, вы оборачиваете ситуацию в свою пользу. {success}",
        enc_skip: "Пропустить",
        enc_loading: "Пока вы входите, что-то происходит…",
        enc_send_merged: "Добавить к приходу",
        enc_hold_send: "Сначала разберитесь с внезапным событием — его итог войдёт в это сообщение.",
        sync_label: "Сцена сейчас в",
        sync_go: "Перейти",
        sync_moved: "Карта перешла в «{room}» вслед за сценой.",
        sync_new_label: "Этого места нет на карте",
        sync_new_name: "Комната",
        sync_new_where: "Куда",
        sync_new_building: "＋ Новое здание в «{block}»",
        sync_new_bname: "Название здания",
        sync_new_add: "Добавить комнату",
        sync_new_later: "Не сейчас",
        sync_new_done: "Комната «{room}» добавлена, карта теперь там.",
        set_sync: "Следовать за карточкой сцены",
        set_sync_ask: "Предлагать переход (кнопка)",
        set_sync_auto: "Переходить автоматически",
        set_sync_off: "Выключено",
        style_chat: "Стиль для этого чата",
        style_default_opt: "По умолчанию (поле выше)",
        style_text: "Текст стиля выбранного пресета",
        style_new: "Новый пресет",
        style_del: "Удалить",
        style_auto: "Подобрать по карточке",
        style_char: "Использовать во всех чатах с этим персонажем",
        style_new_name: "Название нового пресета стиля:",
        style_del_confirm: "Удалить пресет стиля «{name}»?",
        style_auto_busy: "Читаю карточку…",
        style_auto_done: "Стиль «{name}» создан и выбран для этого чата.",
        style_auto_fail: "Не получилось подобрать стиль: {err}",
        style_in_use: "Стиль фона: {name}",
        style_global: "по умолчанию",
        solo_title: "Исследование · в одиночку",
        solo_at: "Вы находитесь в:",
        set_header: "RPG Map Engine (Карты)",
        set_enable: "Включить карты локаций",
        set_language: "Язык интерфейса",
        set_api: "🔌 Настройки API",
        set_url: "URL",
        set_key: "API-ключ",
        set_model: "Модель",
        set_depth: "Глубина карты", set_inchat: "Вставлять в чат", set_depth_off: "Работает с «Вставлять в чат»",
        set_event_chance: "Шанс события (0–1)",
        set_gen_counts: "Когда ИИ строит карту или регион", set_gen_blocks: "Регионов", set_gen_locs: "Локаций в регионе", set_gen_rooms: "Комнат в локации",
        set_scan: "📖 Сканирование лора ИИ при постройке",
        set_use_card: "Использовать карточку персонажа",
        set_use_lore: "Использовать лорбук",
        set_saves: "💾 Сохранения",
        set_export: "Экспорт вкладок (JSON)",
        set_export_full: "Экспорт вкладок + картинки (всё)",
        set_import: "Импорт вкладок (JSON)",
        toast_bundling: "Упаковываю картинки в файл...",
        toast_export_fail: "Ошибка экспорта.",
        set_force_regen: "Полностью перегенерировать карту ИИ",
        modal_title: "Карта местности",
        pane_tree: "Места",
        pane_info: "Комната",
        btn_editor: "⚙️ Редактор",
        tree_add_block: "Добавить регион (Блок)",
        tree_regen: "Перегенерировать ИИ",
        title_add_loc: "Добавить локацию",
        title_del_region: "Удалить регион",
        title_add_room: "Добавить комнату",
        title_del_loc: "Удалить локацию",
        title_del_room: "Удалить комнату",
        title_rename: "Переименовать",
        title_lock_open: "Открыть дверь вручную",
        title_lock_close: "Запереть дверь вручную",
        title_new_tab: "Создать новую вкладку карты",
        title_rename_tab: "Двойной клик — переименовать",
        sys_travel: "*[Система: Путешествие из {old} в {new}. Расстояние: {dist}. Время: {time}. Игрок отправляется в путь. {char}, отреагируй на нашу дорогу и путешествие!]*",
        sys_go_alone: "*Я отправляюсь один исследовать «{name}».*",
        sys_here_now: "*[Здесь сейчас: {list}.]*",
        sys_go_together: "*[Мы вместе входим в комнату «{name}». Описание комнаты: {desc}. Опиши наше прибытие сюда.]*",
        sys_end_solo: "*Я закончил исследовать «{name}» в одиночку и вернулся к тебе. (Персонаж не знает точно, что там произошло, но может догадываться и расспрашивать). Отыграй нашу встречу!*",
        sys_encounter: "*[Скрытое событие в {name}: {situation} Итог: {outcome}]*",
        travel_default_distance: "небольшое расстояние",
        travel_default_time: "некоторое время",
        default_room: "Обычная комната",
        ai_lang_names: "Все названия должны быть на русском языке и соответствовать заданной теме/сеттингу.",
        ai_lang_text: "Пиши на русском языке.",
        // испытания (1.12.0)
        tr_h: "⚔️ Испытания", tr_set_enabled: "Испытания в комнатах",
        tr_set_oncreate: "Добавлять испытания при создании карты",
        tr_set_combat: "Сканер боя RPG Vitals во время испытания",
        tr_set_depth: "Глубина строки испытания", tr_set_every: "Проверять шаг раз в N ответов", tr_set_long: "Торопить шаг после N ответов",
        tr_set_steps: "Шагов в испытании", tr_set_bosses: "Боссов в рейде", tr_set_max: "Испытаний не больше",
        tr_set_model: "Модель для испытаний",
        tr_pick_btn: "Подобрать по карточке", tr_pick_note: "Читает карточку персонажа (и лор, если он включён выше) и отмечает подходящие комнаты открытой карты.",
        tr_p_build: "Сборка испытания · {ROOM} {PLACE} {REGION} {GENRE} {TIER} {PARTY} {GENRE_RULES} {WORLD} {STEPS} {LANG} {TYPES}",
        tr_p_judge: "Проверка шага · {KIND} {GOAL} {FOES}", tr_p_pick: "Выбор комнат · {N} {GENRES} {ROOMS}",
        tr_p_rule: "Строка рассказчику · {TITLE} {N} {M} {KIND} {GOAL} {FOES_LINE}",
        tr_need_on: "Сначала включи карту.", tr_need_trials: "Сначала включи испытания.",
        tr_g_fantasy: "Опасное место", tr_gd_fantasy: "Враги и ловушки этого мира: склеп под школой вампиров, пробитый отсек корабля.", tr_gd_detective: "Улики, подозреваемые, допрос: кража в академии, заяц на борту.", tr_gd_everyday: "Мелкая нелепая цель всерьёз: последний пирожок в столовой, очередь в доке.", tr_gd_raid: "Отряд против нескольких боссов, у каждого свой приём.", tr_gd_tower: "Этаж за этажом, всё сложнее, страж на каждом пятом.", tr_set_scancard: "Испытания читают карточку персонажа", tr_set_scanlore: "Испытания читают лорбуки", tr_g_detective: "Детектив", tr_g_everyday: "Повседневность", tr_g_raid: "Рейд", tr_g_tower: "Бесконечная башня", tr_g_training: "Тренировка", tr_gd_training: "Спарринг, упражнения, манекены: жизнь на кону не стоит, поражение просто заканчивает тренировку. Награда — опыт и навыки, без предметов.", tr_sys_fall_training: "*Тренировка «{title}» окончена — отдохни и попробуй снова.*",
        tr_k_fight: "Бой", tr_k_obstacle: "Препятствие", tr_k_puzzle: "Загадка", tr_k_social: "Разговор", tr_k_boss: "Босс",
        tr_room_title: "Испытание", tr_make: "Сделать комнату испытанием", tr_genre: "Жанр", tr_tier: "Опасность",
        tr_edit: "Жанр и опасность", tr_edit_note: "После изменения испытание соберётся заново.",
        tr_reroll: "Собрать заново", tr_reroll_q: "Собрать испытание заново? Прогресс пропадёт.",
        tr_remove: "Убрать испытание", tr_remove_q: "Сделать «{name}» снова обычной комнатой?",
        tr_tower_reset: "На первый этаж", tr_tower_reset_q: "Вернуть башню на первый этаж? Рекорд останется.",
        tr_start: "Начать испытание", tr_continue: "Продолжить", tr_again: "Пройти ещё раз", tr_climb: "Подняться · этаж {n}", tr_open_card: "Показать карточку",
        tr_st_new: "Ещё не пройдено", tr_st_running: "Идёт · шаг {n} из {m}", tr_st_paused: "Брошено на полпути · {p}",
        tr_st_done: "Пройдено · {n}×", tr_st_floor: "Этаж {n} · рекорд {best}",
        tr_floor: "этаж {n}", tr_untitled: "Испытание",
        tr_building: "Собираю испытание…", tr_build_fail: "Не удалось собрать испытание",
        tr_raid_alone: "Рейд без отряда: в бой — в одиночку.",
        tr_card_label: "Идёт испытание", tr_fold: "Свернуть", tr_unfold: "Развернуть",
        tr_step_of: "Шаг {n} из {m}", tr_replies: "Ответов на этом шаге: {n}", tr_checking: "Проверяю шаг…",
        tr_long: "пора к развязке", tr_foes_note: "HP для справки: без RPG Vitals бой засчитывается по тексту.",
        tr_sys_start: "*Испытание «{title}» начинается. {intro}*", tr_note_step: "✓ Шаг {n} из {m} пройден: {goal}", tr_step_undone: "Этого ответа больше нет: снова шаг {n}.", tr_sys_resume: "*Снова в испытании «{title}»: шаг {n} из {m}.*", tr_sys_fall: "*Отряд пал. Испытание «{title}» провалено — можно вернуться и начать заново.*", tr_note_end: "🏆 Испытание «{title}» пройдено", tr_stage_desc: "Описываю комнату…", tr_send_wait: "Приход уже в поле ввода: отправь, когда ответ допишется.", tr_send_ready: "Начало испытания уже в твоём сообщении: допиши своё и отправь.", choice_skill_t: "Применяет навык «{name}»: цена снимается", tr_auto: "Просто играй: шаг проверяется сам после ответа. Кнопки — если ИИ застрял.", tr_btn_done: "Шаг пройден", tr_btn_back: "На шаг назад", tr_btn_retreat: "Отступить", tr_btn_stop: "Стоп",
        tr_btn_stop_t: "Сбросить испытание: без наград, прогресс пропадёт",
        tr_stop_q: "Остановить испытание? Прогресс пропадёт, наград не будет.",
        tr_stopped: "Испытание остановлено.", tr_retreated: "Отступление из «{name}». Прогресс сохранён.",
        tr_left_seen: "Отряд ушёл из комнаты: испытание подождёт.",
        tr_step_done: "Шаг {n} из {m} пройден", tr_foes_down: "враги повержены",
        tr_end_title: "Испытание пройдено", tr_end_badge: "Испытание пройдено", tr_end_floor: "Этаж {n} пройден",
        tr_end_none: "На этот раз — только слава.", tr_end_ok: "Забрать", tr_end_pick: "Нажми на то, что оставить.", tr_end_none_take: "Ничего не брать", tr_end_taken: "Забрано", tr_drag: "Перетащи, чтобы подвинуть", tr_r_xp_n: "+{n} опыта", tr_r_skill: "Очки навыков: +{n}", tr_r_key_n: "откроет запертую комнату", tr_next_floor: "На этаж {n}", tr_leave_tower: "Уйти из башни",
        tr_r_gold: "+{n} монет", tr_r_xp: "+{n} опыта", tr_r_key: "{name} — открывает «{room}»",
        tr_r_inv: "в инвентаре", tr_r_trophy: "в трофеях карты", tr_r_diary: "в дневнике",
        tr_picking: "Ищу комнаты для испытаний…", tr_picked: "Добавлено испытаний: {n}", tr_pick_fail: "Не удалось подобрать комнаты",
        tr_no_rooms: "На этой карте ещё нет комнат.",
        tr_list_rooms: "Испытания в этом чате", tr_list_empty: "Пока нет.", tr_list_nochat: "Открой чат, чтобы увидеть его испытания.",
        tr_trophies: "Трофеи", tr_trophies_empty: "Пока пусто. Сюда падают награды, когда инвентарь (Tavern RPG Engine) или дневник выключены.",
        tr_trophy_del: "Убрать трофей",
        inject_solo_lang: "Пиши строго на русском языке, держи описательный и атмосферный тон.",
        // room images
        img_section: "🖼️ Изображения комнат (ИИ)",
        img_enable: "Включить ИИ-изображения комнат",
        img_api_url: "URL API изображений",
        img_from_hub: "Рисует облако из Хаба ({model}). Поля ниже остаются твоими — вернутся, если в Хабе выбрать «своё».",
        img_mode: "Тип API изображений",
        img_mode_auto: "Автоопределение",
        img_mode_openai: "OpenAI images (/images/generations)",
        img_mode_openrouter: "OpenRouter / chat image (nano-banana, grok)",
        img_api_key: "Ключ API изображений",
        img_model: "Модель изображений",
        img_size: "Размер (например, 1024x576)", img_size_custom: "Пресет размера (или впиши свой ниже)",
        img_style: "Стиль",
        img_time: "Время суток (по умолчанию)",
        img_weather: "Погода (по умолчанию)",
        img_frame: "Рамка фото",
        img_frame_plain: "Обычная",
        img_frame_worn: "Потёртое аниме-фото",
        img_template: "Шаблон промпта · {ROOM} {STYLE} {TIME} {WEATHER} {SIZE}",
        tod_btn: "Сделать утро, вечер и ночь",
        strip_tod: "Время суток", strip_sea: "Сезоны", strip_make_missing: "Сделать недостающие", strip_remove_all: "Убрать все", tile_more: "Ещё: {name}", m_show: "Показать это", m_follow: "Снова по Scene Card", m_make: "Сделать (ИИ)", m_redo: "Сделать заново (ИИ)", m_file: "Своя картинка из файла", m_room_file: "Картинка комнаты из файла", m_del: "Удалить только это", m_deleted: "Удалено: {name}",
        tod_remove: "Убрать время суток",
        tod_morning: "Утро", tod_day: "День", tod_evening: "Вечер", tod_night: "Ночь", tod_main: "сама картинка",
        tod_making: "Делаю: {part}…", tod_done: "Время суток готово — фон следует за часами Scene Card.",
        tod_fail: "Не получилось сделать «{part}»: {err}", tod_nosrc: "Эту картинку нельзя отправить на правку (она лежит на другом сайте). Выбери или сгенерируй её заново.", tod_gone: "Ссылка на картинку этой комнаты больше не открывается — сервис хранит картинки недолго. Нарисуй картинку комнаты заново: теперь новые картинки сохраняются здесь, и время суток заработает.",
        tod_prompt: "Время суток: промпт правки · {TIME}", tod_reset: "По умолчанию",
        sea_mode: "Времена года", sea_off: "Выключены", sea_season: "Только сезоны (утро, вечер и ночь общие)", sea_full: "Полный цикл (у каждого сезона свои утро, вечер и ночь)",
        sea_south: "Южное полушарие (декабрь — лето)",
        sea_prompt: "Времена года: промпт правки · {SEASON}",
        sea_spring: "Весна", sea_summer: "Лето", sea_autumn: "Осень", sea_winter: "Зима",
        sea_btn: "Сделать весну, лето, осень и зиму", sea_all_for: "Все сезоны для «{part}»", sea_remove: "Убрать времена года",
        sea_done: "Времена года готовы — фон следует за датой Scene Card.",
        tod_pin: "Клик: показать это время суток (ещё раз — по Scene Card)", tod_pinned: "Выбрано вручную — клик ещё раз, и снова по Scene Card", tod_make_one: "Клик: сделать это время суток", tod_redo: "Сделать это время суток заново", tod_base_redo: "Перерисовать «{part}» по картинке «{from}» (остальное время суток остаётся)",
        tod_own: "Своя картинка из файла", tod_own_one: "Клик: выбрать свою картинку",
        oh_h: "👂 Кто где · подслушивание",
        oh_model: "Модель для «Кто где» и подслушивания",
        oh_auto: "Сама уточнять, кто где",
        oh_every: "Каждые N ответов",
        oh_scan: "Читать сообщений",
        oh_muffle_set: "Часть слов у двери не расслышать",
        oh_lines: "Реплик у двери",
        oh_inject: "Добавлять подслушанное у двери в основной промпт",
        oh_inject_letters: "Добавлять письма в основной промпт",
        oh_keep_letters: "Последних писем",
        oh_depth: "Глубина",
        oh_keep: "Последних сцен",
        oh_inject_hint: "Персонажи не узнают, что их подслушали.",
        oh_preset: "Шаблон сцен и писем",
        oh_preset_main: "Обычный",
        oh_preset_own: "Своя жизнь персонажа",
        oh_preset_custom: "Свой (поля ниже)",
        oh_p_where: "Промпт «Кто где»",
        oh_p_door: "Промпт двери · {ROOM} {N} {LANG}",
        oh_p_letter: "Промпт письма · {PLACE} {LANG}",
        where_title: "Кто где",
        where_you_are: "Ты сейчас",
        where_with_you: "с тобой",
        where_unknown: "неизвестно",
        where_away: "далеко",
        where_other: "другое место…",
        where_other_ph: "например, Лондон",
        where_nobody: "Пока некого отслеживать — добавь имя ниже.",
        where_add_ph: "Добавить персонажа…",
        where_add: "Добавить",
        where_remove: "Убрать из списка",
        where_hide: "Скрыть из списка",
        where_inj_on: "Подслушанное о нём идёт в промпт",
        where_inj_off: "Не идёт в промпт",
        oh_delete: "Удалить",
        oh_edit: "Править",
        where_free_on: "Живёт сам: модель решает, где он, даже если чат молчит",
        where_free_off: "Двигается, только если об этом сказано в чате",
        oh_scenetime: "Передавать дату, время и погоду из Scene Card",
        oh_announce: "Сообщать, кто в комнате, при входе",
        oh_scenecast: "Присутствующие из Scene Card — с тобой",
        oh_onclock: "Уточнять, кто где, при смене времени суток",
        oh_voices: "Сообщать, когда из соседней комнаты доносятся голоса",
        voices_from: "Из «{room}» доносятся голоса",
        oh_after: "Подслушанное и письма меняют «Кто где»",
        oh_chron: "Закадровая хроника при смене времени суток",
        oh_digest: "Утренняя сводка за ночь", oh_bonds: "Связи между ними: хроника помнит ссоры и примирения", oh_visits: "Гости: иногда кто-то приходит к тебе (не чаще раза в игровой день)", oh_todiary: "Записывать хронику в события Дневника", visit_title: "Стук в дверь — {name}", visit_in: "Впустить", visit_later: "Не сейчас", visit_turned: "{name} заходил(а), но {user} был(а) занят(а).", bonds_title: "Связи между ними", bonds_none: "Связей пока нет — их пишет хроника, или добавь сама.", bond_add: "Добавить связь", bond_state_ph: "Как они сейчас (пара слов)", bond_today: "сегодня", bond_days: "{n} дн. назад", bond_cool: "остыла — модели больше не говорится", bond_edit: "Править", bond_del: "Удалить",
        digest_title: "Пока тебя не было",
        oh_faces: "Портреты на карте",
        oh_injwhere: "Сводка «Кто где» в основной промпт",
        oh_p_after: "Промпт последствий",
        oh_p_chron: "Промпт хроники · {LANG}",
        inj_where_head: "Где сейчас люди (фон для согласованности — упоминать, только если к этому ведёт история):",
        inj_where_with: "рядом с {user}",
        routine_title: "Распорядок дня",
        routine_week: "Будни", routine_weekend: "Выходные",
        routine_weekend_hint: "В субботу и воскресенье, по дате из Scene Card. Пустое время — как в будни.",
        routine_gen: "Составить распорядок", routine_gen_busy: "Продумываю его день…", routine_gen_done: "Распорядок для {name} готов — поправь, что захочешь.",
        oh_p_routine: "Промпт распорядка",
        routine_hint: "Двигает по часам из Scene Card, без запросов к модели. Пустое время решает модель.",
        routine_for_map: "Этот распорядок — для карты «{map}»; у другой вкладки свой.", routine_clear: "Очистить распорядок", routine_clear_t: "Убрать все части распорядка на этой карте — и будни, и выходные",
        part_morning: "Утро", part_day: "День", part_evening: "Вечер", part_night: "Ночь",
        oh_scenetime_none: "RPG Scene Card не установлен или не загружен.",
        oh_edit_hint: "Исправить письмо прямо здесь",
        oh_save: "Сохранить",
        oh_cancel: "Отмена",
        oh_purge: "Удалить те, что не в сюжет ({n})",
        oh_compress: "Сжимать длинные карточки",
        oh_compress_over: "Сжимать, если больше (токенов)",
        oh_briefs_reset: "Сжать заново",
        oh_p_brief: "Промпт сжатия · {N}",
        where_hidden: "Скрыто: {n}",
        where_unhide: "Вернуть",
        where_pinned: "Закреплено: меняешь только ты",
        where_held_on: "Удерживается здесь (заперт, связан, прикован к постели): распорядок, планы и жизнь за кадром его не двигают",
        where_held_off: "Не удерживается: распорядок, планы и своя жизнь могут его переместить",
        where_unpinned: "Не закреплено: карта и модель могут обновить",
        where_ask: "Где все?",
        where_updated: "Обновлено: {n}",
        where_same: "Ничего нового о том, кто где.",
        where_src_diary: "Из дневника",
        where_place_of: "Где {name}",
        where_here: "Здесь",
        oh_title_door: "Подслушать у двери",
        oh_title_letter: "Донесение издалека",
        oh_listen: "Подслушать",
        oh_news: "Донесение",
        oh_ajar: "дверь приоткрыта",
        oh_listening: "Прислушиваюсь…",
        oh_writing: "Осведомитель пишет…",
        oh_meanwhile: "тем временем",
        oh_letter_title: "Пока вас не было…",
        oh_sign: "ваш верный осведомитель",
        oh_more: "Слушать дальше",
        oh_more_letter: "Ещё донесение",
        oh_forget: "Не в сюжет",
        oh_remember: "В сюжет",
        oh_forget_hint: "Просто почитать: остаётся в списке, но не уходит модели. Нажми ещё раз, чтобы вернуть в сюжет",
        oh_muffled: "не расслышать",
        oh_close: "Закрыть",
        oh_failed: "Не получилось — попробуй ещё раз.",
        oh_unknown: "Где {name} — неизвестно. Укажи в «Кто где».",
        oh_with_you: "{name} сейчас рядом с тобой.",
        oh_history: "Подслушано",
        inj_oh_head: "{user} тайком подслушал(а) или узнал(а) следующее. Персонажи НЕ знают, что {user} это знает: это может влиять на поступки {user}, но персонажи не упоминают этого, пока {user} сам(а) не раскроет.",
        inj_oh_door: "У двери «{place}»:",
        inj_oh_letter: "Донесение ({place}):",
        scene_h: "🎬 Смена сцены", scene_style: "Переход", scene_fade: "Растворение", scene_dark: "Через темноту", scene_drift: "Живая камера (медленное приближение)",
        scene_hint: "Картинка, звук комнаты и музыка меняются в один такт.", scene_title: "Показывать название комнаты при входе", scene_life: "Живой фон: дышащая камера, свет времени суток, пылинки в воздухе",
        sub_prompts: "Промпты", sub_composer: "Композитор", sub_img_api: "API изображений", sub_img_look: "Картинка", img_size_lbl: "Размер",
        set_sync_bg: "Менять фон чата при входе в комнату",
        set_save_bg: "Также сохранять генерации в папку фонов (эксперим.)",
        btn_pick_image: "Выбрать картинку из файла",
        toast_bg_uploaded: "Изображение сохранено в папку фонов.",
        toast_bg_upload_fail: "Не удалось сохранить в папку фонов (эксперим.).", toast_bg_link: "В папку фонов не сохранено: сервис картинок прислал только ссылку, которую страница не может скачать. Пока картинка показывается по ссылке — такие ссылки со временем пропадают.",
        btn_gen_image: "Сгенерировать изображение (ИИ)",
        btn_regen_image: "Перегенерировать изображение (ИИ)",
        btn_remove_image: "Удалить изображение",
        toast_img_generating: "ИИ рисует комнату...", img_generating_status: "Генерирую изображение...",
        toast_img_done: "Изображение комнаты готово!",
        toast_img_fail: "Не удалось сгенерировать изображение.",
        toast_img_disabled: "Сначала включите и настройте изображения комнат в настройках.",
        scan_keywords: ["открой", "открыл", "войди", "входи", "внутрь", "внутри", "впуск", "заходи", "добро пожаловать", "проходи", "отпер"],
        key_words: ["ключ", "отмычк", "ключик", "key", "pick"],
    }
};

function langObj() { return I18N[settings.language] || I18N.en; }
function t(key, vars) {
    let str = langObj()[key];
    if (str === undefined) str = I18N.en[key];
    if (str === undefined) str = key;
    if (typeof str === 'string' && vars) {
        for (const k in vars) str = str.split(`{${k}}`).join(vars[k]);
    }
    return str;
}

const defaultSettings = {
    enabled: false,
    language: 'en',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    model: 'google/gemma-4-31b-it',
    temperature: 0.8,
    injectDepth: 1,
    inChat: false,          // off: the map context goes to the top of the prompt, as always; on: into the chat at the map depth (a local model then re-reads only the end)
    scanCard: true,
    scanLore: false,
    eventChance: 0.25, // chance of a hidden random event when entering a location
    // (1.10.7) how much the AI builds at once: regions, places in a region, rooms in a place
    genBlocks: 2, genLocs: 2, genRooms: 2,
    sceneSync: 'ask',  // follow RPG Scene Card's location: 'ask' | 'auto' | 'off'
    images: {
        enabled: false,
        mode: 'auto',      // 'auto' | 'openai' | 'openrouter'
        apiUrl: '',        // OpenAI-images-compatible base, or OpenRouter base
        apiKey: '',
        model: '',
        size: '1280x720',  // 16:9; a 1024-wide picture stretched over a whole screen looks soft
        style: 'modern anime setting, clean semi-realistic detail, neon and natural light',
        timeOfDay: 'night with moonlight and candlelight, dark atmosphere',
        weather: 'clear weather',
        frame: 'worn',     // 'plain' | 'worn'
        syncBackground: false,   // change chat background when entering a room
        saveToBgFolder: false,   // (experimental) upload generated images to ST backgrounds/
        /* Named setting styles. The field above stays the global default; a chat (or
           every chat with one character) can point at one of these instead, so a
           Victorian mystery and a cyberpunk run stop sharing one hand-edited line. */
        stylePresets: null,      // [{ id, name, style }] — seeded on first load
        charStyle: {},           // character avatar -> preset id ('' = the global field)
        template: 'Generate a background scene: an empty location with no characters and no people. Anime visual novel background, detailed digital painting of {ROOM}. Setting style: {STYLE}. Time of day: {TIME}. Weather: {WEATHER}. Wide establishing shot, 16:9 aspect ratio (about {SIZE}), no people, no characters, empty scene, highly detailed environment, atmospheric depth, soft volumetric cinematic lighting.'
    },
    mapStates: {},
    mapStamps: {},  // chatId -> last-used timestamp, lets stale map states be pruned
    // These two belong to the extension, not to a single chat's map. They were added
    // by matching on "isEditMode: false", which exists in freshMapState() as well —
    // and that is where they landed, so settings.ambience was undefined everywhere
    // and every map state carried a copy of them instead.
    strictJson: true,
    // exploring alone (1.7.0): where the Game Master rule sits, its words, and who offers the choices
    descPrompt: '',          // your own prompt for room descriptions ('' = the standard one)
    descStyleChar: {},       // character avatar -> room description style (default/otome/cozy/dark/fairy/modern)
    autoBuild: false,        // on: a new chat builds its map by itself; off: the start card waits for a choice
    explore: { depth: 1, rule: '', choicesFrom: 'model2', scan: 6, count: 4, model: '', prompt: '' },
    scene: { style: 'fade', title: false, life: true },
    // (1.12.0) trials in rooms: on/off, picking rooms when a map is made, where the line sits, how often a step is checked
    trials: { enabled: true, onCreate: false, scanCard: true, scanLore: true, maxPick: 2, depth: 1, checkEvery: 1, longAfter: 8, steps: 4, bosses: 4, autoCombat: true, model: '', buildPrompt: '', judgePrompt: '', pickPrompt: '', rule: '' },
    overhear: { auto: false, every: 10, scan: 30, model: '', muffle: true, lines: 6, inject: false, depth: 4, keep: 3, injectLetters: false, letterDepth: 4, letterKeep: 2, preset: 'own', presetChosen: false, wherePrompt: '', doorPrompt: '', letterPrompt: '', compress: true, compressOver: 400, sceneTime: false, announce: true, sceneCast: true, onClock: true, voices: true, aftermath: true, chronicle: true, digest: true, visits: false, bonds: true, toDiary: false, faces: true, injectWhere: false, whereDepth: 6, afterPrompt: '', chroniclePrompt: '', routinePrompt: '', briefPrompt: '', briefs: {} },
    ambience: { enabled: false, volume: 40, room: true, padAlt: false, music: true, musicVol: 55, prompt: '', sceneLines: 1, library: [] }
};

let settings = {};

// Escape user/AI-provided names before inserting them into HTML. Names come
// from the AI and from prompt() — a quote or "<" in a room name used to break
// the markup (and was an injection vector via steered AI output).
function escapeHtml(x) {
    return String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function cloneState(s) { try { return JSON.parse(JSON.stringify(s)); } catch (e) { return s; } }

// ============================================================
// CHAT OWNERSHIP (same pattern as the Tavern engine)
// Async AI calls can finish AFTER the user switched chats; without this guard
// generateMapFromLore would write a map built from the OLD chat's lore into
// the NEW chat's state.
// ============================================================
let mapChatId = null;   // the chat mapState in memory actually belongs to
function ownsChat(id) { return !!(id && mapChatId === id && getContext().chatId === id); }

function freshMapState() {
    return {
        maps: [{ name: "Main", blocks: [] }],
        activeMapIndex: 0,
        activeBlockIndex: 0,
        activeSubloc: null,
        isSolo: false,
        soloHistoryCount: 0,
        mapGenerated: false,
        isEditMode: false,
        imgStyleSet: false,   // true once this chat picked its own background style
        imgStyleId: ''        // '' = the global style field, otherwise a preset id
    };
}
let mapState = freshMapState();

function loadSettings() {
    if (!extension_settings[MODULE_NAME]) extension_settings[MODULE_NAME] = {};
    settings = Object.assign({}, defaultSettings, extension_settings[MODULE_NAME]);
    if (!settings.mapStates) settings.mapStates = {};
    if (!settings.mapStamps) settings.mapStamps = {};
    // deep-merge the nested images object so a saved config keeps future defaults
    settings.images = Object.assign({}, defaultSettings.images, extension_settings[MODULE_NAME].images || {});
    normalizeStylePresets();
    if (!['ask', 'auto', 'off'].includes(settings.sceneSync)) settings.sceneSync = 'ask';
    // Same for ambience, and for the same reason: Object.assign above is shallow, so a
    // config saved before music existed replaces the whole object and every key added
    // since — music, musicVol, prompt, sceneLines, library — simply vanishes.
    settings.ambience = Object.assign({}, defaultSettings.ambience, extension_settings[MODULE_NAME].ambience || {});
    settings.explore = Object.assign({}, defaultSettings.explore, extension_settings[MODULE_NAME].explore || {});
    if (!['model2', 'main', 'off'].includes(settings.explore.choicesFrom)) settings.explore.choicesFrom = 'model2';
    settings.scene = Object.assign({}, defaultSettings.scene, extension_settings[MODULE_NAME].scene || {});
    settings.trials = Object.assign({}, defaultSettings.trials, extension_settings[MODULE_NAME].trials || {});
    for (const [k, lo, hi, d] of [['maxPick', 1, 6, 2], ['depth', 0, 50, 1], ['checkEvery', 1, 5, 1], ['longAfter', 2, 50, 8], ['steps', 3, 6, 4], ['bosses', 1, 5, 4]]) {
        const v = Number(settings.trials[k]);
        settings.trials[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
    }
    ['enabled', 'onCreate', 'autoCombat', 'scanCard', 'scanLore'].forEach(k => { if (typeof settings.trials[k] !== 'boolean') settings.trials[k] = !!defaultSettings.trials[k]; });
    ['model', 'buildPrompt', 'judgePrompt', 'pickPrompt', 'rule'].forEach(k => { if (typeof settings.trials[k] !== 'string') settings.trials[k] = ''; });
    if (!['fade', 'dark', 'drift'].includes(settings.scene.style)) settings.scene.style = 'fade';
    settings.scene.title = settings.scene.title === true;
    const ohSaved = extension_settings[MODULE_NAME].overhear || {};
    settings.overhear = Object.assign({}, defaultSettings.overhear, ohSaved);
    // texts edited before the templates existed are kept, as your own
    if (!ohSaved.preset && (String(ohSaved.doorPrompt || '').trim() || String(ohSaved.letterPrompt || '').trim())) settings.overhear.preset = 'custom';
    // "the character's own life" became the default: a template nobody chose by hand follows it
    if (settings.overhear.preset === 'main' && !ohSaved.presetChosen) settings.overhear.preset = 'own';
    if (!['main', 'own', 'custom'].includes(settings.overhear.preset)) settings.overhear.preset = 'own';
    if (!settings.overhear.briefs || typeof settings.overhear.briefs !== 'object') settings.overhear.briefs = {};
    // letters had no switch of their own: whoever had the shared one on keeps them in
    if (ohSaved.injectLetters === undefined && ohSaved.inject === true) settings.overhear.injectLetters = true;
    for (const [k, lo, hi, d] of [['whereDepth', 0, 50, 6], ['every', 2, 100, 10], ['scan', 4, 80, 30], ['lines', 2, 12, 6], ['depth', 0, 50, 4], ['keep', 1, 10, 3], ['letterDepth', 0, 50, 4], ['letterKeep', 1, 10, 2], ['compressOver', 100, 4000, 400]]) {
        const v = Number(settings.overhear[k]);
        settings.overhear[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
    }
    for (const [k, lo, hi, d] of [['depth', 0, 50, 1], ['scan', 1, 30, 6], ['count', 2, 6, 4]]) {
        const v = Number(settings.explore[k]);
        settings.explore[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
    }
    // heal NaN/garbage saved from empty number inputs by older builds
    if (!Number.isFinite(settings.injectDepth)) settings.injectDepth = defaultSettings.injectDepth;
    if (!Number.isFinite(settings.eventChance)) settings.eventChance = defaultSettings.eventChance;
    for (const [k, max] of [['genBlocks', 8], ['genLocs', 8], ['genRooms', 10]]) {
        const v = parseInt(settings[k], 10);
        settings[k] = Number.isFinite(v) ? Math.min(max, Math.max(1, v)) : defaultSettings[k];
    }
}
// how many of each the AI is asked for (1.10.7 — they were a fixed 2 × 2 × 2)
function genCounts() {
    const n = (k, max) => { const v = parseInt(settings[k], 10); return Number.isFinite(v) ? Math.min(max, Math.max(1, v)) : 2; };
    return { blocks: n('genBlocks', 8), locs: n('genLocs', 8), rooms: n('genRooms', 10) };
}

// Per-chat map states used to live in settings forever, bloating settings.json.
// States untouched for STATE_TTL days are dropped; they remain recoverable from
// the rpg_map_checkpoint backup written into the chat itself.
const STATE_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days
function pruneOldStates() {
    const now = Date.now();
    let changed = false;
    for (const id of Object.keys(settings.mapStates)) {
        if (!settings.mapStamps[id]) { settings.mapStamps[id] = now; changed = true; continue; } // migrate
        if (now - settings.mapStamps[id] > STATE_TTL_MS) {
            delete settings.mapStates[id];
            delete settings.mapStamps[id];
            changed = true;
        }
    }
    for (const id of Object.keys(settings.mapStamps)) {
        if (!settings.mapStates[id]) { delete settings.mapStamps[id]; changed = true; }
    }
    if (changed) saveSettings();
}
function saveSettings() {
    extension_settings[MODULE_NAME] = settings;
    if (typeof saveSettingsDebounced === 'function') saveSettingsDebounced();
}

function isGroupChat() {
    return !!selected_group;
}

function loadMapState() {
    const context = getContext();
    const chatId = context.chatId;
    if (!chatId) { mapChatId = null; return; }

    mapChatId = chatId;   // claim the chat: async work from a previous chat may no longer save
    if (!settings.mapStamps) settings.mapStamps = {};
    settings.mapStamps[chatId] = Date.now();   // touch: keeps this chat's state from being pruned

    if (settings.mapStates[chatId]) {
        mapState = settings.mapStates[chatId];
    } else {
        const chat = context.chat;
        let restored = false;
        if (chat && chat.length > 0) {
            for (let i = chat.length - 1; i >= 0; i--) {
                if (chat[i].extra && chat[i].extra.rpg_map_checkpoint) {
                    // copy: never share a live object with the chat file (same fix
                    // as the Tavern engine). Sharing meant every checkpoint pointed
                    // at ONE object, so a branch restore returned the LATEST map
                    // instead of a point-in-time snapshot.
                    mapState = cloneState(chat[i].extra.rpg_map_checkpoint);
                    settings.mapStates[chatId] = mapState;
                    saveSettings();
                    restored = true;
                    toastr.success(t('toast_restored'));
                    break;
                }
            }
        }

        if (!restored) {
            mapState = freshMapState();
            settings.mapStates[chatId] = mapState;
        }
    }

    // migrate legacy shape (flat blocks -> maps[])
    if (!mapState.maps) {
        mapState.maps = [{ name: "Main", blocks: mapState.blocks || [] }];
        mapState.activeMapIndex = 0;
        delete mapState.blocks;
        saveMapState();
    }
    if (mapState.activeBlockIndex === undefined) mapState.activeBlockIndex = 0;

    // heal any corrupted room data (bad desc/name/image from past AI errors)
    let healed = false;
    (mapState.maps || []).forEach(map => (map.blocks || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => { if (normalizeSubloc(s)) healed = true; }))));
    if (healed) saveMapState();

    // Re-link activeSubloc to the live tree object. After a page reload the
    // deserialized activeSubloc is a DETACHED COPY — editing the room in the
    // tree then no longer updated the desc used by the solo injection.
    if (mapState.activeSubloc && mapState.activeSubloc.name) {
        let linked = null;
        // (1.10.5) on the map you were on — another tab may be open, with a room of the same name
        const hm = (mapState.maps || []).find(m => m && mapState.hereMap && m.id === mapState.hereMap);
        ((hm && hm.blocks) || getActiveBlocks() || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
            if (!linked && s.name === mapState.activeSubloc.name) linked = s;
        })));
        if (linked) mapState.activeSubloc = linked;
    }

    // Auto-build only when the AI is actually configured; otherwise every chat
    // open produced an error toast forever.
    if (settings.autoBuild && !mapState.mapGenerated && apiKey() && context.chat && context.chat.length > 0) {
        generateMapFromLore();
    }
    renderMapTree();
    updateContextInjection();
    updateSoloBar();
    if (mapState.activeSubloc) applyRoomBackground(mapState.activeSubloc);
}

function saveMapState() {
    const context = getContext();
    const chatId = context.chatId;
    if (!chatId) return;
    if (mapChatId && chatId !== mapChatId) return;   // state belongs to a chat we left — never cross-write
    settings.mapStates[chatId] = mapState;
    if (!settings.mapStamps) settings.mapStamps = {};
    settings.mapStamps[chatId] = Date.now();
    saveSettings();

    const chat = context.chat;
    if (chat && chat.length > 0) {
        const lastMsg = chat[chat.length - 1];
        if (!lastMsg.extra) lastMsg.extra = {};
        // Backup as a COPY, never a live reference (a live ref made all
        // checkpoints in the chat point at one mutating object).
        lastMsg.extra.rpg_map_checkpoint = cloneState(mapState);
        saveChatDebounced();
    }
}

function getActiveBlocks() {
    if (!mapState.maps[mapState.activeMapIndex]) {
        mapState.maps[mapState.activeMapIndex] = { name: "Main", blocks: [] };
    }
    if (!mapState.maps[mapState.activeMapIndex].blocks) {
        mapState.maps[mapState.activeMapIndex].blocks = [];
    }
    return mapState.maps[mapState.activeMapIndex].blocks;
}

// Smart API
/* ============================================================
   AMBIENCE — synthesised, not sampled
   ------------------------------------------------------------
   No audio files ship with this and none are downloaded. Everything you hear is
   built on the fly out of filtered noise and a few oscillators, which means it
   costs nothing, never repeats itself, and carries no licence.

   Two layers, either of which can be silenced on its own:
     · the room    — rain, fire, wind, sea, a crowd, crickets, dripping stone
     · the mood    — a slow chord pad underneath, in a scale chosen by the place

   The room's own words decide what plays: a description mentioning a hearth gets
   fire, one mentioning gulls gets sea. Nothing to tag by hand unless you want to.
   ============================================================ */

const AMB = {
    ctx: null,
    master: null,
    roomGain: null,
    padGain: null,
    nodes: [],          // everything currently making sound, so it can be stopped
    padTimer: null,
    current: '',        // which profile is playing
    started: false
};

/* ---------- the palettes ----------
   Keywords are matched against the room's name and description in both languages.
   First match wins, so the more specific profiles are listed first. */
const AMB_PROFILES = [
    {
        id: 'rain', icon: '🌧️',
        words: ['rain', 'storm', 'downpour', 'drizzle', 'wet street', 'дожд', 'ливень', 'гроз', 'моросит', 'слякоть'],
        scale: [0, 3, 5, 7, 10], root: 174.61,   // F minor pentatonic — grey and patient
        build: (a) => [a.noise('pink', 0.040, 950, 0.7), a.noise('white', 0.006, 3600, 0.4), a.drip(0.035, 4.2)]
    },
    {
        id: 'fire', icon: '🔥',
        words: ['fire', 'hearth', 'fireplace', 'candle', 'forge', 'kiln', 'огон', 'камин', 'очаг', 'свеч', 'горн', 'кузн', 'печ'],
        scale: [0, 2, 4, 7, 9], root: 196.00,    // G major pentatonic — warm
        build: (a) => [a.noise('brown', 0.10, 900, 0.8), a.crackle(0.16)]
    },
    {
        id: 'sea', icon: '🌊',
        words: ['sea', 'ocean', 'shore', 'harbour', 'harbor', 'dock', 'pier', 'gull', 'ship', 'море', 'морск', 'океан', 'берег', 'гаван', 'причал', 'пристан', 'чайк', 'корабл', 'палуб'],   // not 'мор': it swallowed 'мороз'
        scale: [0, 2, 5, 7, 9], root: 146.83,    // D — open and rolling
        build: (a) => [a.surf(0.085), a.noise('pink', 0.022, 800, 0.5)]
    },
    {
        id: 'crowd', icon: '🍺',
        words: ['tavern', 'inn', 'market', 'bazaar', 'ballroom', 'party', 'crowd', 'feast', 'таверн', 'трактир', 'рынок', 'базар', 'бальн', 'бал ', 'толп', 'пир', 'кабак', 'зал'],
        scale: [0, 2, 4, 7, 9], root: 220.00,
        build: (a) => [a.murmur(0.09), a.noise('brown', 0.04, 500, 0.5)]
    },
    {
        id: 'forest', icon: '🌲',
        words: ['forest', 'wood', 'grove', 'thicket', 'glade', 'trail', 'pine', 'oak',
            'лесн', 'в лесу', 'лес,', 'лес.', 'лес ', 'чащ', 'бор ', 'роща', 'полян', 'тропа', 'ельник', 'дубрав'],
        scale: [0, 2, 5, 7, 9], root: 155.56,
        build: (a) => [a.leaves(0.075), a.birds(0.05), a.creak(0.07)]
    },
    {
        id: 'night', icon: '🦗',
        // no 'forest'/'лес' here: the woodland palette is more specific and was losing
        // every wooded path to a generic night
        words: ['night', 'garden', 'meadow', 'field', 'ноч', 'сад', 'луг', 'парк'],
        scale: [0, 2, 3, 7, 8], root: 164.81,    // E minor-ish — still and cool
        build: (a) => [a.noise('pink', 0.05, 700, 0.4), a.crickets(0.09)]
    },
    {
        id: 'cave', icon: '💧',
        words: ['cave', 'cellar', 'crypt', 'dungeon', 'tunnel', 'catacomb', 'vault', 'пещер', 'подвал', 'погреб', 'склеп', 'подземел', 'туннел', 'катакомб', 'темниц'],
        scale: [0, 1, 5, 7, 8], root: 110.00,    // low and airless
        build: (a) => [a.noise('brown', 0.07, 320, 0.9), a.drip(0.09, 6.5)]
    },
    {
        id: 'wind', icon: '🌬️',
        words: ['mountain', 'cliff', 'tower', 'battlement', 'moor', 'plain', 'desert', 'roof', 'гор', 'скал', 'башн', 'стен', 'пустош', 'равнин', 'пустын', 'крыш', 'чердак'],
        scale: [0, 2, 4, 7, 11], root: 130.81,
        build: (a) => [a.wind(0.055)]
    },
    {
        id: 'storm', icon: '⛈️',
        words: ['thunder', 'lightning', 'tempest', 'gale', 'гроз', 'гром', 'молни', 'бур', 'шторм', 'ураган'],
        scale: [0, 2, 3, 7, 8], root: 138.59,
        build: (a) => [a.noise('pink', 0.05, 900, 0.7), a.rumble(0.11, 13), a.drip(0.03, 3.6)]
    },
    {
        id: 'clock', icon: '🕰️',
        words: ['clock', 'study at night', 'waiting room', 'parlour', 'часы', 'маятник', 'приёмн', 'приемн', 'ожидан', 'гостин'],
        scale: [0, 2, 4, 7, 9], root: 174.61,
        build: (a) => [a.noise('brown', 0.05, 400, 0.6), a.tick(0.045, 1.0)]
    },
    {
        id: 'birds', icon: '🐦',
        words: ['morning', 'dawn', 'orchard', 'terrace', 'balcony', 'утр', 'рассвет', 'сад утром', 'террас', 'балкон', 'опушк'],
        scale: [0, 2, 4, 7, 9], root: 196.00,
        build: (a) => [a.noise('pink', 0.04, 900, 0.4), a.birds(0.07)]
    },
    {
        id: 'river', icon: '🏞️',
        words: ['river', 'stream', 'brook', 'waterfall', 'well', 'fountain', 'рек', 'ручей', 'поток', 'водопад', 'колодец', 'фонтан', 'мельниц'],
        scale: [0, 2, 5, 7, 9], root: 164.81,
        build: (a) => [a.swell(0.11, 1700, 0.14, 500), a.noise('white', 0.02, 3600, 0.4)]
    },
    {
        id: 'machine', icon: '⚙️',
        words: ['engine', 'boiler', 'factory', 'mill', 'generator', 'ship below', 'lab', 'мотор', 'котельн', 'завод', 'фабрик', 'генератор', 'машинн', 'лаборатор', 'трюм'],
        scale: [0, 1, 3, 6, 8], root: 110.00,
        build: (a) => [a.drone(0.045, 62), a.noise('brown', 0.06, 380, 0.7)]
    },
    {
        id: 'bells', icon: '🔔',
        words: ['church', 'chapel', 'cathedral', 'monastery', 'bell tower', 'церк', 'часовн', 'собор', 'монастыр', 'колокол', 'звонниц'],
        scale: [0, 2, 4, 7, 11], root: 146.83,
        build: (a) => [a.noise('brown', 0.05, 300, 0.9), a.bells(0.10)]
    },
    {
        id: 'snow', icon: '❄️',
        words: ['snow', 'winter', 'frost', 'blizzard', 'ice', 'снег', 'зим', 'мороз', 'метел', 'вьюг', 'лёд', 'лед '],
        scale: [0, 2, 3, 7, 10], root: 155.56,
        build: (a) => [a.wind(0.08), a.noise('white', 0.012, 2200, 0.3)]
    },
    {
        id: 'street', icon: '🐎',
        words: ['street', 'lane', 'square', 'cobble', 'carriage', 'coach', 'cab', 'market street', 'boulevard',
            'улиц', 'мостов', 'площад', 'булыжн', 'карет', 'экипаж', 'извозчик', 'бульвар', 'переулок днём'],
        scale: [0, 2, 4, 7, 9], root: 174.61,
        // hooves and iron-rimmed wheels on stone, with voices too far off to make out
        build: (a) => [a.noise('brown', 0.045, 520, 0.6), a.hooves(0.09), a.murmur(0.045)]
    },
    {
        id: 'traffic', icon: '🚗',
        words: ['traffic', 'highway', 'motorway', 'city street', 'downtown', 'intersection', 'siren',
            'трасс', 'шоссе', 'проспект', 'перекрёст', 'перекрест', 'центр город', 'сирен', 'машин'],
        scale: [0, 1, 3, 7, 8], root: 116.54,
        build: (a) => [a.drone(0.03, 48), a.passby(0.10), a.noise('brown', 0.05, 420, 0.6)]
    },
    {
        id: 'pad', icon: '🎐',
        // The old drone, kept on purpose: sometimes a scene wants air under it and
        // nothing that sounds like a place. Chosen by hand or by the model, never by
        // accident — it used to play under everything and muddy every piece.
        words: [],
        scale: [0, 2, 5, 7, 9], root: 146.83,
        build: (a) => [a.swell(0.055, 620, 0.05, 260), a.noise('brown', 0.025, 300, 0.6)]
    },
    {
        id: 'room', icon: '🕯️',                  // the fallback: an interior, quiet
        words: [],
        scale: [0, 2, 4, 7, 9], root: 174.61,
        build: (a) => [a.noise('brown', 0.055, 420, 0.6)]
    }
];

/* Short Latin keys must match whole words. "cat" lives inside "cat-like" harmlessly,
   but also inside "delicate"; "ice" inside "voice"; "tea" inside "entertaining"; "well"
   inside "swell". Cyrillic keys stay substring matches on purpose — Russian inflects,
   so "лесн" has to catch "лесную", and its stems are long enough not to collide. */
function wordHit(hay, key) {
    const k = String(key || '').toLowerCase();
    if (!k) return false;
    if (/[\u0400-\u04FF]/.test(k)) return hay.includes(k);      // Cyrillic: as before
    if (k.length > 5 || /\s/.test(k)) return hay.includes(k);    // long or multi-word: safe
    let i = hay.indexOf(k);
    while (i !== -1) {
        const before = i === 0 ? ' ' : hay[i - 1];
        const after = (i + k.length >= hay.length) ? ' ' : hay[i + k.length];
        if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
        i = hay.indexOf(k, i + 1);
    }
    return false;
}

function ambPickProfile(sub, locName, blockName) {
    if (!sub) return null;
    // Your choice first, then the model's, then the words. "auto" means you have not
    // chosen, which is exactly when the model is allowed to.
    if (sub.ambience === 'off') return null;
    if (sub.ambience && sub.ambience !== 'auto') {
        return AMB_PROFILES.find(p => p.id === sub.ambience) || null;
    }
    if (sub.ambienceAI) {
        if (sub.ambienceAI === 'off') return null;
        const m = AMB_PROFILES.find(p => p.id === sub.ambienceAI);
        if (m) return m;
    }
    const hay = [sub.name, sub.desc, locName, blockName].filter(Boolean).join(' ').toLowerCase();
    for (const p of AMB_PROFILES) {
        if (!p.words.length) continue;
        if (p.words.some(w => wordHit(hay, w))) return p;
    }
    return AMB_PROFILES[AMB_PROFILES.length - 1];
}

/* ---------- the workshop ---------- */
function ambTools(ctx, dest) {
    const now = () => ctx.currentTime;

    // Noise is the backbone of every natural sound. Two seconds of it, looped, with
    // the spectrum shaped by the type: white hisses, pink rustles, brown rumbles.
    function noiseBuffer(kind) {
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, last = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            if (kind === 'white') d[i] = w;
            else if (kind === 'pink') {
                b0 = 0.99765 * b0 + w * 0.0990460;
                b1 = 0.96300 * b1 + w * 0.2965164;
                b2 = 0.57000 * b2 + w * 1.0526913;
                d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
            } else {
                last = (last + 0.02 * w) / 1.02;
                d[i] = last * 3.5;
            }
        }
        return buf;
    }

    function noise(kind, gain, cutoff, q) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer(kind);
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = q || 0.6;
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f).connect(g).connect(dest);
        src.start();
        return { stop: () => { try { src.stop(); } catch (e) { } }, gain: g };
    }

    // Slow swells: the sea, and the breath of wind. One oscillator far below hearing
    // opens and closes a filter, which is what makes it sound alive rather than looped.
    function swell(gain, cutoff, rate, depth) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer('pink'); src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.9;
        const lfo = ctx.createOscillator(); lfo.frequency.value = rate;
        const lfoGain = ctx.createGain(); lfoGain.gain.value = depth;
        lfo.connect(lfoGain).connect(f.frequency);
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f).connect(g).connect(dest);
        src.start(); lfo.start();
        return { stop: () => { try { src.stop(); lfo.stop(); } catch (e) { } }, gain: g };
    }
    const surf = (gain) => swell(gain, 700, 0.09, 420);
    const wind = (gain) => swell(gain, 900, 0.06, 620);

    // Scattered one-off events — a raindrop, a spark, a cricket. Scheduled with a
    // random gap so no pattern ever emerges.
    function scatter(make, minGap, maxGap) {
        let live = true, timer = null;
        const tick = () => {
            if (!live) return;
            try { make(); } catch (e) { }
            timer = setTimeout(tick, (minGap + Math.random() * (maxGap - minGap)) * 1000);
        };
        timer = setTimeout(tick, Math.random() * maxGap * 1000);
        return { stop: () => { live = false; clearTimeout(timer); } };
    }

    function ping(freq, gain, decay, type) {
        const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now());
        g.gain.linearRampToValueAtTime(gain, now() + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now() + decay);
        o.connect(g).connect(dest);
        o.start(); o.stop(now() + decay + 0.05);
    }

    const drip = (gain, gap) => scatter(() => {
        ping(700 + Math.random() * 900, gain * (0.5 + Math.random() * 0.5), 0.28);
    }, gap * 0.4, gap);

    const crackle = (gain) => scatter(() => {
        const src = ctx.createBufferSource();
        const len = Math.floor(ctx.sampleRate * 0.05);
        const b = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
        src.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass';
        f.frequency.value = 900 + Math.random() * 2200; f.Q.value = 1.4;
        const g = ctx.createGain(); g.gain.value = gain * (0.3 + Math.random());
        src.connect(f).connect(g).connect(dest); src.start();
    }, 0.12, 0.9);

    const crickets = (gain) => scatter(() => {
        const base = 3800 + Math.random() * 900;
        for (let k = 0; k < 3; k++) setTimeout(() => ping(base, gain * 0.5, 0.045, 'triangle'), k * 70);
    }, 0.7, 3.2);

    // A crowd is not voices, it is the shape of voices: brown noise pushed through a
    // wandering band-pass until it reads as a room full of people two doors away.
    function murmur(gain) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer('brown'); src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass';
        f.frequency.value = 480; f.Q.value = 1.1;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.23;
        const lg = ctx.createGain(); lg.gain.value = 190;
        lfo.connect(lg).connect(f.frequency);
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f).connect(g).connect(dest);
        src.start(); lfo.start();
        return { stop: () => { try { src.stop(); lfo.stop(); } catch (e) { } }, gain: g };
    }

    // A low swell that arrives and leaves — distant thunder, or something heavy
    // moving elsewhere in the building.
    const rumble = (gain, gap) => scatter(() => {
        const src = ctx.createBufferSource();
        const len = Math.floor(ctx.sampleRate * (1.4 + Math.random() * 2.2));
        const b = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = b.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
            d[i] = last * 3.5 * Math.sin(Math.PI * i / len);
        }
        src.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
        const g = ctx.createGain(); g.gain.value = gain * (0.5 + Math.random());
        src.connect(f).connect(g).connect(dest); src.start();
    }, gap * 0.5, gap);

    // A steady tone with a slow wobble: machinery, a generator, a ship's engine.
    function drone(gain, freq) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq * 4; f.Q.value = 3;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
        const lg = ctx.createGain(); lg.gain.value = freq * 0.03;
        lfo.connect(lg).connect(o.frequency);
        const g = ctx.createGain(); g.gain.value = gain;
        o.connect(f).connect(g).connect(dest);
        o.start(); lfo.start();
        return { stop: () => { try { o.stop(); lfo.stop(); } catch (e) { } }, gain: g };
    }

    // Regular, unlike everything else here: a clock is unsettling precisely because
    // it does not vary.
    function tick(gain, period) {
        let live = true, k = 0;
        const step = () => {
            if (!live) return;
            ping(1400 + (k % 2) * 260, gain, 0.035, 'square');
            k++;
            setTimeout(step, period * 1000);
        };
        setTimeout(step, 200);
        return { stop: () => { live = false; } };
    }

    const birds = (gain) => scatter(() => {
        const base = 2200 + Math.random() * 1600;
        const n = 2 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) setTimeout(() => ping(base * (1 + Math.random() * 0.25), gain, 0.09, 'sine'), k * 110);
    }, 1.6, 6.5);

    const bells = (gain) => scatter(() => {
        const f = 320 + Math.random() * 180;
        ping(f, gain, 2.4, 'sine');
        setTimeout(() => ping(f * 1.5, gain * 0.5, 1.9, 'sine'), 90);
    }, 14, 38);

    // Two beats close together, then a pause: a horse is not a metronome, and the
    // unevenness is what makes it read as an animal rather than a machine.
    const hooves = (gain) => scatter(() => {
        const n = 2 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) setTimeout(() => {
            const src = ctx.createBufferSource();
            const len = Math.floor(ctx.sampleRate * 0.06);
            const b = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = b.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
            src.buffer = b;
            const f = ctx.createBiquadFilter(); f.type = 'bandpass';
            f.frequency.value = 180 + Math.random() * 260; f.Q.value = 2.2;
            const g = ctx.createGain(); g.gain.value = gain * (0.6 + Math.random() * 0.5);
            src.connect(f).connect(g).connect(dest); src.start();
        }, k * (170 + Math.random() * 90));
    }, 1.1, 4.5);

    // Something drives past: a filter sweeping up and back down again.
    const passby = (gain) => scatter(() => {
        const src = ctx.createBufferSource();
        const dur = 1.6 + Math.random() * 1.4;
        const len = Math.floor(ctx.sampleRate * dur);
        const b = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = b.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
            d[i] = last * 3.5 * Math.sin(Math.PI * i / len);
        }
        src.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass';
        const now2 = ctx.currentTime;
        f.frequency.setValueAtTime(300, now2);
        f.frequency.linearRampToValueAtTime(1500, now2 + dur * 0.5);
        f.frequency.linearRampToValueAtTime(280, now2 + dur);
        const g = ctx.createGain(); g.gain.value = gain * (0.5 + Math.random() * 0.6);
        src.connect(f).connect(g).connect(dest); src.start();
    }, 2.5, 9);

    // Leaves: high noise that swells and settles, never steady.
    const leaves = (gain) => swell(gain, 2600, 0.11, 900);

    // A tree complaining somewhere behind you.
    const creak = (gain) => scatter(() => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        const w = ctx.currentTime, dur = 0.5 + Math.random() * 0.6;
        o.frequency.setValueAtTime(90 + Math.random() * 60, w);
        o.frequency.linearRampToValueAtTime(140 + Math.random() * 90, w + dur);
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 7;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, w);
        g.gain.linearRampToValueAtTime(gain, w + dur * 0.4);
        g.gain.linearRampToValueAtTime(0, w + dur);
        o.connect(f).connect(g).connect(dest);
        o.start(w); o.stop(w + dur + 0.05);
    }, 6, 20);

    return { noise, surf, wind, drip, crackle, crickets, murmur, ping, scatter, swell, rumble, drone, tick, birds, bells, hooves, passby, leaves, creak };
}

/* ---------- the pad ----------
   Three sine voices a fifth and an octave apart, fading in and out on their own
   clocks. Not a tune — a colour. Slow enough that you stop noticing it, which is
   the whole point of music under a scene. */
function ambStartPad(profile) {
    const ctx = AMB.ctx;
    const voice = (semi, when, dur) => {
        const f = profile.root * Math.pow(2, semi / 12);
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 1.005; // gentle beating
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, when);
        g.gain.linearRampToValueAtTime(0.09, when + dur * 0.4);
        g.gain.linearRampToValueAtTime(0, when + dur);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
        o.connect(g); o2.connect(g); g.connect(lp).connect(AMB.padGain);
        o.start(when); o2.start(when); o.stop(when + dur + 0.1); o2.stop(when + dur + 0.1);
    };
    const step = () => {
        const t = ctx.currentTime + 0.1;
        const s = profile.scale;
        voice(s[Math.floor(Math.random() * s.length)], t, 9 + Math.random() * 5);
        voice(s[Math.floor(Math.random() * s.length)] + 12, t + 2 + Math.random() * 3, 8 + Math.random() * 4);
        if (Math.random() < 0.5) voice(s[0] - 12, t, 12);
    };
    step();
    AMB.padTimer = setInterval(step, 11000);
}

/* ---------- control ---------- */
function ambStop() {
    AMB.nodes.forEach(n => { try { n && n.stop && n.stop(); } catch (e) { } });
    AMB.nodes = [];
    if (AMB.padTimer) { clearInterval(AMB.padTimer); AMB.padTimer = null; }
    // Voices already scheduled keep ringing on their own; drop the pad's gain so a
    // switched-off layer actually falls silent instead of finishing its last chord.
    if (AMB.padGain && AMB.ctx) {
        AMB.padGain.gain.cancelScheduledValues(AMB.ctx.currentTime);
        AMB.padGain.gain.setTargetAtTime(0.0001, AMB.ctx.currentTime, 0.2);
    }
    AMB.current = '';
}

function ambSetVolumes() {
    if (!AMB.ctx) return;
    const s = settings.ambience || {};
    const master = Math.max(0, Math.min(1, (s.volume ?? 40) / 100));
    AMB.master.gain.setTargetAtTime(master, AMB.ctx.currentTime, 0.4);
    AMB.roomGain.gain.setTargetAtTime(s.room === false ? 0 : 1, AMB.ctx.currentTime, 0.4);
    AMB.padGain.gain.setTargetAtTime((s.padAlt === true && s.music === false) ? 0.55 : 0, AMB.ctx.currentTime, 0.4);
}

// Browsers refuse to make a sound until the person has clicked something. The context
// is therefore created on the first real interaction, not at load.
function ambEnsureCtx() {
    if (AMB.ctx) { if (AMB.ctx.state === 'suspended') AMB.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    AMB.ctx = new AC();
    AMB.master = AMB.ctx.createGain();
    AMB.roomGain = AMB.ctx.createGain();
    AMB.padGain = AMB.ctx.createGain();
    AMB.roomGain.connect(AMB.master);
    AMB.padGain.connect(AMB.master);
    AMB.master.connect(AMB.ctx.destination);
    ambSetVolumes();
    return true;
}

function ambPlayFor(sub, locName, blockName) {
    const s = settings.ambience || {};
    if (!s.enabled) { ambStop(); return; }
    const profile = ambPickProfile(sub, locName, blockName);
    if (!profile) { ambStop(); return; }
    if (!ambEnsureCtx()) return;
    if (AMB.current === profile.id) return;      // already the right air; do not restart it

    ambStop();
    AMB.current = profile.id;
    const tools = ambTools(AMB.ctx, AMB.roomGain);
    AMB.nodes = profile.build(tools) || [];
    // The pad is a second harmonic layer, and the composer is the first. Two of them
    // in different keys is what made every new piece sound like the old one still
    // droning underneath. The pad is therefore a stand-in for when music is off.
    // Opt-in, and only as a STAND-IN for music. It used to be on by default and to
    // start the moment music was switched off, so turning music off appeared to leave
    // music playing — which is exactly what it sounded like.
    if (s.padAlt === true && s.music === false) ambStartPad(profile);
    AMB.started = true;
    ambUpdateBadge(profile);
    if (settings.debug) console.log('[RPG Map] ambience:', profile.id);
}

function ambCurrentProfileId() { return AMB.current; }
/* ============================================================
   MUSIC — written on the spot, not looped
   ------------------------------------------------------------
   The ambience above is texture: rain, fire, a crowd. This is the other thing —
   an actual piece, with chords underneath and a melody over them, in the manner
   of a visual novel: a celesta, a soft bass, a pad, nothing in a hurry.

   It is generated bar by bar, so it never reaches an end and never repeats a
   loop point. Twenty minutes or two hours, it simply keeps going, and the same
   room sounds a little different every evening.

   If a piece does not suit the scene, reroll it: the seed changes, and with it
   the progression, the melody's turns and the voicing. The choice is remembered
   on the room, so that café is always that café.
   ============================================================ */

const MUS = {
    ctx: null, out: null, gain: null,
    timer: null, live: false,
    mood: null, seed: 1, bar: 0, rng: null,
    prog: null, degree: 0, lastMel: 0
};

// A tiny deterministic generator, so one seed always gives the same piece back.
function musRng(seed) {
    // Mix the seed first and then discard a few rounds. Raw xorshift gives nearly the
    // same first value for neighbouring seeds, which is why twelve different rolls
    // came out in the same key: the very first number decided it, and it barely moved.
    let s = (seed >>> 0) || 1;
    s ^= s >>> 16; s = Math.imul(s, 2246822507) >>> 0;
    s ^= s >>> 13; s = Math.imul(s, 3266489909) >>> 0;
    s ^= s >>> 16; s = s || 1;
    for (let i = 0; i < 8; i++) { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; }
    return () => {
        s ^= s << 13; s >>>= 0;
        s ^= s >> 17;
        s ^= s << 5; s >>>= 0;
        return s / 4294967296;
    };
}

/* ---------- the moods ----------
   Chords are semitone offsets from the root plus the intervals stacked on top.
   Major sevenths and ninths read as warm and unhurried; minor sevenths and a
   flattened fifth read as a room where someone is lying to you. */
const CH = {
    maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], maj9: [0, 4, 7, 11, 14],
    min9: [0, 3, 7, 10, 14], dom7: [0, 4, 7, 10], dim: [0, 3, 6, 9],
    sus2: [0, 2, 7, 12], sus4: [0, 5, 7, 12], min6: [0, 3, 7, 9], maj: [0, 4, 7], min: [0, 3, 7],
    // for the three below: a major seventh over a minor triad is the sound of something
    // beautiful that is also wrong, and a bare fifth with an added ninth is emptiness
    minMaj7: [0, 3, 7, 11], maj7s11: [0, 4, 6, 11], add9: [0, 7, 14], quintal: [0, 7, 14, 21],
    halfdim: [0, 3, 6, 10], aug: [0, 4, 8], min11: [0, 3, 7, 10, 17],
    // horror: a bare tritone, a semitone cluster, and two minor triads a tritone apart.
    // None of these want to resolve anywhere; that is the entire point of them.
    tritone: [0, 6], cluster: [0, 1, 6], dread: [0, 3, 6, 7], far: [0, 6, 15, 18]
};

const MUS_MOODS = [
    {
        id: 'cafe', drums: 'walk', leadHold: true, timbre: 'wood', meter: '4', icon: '☕', root: 261.63, tempo: [64, 76],
        scale: [0, 2, 4, 5, 7, 9, 11],
        // ii–V–I with a wandering step: the sound of somewhere you are welcome to sit
        progs: [
            [[2, 'min7'], [7, 'dom7'], [0, 'maj9'], [9, 'min7']],
            [[0, 'maj9'], [9, 'min7'], [5, 'maj7'], [7, 'dom7']],
            [[5, 'maj7'], [0, 'maj9'], [2, 'min7'], [7, 'dom7']]
        ],
        melody: 0.75, arp: 0.9, bassOct: -2, bright: 2200
    },
    {
        id: 'noir', drums: 'soft', leadHold: true, timbre: 'felt', meter: '4', icon: '🕯️', root: 220.00, tempo: [50, 60], octave: 0,
        scale: [0, 2, 3, 5, 7, 8, 10],
        // minor, sparse, with a diminished chord that never quite resolves
        progs: [
            [[0, 'min9'], [8, 'maj7'], [5, 'min7'], [7, 'dom7']],
            [[0, 'min7'], [3, 'maj7'], [10, 'dom7'], [0, 'min7']],
            [[0, 'min7'], [11, 'dim'], [8, 'maj7'], [7, 'dom7']]
        ],
        melody: 0.45, arp: 0.5, bassOct: -2, bright: 1500
    },
    {
        id: 'tender', drums: 'none', leadHold: true, timbre: 'celesta', meter: '3', icon: '🌸', root: 293.66, tempo: [56, 66],
        scale: [0, 2, 4, 7, 9],
        progs: [
            [[0, 'maj7'], [7, 'sus2'], [9, 'min7'], [5, 'maj7']],
            [[5, 'maj7'], [7, 'maj'], [0, 'maj9'], [9, 'min7']]
        ],
        melody: 0.7, arp: 0.5, bassOct: -2, bright: 2600
    },
    {
        id: 'sad', drums: 'none', leadHold: true, timbre: 'felt', meter: '3', icon: '🌧️', root: 196.00, tempo: [46, 56],
        scale: [0, 2, 3, 5, 7, 8, 10],
        progs: [
            [[0, 'min7'], [5, 'min7'], [8, 'maj7'], [3, 'maj7']],
            [[0, 'min9'], [10, 'maj7'], [8, 'maj7'], [7, 'sus4']]
        ],
        melody: 0.55, arp: 0.6, bassOct: -2, bright: 1400
    },
    {
        id: 'tense', drums: 'drive', leadHold: false, timbre: 'wood', meter: '5', icon: '🗡️', root: 174.61, tempo: [92, 116], octave: 0,
        scale: [0, 1, 3, 5, 7, 8, 10],
        progs: [
            [[0, 'min'], [0, 'min'], [1, 'maj'], [0, 'min']],
            [[0, 'min7'], [6, 'dim'], [0, 'min7'], [7, 'dom7']]
        ],
        melody: 0.35, arp: 0.95, bassOct: -2, bright: 1800
    },
    {
        id: 'grand', drums: 'soft', leadHold: true, timbre: 'bell', meter: '4', icon: '🏛️', root: 261.63, tempo: [54, 64],
        scale: [0, 2, 4, 5, 7, 9, 11],
        progs: [
            [[0, 'maj'], [5, 'maj7'], [7, 'sus4'], [7, 'maj']],
            [[0, 'maj9'], [3, 'maj7'], [5, 'maj7'], [0, 'maj']]
        ],
        melody: 0.6, arp: 0.7, bassOct: -3, bright: 2400
    },
    {
        id: 'quest', drums: 'walk', leadHold: false, timbre: 'harp', meter: '4', icon: '🗺️',
        root: 196.00, tempo: [84, 98],
        scale: [0, 2, 4, 5, 7, 9, 11],
        // Plain major triads and a walking beat: the sound of a road you are glad to be on.
        progs: [
            [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']],
            [[0, 'maj'], [5, 'maj'], [7, 'dom7'], [0, 'maj']],
            [[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']]
        ],
        melody: 0.85, arp: 0.8, bassOct: -2, bright: 2900
    },
    {
        id: 'woodland', drums: 'soft', leadHold: true, timbre: 'celesta', meter: '6', icon: '🌲',
        root: 174.61, tempo: [62, 74],
        scale: [0, 2, 4, 7, 9],
        // Pentatonic and lilting — old, green, and in no hurry to explain itself.
        progs: [
            [[0, 'sus2'], [5, 'maj'], [7, 'sus4'], [2, 'min7']],
            [[0, 'add9'], [9, 'min7'], [5, 'maj7'], [0, 'sus2']]
        ],
        melody: 0.7, arp: 0.7, bassOct: -2, bright: 2500
    },
    {
        id: 'danger', drums: 'drive', leadHold: false, timbre: 'wood', meter: '5', icon: '⚠️',
        root: 110.00, tempo: [88, 108], octave: 0,
        scale: [0, 1, 3, 5, 6, 8, 10],
        // Phrygian with a flattened fifth, and chords that refuse to be major. Low, fast
        // and repetitive on purpose: this is the sound of being followed.
        progs: [
            [[0, 'min'], [1, 'maj'], [0, 'min'], [6, 'dim']],
            [[0, 'min7'], [0, 'min7'], [1, 'cluster'], [0, 'tritone']],
            [[0, 'min'], [6, 'tritone'], [1, 'maj'], [0, 'min']]
        ],
        melody: 0.25, arp: 0.6, bassOct: -1, bright: 900
    },
    {
        id: 'survival', drums: 'soft', leadHold: false, timbre: 'glass', meter: '5', icon: '☣️',
        root: 130.81, tempo: [56, 68], octave: 0,
        scale: [0, 1, 3, 6, 7, 10],
        // Not horror, which is empty — this one has a pulse, because something is still
        // moving and you have to keep moving too. A save room after a corridor.
        progs: [
            [[0, 'min11'], [6, 'halfdim'], [0, 'min7'], [1, 'maj7s11']],
            [[0, 'min7'], [8, 'maj7s11'], [6, 'dread'], [0, 'min11']]
        ],
        melody: 0.3, arp: 0.45, bassOct: -1, bright: 1300
    },
    {
        id: 'intimate', drums: 'none', leadHold: true, timbre: 'felt', meter: '4', icon: '🫧',
        root: 220.00, tempo: [42, 50],
        scale: [0, 2, 4, 7, 9],
        // Warm chords that never resolve, and a melody that is mostly silence: closeness
        // is quiet, and the space between phrases is the point. Softer than romance,
        // which still has something it wants to say.
        progs: [
            [[0, 'maj7'], [9, 'min9'], [5, 'maj7'], [7, 'sus4']],
            [[5, 'maj7'], [0, 'maj9'], [2, 'min7'], [0, 'maj7']],
            [[0, 'add9'], [7, 'sus2'], [9, 'min7'], [5, 'maj7s11']]
        ],
        melody: 0.35, arp: 0.28, bassOct: -2, bright: 1750
    },
    {
        id: 'romance', drums: 'none', leadHold: true, timbre: 'felt', meter: '3', icon: '💗', root: 233.08, tempo: [52, 62],
        scale: [0, 2, 4, 5, 7, 9, 11],
        // the long way round to the tonic: it keeps almost arriving and then not
        progs: [
            [[5, 'maj7'], [7, 'dom7'], [9, 'min7'], [4, 'min7']],
            [[0, 'maj9'], [4, 'min7'], [5, 'maj7'], [7, 'sus4']],
            [[9, 'min7'], [5, 'maj7'], [0, 'maj9'], [7, 'dom7']]
        ],
        melody: 0.8, arp: 0.45, bassOct: -2, bright: 2800
    },
    {
        id: 'space', drums: 'none', leadHold: true, timbre: 'glass', meter: '6', icon: '🌌', root: 130.81, tempo: [38, 46],
        scale: [0, 2, 5, 7, 9],
        // stacked fifths instead of thirds: no major, no minor, nothing to hold on to
        progs: [
            [[0, 'quintal'], [5, 'add9'], [10, 'quintal'], [3, 'add9']],
            [[0, 'add9'], [2, 'quintal'], [7, 'add9'], [0, 'quintal']]
        ],
        melody: 0.4, arp: 0.35, bassOct: -1, bright: 3200
    },
    {
        id: 'vampire', drums: 'waltz', leadHold: true, timbre: 'bell', meter: '3', icon: '🦇', root: 207.65, tempo: [44, 54], octave: 0,
        scale: [0, 1, 4, 5, 7, 8, 11],
        // harmonic minor with a raised seventh, and a minor chord carrying a major
        // seventh: courteous, old, and not quite alive
        progs: [
            [[0, 'minMaj7'], [8, 'maj7'], [7, 'dom7'], [0, 'min7']],
            [[0, 'minMaj7'], [3, 'aug'], [5, 'min7'], [7, 'dom7']],
            [[0, 'min11'], [11, 'halfdim'], [8, 'maj7s11'], [7, 'dom7']]
        ],
        melody: 0.5, arp: 0.6, bassOct: -2, bright: 1600
    },
    {
        id: 'horror', drums: 'none', leadHold: false, timbre: 'wood', meter: '5', icon: '🩸', root: 116.54, tempo: [30, 40], octave: 0,
        scale: [0, 1, 3, 6, 7, 8],
        // Almost no movement: the same dread returns, and the one step it takes is a
        // semitone, which is the smallest and least reassuring step there is.
        progs: [
            [[0, 'dread'], [0, 'dread'], [1, 'cluster'], [0, 'tritone']],
            [[0, 'tritone'], [6, 'far'], [0, 'dread'], [0, 'dread']],
            [[0, 'cluster'], [0, 'dread'], [11, 'tritone'], [0, 'dread']]
        ],
        // no melody at all, and the chord is struck rather than spread: horror is what
        // you hear in the gaps, so the gaps have to be longer than the notes
        melody: 0, arp: 0.18, bassOct: -1, bright: 700, horror: true
    },
    {
        id: 'curious', drums: 'walk', leadHold: false, timbre: 'wood', meter: '4', icon: '🔍', root: 246.94, tempo: [70, 84],
        scale: [0, 2, 3, 5, 7, 9, 10],
        progs: [
            [[0, 'min7'], [5, 'dom7'], [10, 'maj7'], [3, 'maj7']],
            [[0, 'min6'], [7, 'dom7'], [0, 'min7'], [5, 'min7']]
        ],
        melody: 0.65, arp: 0.8, bassOct: -2, bright: 2000
    }
];

/* Which mood a room gets when you have not chosen one. Same idea as the ambience:
   read the room's own words. Cats and cafés are warm; morgues are not. */
const MUS_HINTS = [
    // Romance goes first on purpose: two people on a balcony "under the stars" is not
    // a space scene, and the word alone would have stolen it. The specific beats the
    // atmospheric — everywhere in this list.
    // Action before scenery: a chase down an alley is a chase, and the word
    // "alley" alone was handing every fight to the noir pile.
    ['survival', ['quarantine', 'infected', 'outbreak', 'safe room', 'checkpoint', 'containment', 'facility', 'bunker',
        'карантин', 'заражён', 'заражен', 'вспышк', 'убежищ', 'бункер', 'объект', 'комплекс', 'изолят']],
    ['woodland', ['forest', 'wood', 'grove', 'thicket', 'glade', 'clearing', 'pine', 'elven',
        'лесн', 'в лесу', 'лес,', 'лес.', 'лес ', 'чащ', 'бор ', 'роща', 'полян', 'ельник', 'дубрав', 'эльф']],   // not bare 'лес': it lives inside 'лестница' and was stealing every staircase
    ['quest', ['road', 'trail', 'village', 'town square', 'inn yard', 'caravan', 'guild', 'harbour town', 'market',
        'дорог', 'тропа', 'деревн', 'посёлок', 'поселок', 'караван', 'гильди', 'ярмарк', 'торжищ', 'путь']],
    // Danger before tension: a cellar is a place, being hunted is what is happening,
    // and the place was winning every chase that took place in one.
    ['danger', ['danger', 'hunted', 'stalked', 'cornered', 'trap', 'alarm', 'they are coming', 'closing in',
        // stems, not whole words: "загнали" and "загнан" are the same event, and the
        // longer form was the only one this list knew
        'опасн', 'преслед', 'выслеж', 'загнал', 'загнан', 'ловушк', 'тревог', 'за тобой', 'за ней', 'за ним',
        'настиг', 'зажат', 'в угол', 'бежать', 'убега', 'спасай', 'нашли тебя', 'учуял']],
    ['tense', ['fight', 'chase', 'duel', 'ambush', 'battle', 'escape', 'pursuit', 'combat', 'raid',
        'dungeon', 'cellar', 'prison', 'lair',
        'драк', 'погон', 'схватк', 'дуэл', 'засад', 'сражен', 'побег', 'бой', 'бегств', 'облав',
        'подземел', 'подвал', 'тюрьм', 'темниц', 'логов']],
    ['intimate', ['intimacy', 'embrace', 'alone together', 'close together', 'breath', 'bedchamber', 'after the night',
        'близост', 'наедине', 'вдвоём', 'вдвоем', 'объят', 'дыхан', 'касан', 'опочивальн', 'после ночи']],
    ['romance', ['balcony', 'terrace', 'boudoir', 'candlelit', 'waltz', 'first kiss', 'confession',
        'балкон', 'террас', 'тераcс', 'беседк', 'свидан', 'при свеч', 'вальс', 'вдвоём', 'вдвоем', 'признан']],
    // Blood is not on this list: a crime scene has blood in it far more often than a
    // vampire does, and noir was losing every murder to the bats.
    ['horror', ['horror', 'zombie', 'infected', 'corpse', 'butcher', 'lab', 'quarantine', 'morgue',
        'abandoned', 'derelict', 'flesh', 'monster', 'creature', 'mansion', 'basement lab',
        'ужас', 'зомби', 'заражён', 'заражен', 'труп', 'бойн', 'карантин', 'морг', 'мертвец',
        'заброшен', 'плоть', 'монстр', 'тварь', 'лаборатор ужас', 'особняк', 'резидент']],
    ['vampire', ['vampire', 'coffin', 'fang', 'nosferatu', 'moonlit', 'undead', 'sire',
        'вампир', 'гроб', 'клык', 'упыр', 'полнолун', 'нежить', 'бессмертн']],
    // No bare "stars" and no bare "ship": one belongs to any night sky, the other to
    // the sea. Only what could not be anywhere else.
    ['space', ['spaceship', 'starship', 'space station', 'orbit', 'nebula', 'airlock', 'cockpit',
        'observator', 'zero gravity', 'the void',
        'космос', 'косми', 'орбит', 'туманност', 'шлюз', 'рубк', 'обсерватор', 'невесомост', 'звездолёт', 'звездолет']],
    ['noir', ['crime', 'murder', 'morgue', 'alley', 'interrogat', 'evidence', 'убийств', 'преступ', 'морг', 'переул', 'допрос', 'улик', 'притон']],
    ['curious', ['study', 'library', 'archive', 'laborator', 'office', 'workshop', 'кабинет', 'библиотек', 'архив', 'лаборатор', 'контор', 'мастерск']],
    // not bare 'cat' or 'tea': a cat-like movement is not a cat cafe, and a room is not
    // a tearoom because somebody moved like a cat in it
    ['cafe', ['cafe', 'café', 'coffee', 'teahouse', 'tearoom', 'bakery', 'parlour', 'parlor', 'cat cafe', 'kitten',
        'кафе', 'кофей', 'чайн', 'пекарн', 'кондитер', 'лавк', 'кошач', 'кот']],
    ['tender', ['bedroom', 'garden', 'bath', 'nursery', 'boudoir', 'спальн', 'сад', 'ванн', 'детск', 'будуар', 'оранжере']],
    ['grand', ['hall', 'ballroom', 'cathedral', 'throne', 'manor', 'palace', 'зал', 'бальн', 'собор', 'трон', 'помест', 'дворец', 'усадьб']],
    ['sad', ['grave', 'ruin', 'hospital', 'rain', 'могил', 'руин', 'больниц', 'кладбищ', 'дожд']]
];

function musPickMood(sub, locName, blockName) {
    // A piece pinned from the library wins over everything; then one the model wrote
    // for this room; then a mood chosen by hand; then the words.
    if (sub && sub.music) {
        if (sub.music.mood === 'pin' && sub.music.pin) {
            const e = musPinned(sub.music.pin);
            if (e && e.piece) return e.piece;
        }
        if (sub.music.rolled) return sub.music.rolled;
        if (sub.music.mood === 'ai' && sub.music.ai) return sub.music.ai;
        if (sub.music.mood && sub.music.mood !== 'auto') {
            const m = MUS_MOODS.find(x => x.id === sub.music.mood);
            if (m) return m;
        }
    }
    const hay = [sub && sub.name, sub && sub.desc, locName, blockName].filter(Boolean).join(' ').toLowerCase();
    for (const [id, words] of MUS_HINTS) {
        if (words.some(w => wordHit(hay, w))) return MUS_MOODS.find(m => m.id === id);
    }
    return MUS_MOODS.find(m => m.id === 'tender');
}

/* ---------- the instrument ----------
   A struck tone: two sine partials and a fifth, all decaying fast. Closer to a
   celesta or music box than a piano, which is exactly the register these scenes
   live in — and it stays out of the way of the room noise underneath. */
/* Every piece used one instrument — the same four partials, the same fast decay —
   so a waltz in a cellar and a lullaby in a nursery came out sounding like siblings.
   Five voices now, differing in what harmonics they carry, how hard they start and
   how long they hold. Each mood has its own, and the model may ask for another. */
const TIMBRES = {
    celesta: { parts: [[1, 1], [2, 0.28], [3, 0.1], [4.2, 0.05]], attack: 0.012, decayMul: 1.0 },
    felt: { parts: [[1, 1], [2, 0.12], [2.99, 0.04]], attack: 0.03, decayMul: 1.35 },   // muffled upright
    harp: { parts: [[1, 1], [2, 0.45], [3, 0.22], [5, 0.08]], attack: 0.004, decayMul: 0.7 },
    bell: { parts: [[1, 1], [2.76, 0.35], [5.4, 0.15], [8.1, 0.06]], attack: 0.006, decayMul: 1.8 },
    glass: { parts: [[1, 1], [3, 0.3], [6, 0.12], [9, 0.05]], attack: 0.02, decayMul: 1.5 },
    wood: { parts: [[1, 1], [1.5, 0.2], [2, 0.1]], attack: 0.002, decayMul: 0.45 }        // dry, short
};

function musVoice(freq, when, dur, level, bright, timbre) {
    const ctx = MUS.ctx;
    const T = TIMBRES[timbre] || TIMBRES.celesta;
    const d = dur * T.decayMul;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + T.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + d);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(bright, when);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, bright * 0.35), when + d);

    // A bell carries partials at 2.76x, 5.4x and 8.1x the note. On a dark setting those
    // land far above the filter and come through as a thin beep with a hum under it —
    // which is exactly what a low, threatening piece must not sound like. Anything that
    // would sit above the tone's own colour is simply not played.
    T.parts.filter(([mult]) => freq * mult <= bright * 1.4).forEach(([mult, amp]) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq * mult;
        const og = ctx.createGain(); og.gain.value = amp;
        o.connect(og).connect(g);
        o.start(when); o.stop(when + d + 0.05);
    });
    g.connect(lp).connect(MUS.gain);
}

function musPad(freqs, when, dur, level) {
    const ctx = MUS.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + dur * 0.35);
    g.gain.linearRampToValueAtTime(0, when + dur);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    freqs.forEach(f => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 1.004;
        o.connect(g); o2.connect(g);
        o.start(when); o2.start(when);
        o.stop(when + dur + 0.1); o2.stop(when + dur + 0.1);
    });
    g.connect(lp).connect(MUS.gain);
}

/* ---------- one bar at a time ---------- */
/* ============================================================
   THE MUSIC ENGINE, SECOND ATTEMPT
   ------------------------------------------------------------
   The first one produced ambient wash, and the reason was structural, not a matter
   of presets. Five things were missing, and all five are here now:

     · a MOTIF — a short phrase that comes back. Music is memorable because it
       repeats itself; a fresh random walk every bar is what "aimless" sounds like.
     · a PULSE — drums. Not decoration: without a beat there is nothing to feel.
     · a LEAD that holds. Every note used to be struck and left to decay, so the
       melody read as someone poking keys. A sustained voice sings instead.
     · a BASS that moves — root, fifth, passing notes, not one note per bar.
     · FORM — an A section and a B section that answer each other, and come back.

   Everything is still synthesised: no files, no downloads, no licences.
   ============================================================ */

const MUS2 = {
    motif: null,        // the phrase, as scale degrees with lengths
    section: 'A',
    barInSec: 0,
    secLen: 4,
    density: 1,         // rises through a section and drops at its start
    lastLead: null
};

/* ---------- a phrase worth repeating ----------
   Short, mostly stepwise, with one leap and one held note. Built once per piece and
   then varied, which is the difference between a tune and a noodle. */
function musMakeMotif(rng, scaleLen, energetic) {
    const n = energetic ? (4 + Math.floor(rng() * 3)) : (3 + Math.floor(rng() * 3));
    const out = [];
    let deg = 2 + Math.floor(rng() * 3);
    const lens = energetic ? [0.5, 0.5, 0.5, 1, 0.25] : [1, 1, 0.5, 1.5, 2];
    for (let i = 0; i < n; i++) {
        const leap = rng() < 0.22;
        deg += leap ? (rng() < 0.5 ? 3 : -3) : (rng() < 0.55 ? 1 : -1);
        deg = Math.max(0, Math.min(scaleLen * 2 - 1, deg));
        out.push({ deg, len: lens[Math.floor(rng() * lens.length)] });
    }
    out[out.length - 1].len = energetic ? 1 : 2;     // phrases end on something longer
    return out;
}

// The same phrase, moved and bent. Repetition alone is dull; repetition with a small
// change is what a listener recognises AND stays interested in.
function musVaryMotif(motif, rng, shift, mode) {
    return motif.map((n, i) => {
        let deg = n.deg + shift;
        if (mode === 'invert') deg = motif[0].deg + shift - (n.deg - motif[0].deg);
        if (mode === 'tail' && i === motif.length - 1) deg += (rng() < 0.5 ? 1 : -1);
        return { deg, len: n.len * (mode === 'stretch' ? 1.5 : 1) };
    });
}

/* ---------- a voice that holds ----------
   Two detuned saws through a low-pass with a real attack and release, plus a slow
   vibrato once the note has settled. This is the singing line; the struck celesta
   stays for arpeggios and accompaniment. */
// The lead ignored the timbre entirely — every piece sang with the same pair of saws,
// which is why they all sounded like siblings no matter what the model chose. Now the
// voice IS the timbre, and three of them do not sustain at all: a harp, a bell and a
// wood block are struck, and pretending otherwise made everything drone.
const LEAD = {
    celesta: { waves: ['triangle', 'sine'], vib: 0.004, cut: 1.5, sustain: true },
    felt: { waves: ['sine', 'triangle'], vib: 0.003, cut: 0.9, sustain: true },
    glass: { waves: ['sine', 'sine'], vib: 0.007, cut: 1.8, sustain: true },
    harp: { sustain: false },
    bell: { sustain: false },
    wood: { sustain: false }
};
function musLeadHolds(timbre) { return (LEAD[timbre] || LEAD.celesta).sustain !== false; }

function musLead(freq, when, dur, level, bright, timbre) {
    const L = LEAD[timbre] || LEAD.celesta;
    const ctx = MUS.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + 0.05);
    g.gain.setValueAtTime(level, when + Math.max(0.08, dur - 0.12));
    g.gain.linearRampToValueAtTime(0.0001, when + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(4000, bright * L.cut), when);
    lp.Q.value = 1.2;

    const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
    const vibG = ctx.createGain(); vibG.gain.value = 0;
    vibG.gain.setValueAtTime(0, when);
    vibG.gain.linearRampToValueAtTime(freq * L.vib, when + Math.min(0.35, dur * 0.5));
    vib.connect(vibG);

    [1, 1.006].forEach((det, i) => {
        const o = ctx.createOscillator();
        o.type = L.waves[i];
        o.frequency.value = freq * det;
        vibG.connect(o.frequency);
        const og = ctx.createGain(); og.gain.value = i ? 0.45 : 0.55;
        o.connect(og).connect(g);
        o.start(when); o.stop(when + dur + 0.08);
    });
    vib.start(when); vib.stop(when + dur + 0.08);
    g.connect(lp).connect(MUS.gain);
}

/* ---------- percussion ----------
   A kick is a pitch falling fast; a hat is filtered noise cut short; a snare is both.
   Cheap to make and the single biggest difference between "ambient" and "a piece". */
function musKick(when, level) {
    const ctx = MUS.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, when);
    o.frequency.exponentialRampToValueAtTime(42, when + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
    o.connect(g).connect(MUS.gain);
    o.start(when); o.stop(when + 0.2);
}
function musHat(when, level, open) {
    const ctx = MUS.ctx;
    const len = Math.floor(ctx.sampleRate * (open ? 0.16 : 0.045));
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, open ? 2 : 4);
    const src = ctx.createBufferSource(); src.buffer = b;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.value = level;
    src.connect(hp).connect(g).connect(MUS.gain);
    src.start(when);
}
function musSnare(when, level) {
    const ctx = MUS.ctx;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource(); src.buffer = b;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = level;
    src.connect(bp).connect(g).connect(MUS.gain);
    src.start(when);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 185;
    const og = ctx.createGain();
    og.gain.setValueAtTime(level * 0.5, when);
    og.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    o.connect(og).connect(MUS.gain);
    o.start(when); o.stop(when + 0.1);
}

// Which pattern a piece uses. Slow, heavy moods get almost nothing; a town or a
// comedy gets a proper backbeat.
const DRUMS = {
    none: null,
    soft: { kick: [0], hat: [0.5, 1.5, 2.5, 3.5], snare: [], lvl: 0.10 },
    walk: { kick: [0, 2], hat: [0.5, 1, 1.5, 2.5, 3, 3.5], snare: [2], lvl: 0.13 },
    drive: { kick: [0, 1.5, 2.5], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], snare: [1, 3], lvl: 0.16 },
    waltz: { kick: [0], hat: [1, 2], snare: [], lvl: 0.10 }
};

function musDrumBar(m, t0, beat, beats) {
    const kit = DRUMS[m.drums || 'none'];
    if (!kit) return;
    const lvl = kit.lvl * (MUS2.density || 1);
    kit.kick.forEach(b => { if (b < beats) musKick(t0 + b * beat, lvl); });
    kit.snare.forEach(b => { if (b < beats) musSnare(t0 + b * beat, lvl * 0.75); });
    kit.hat.forEach(b => { if (b < beats) musHat(t0 + b * beat, lvl * 0.32, false); });
}

// Rhythm was the other half of the sameness: every bar was four beats with the bass
// on one and the chord spread evenly across it. A waltz, a limping six-eight and a
// bar of almost nothing make two pieces in the same key sound unrelated.
const METERS = { '4': 4, '3': 3, '6': 3, '5': 5 };
const FIGURES = [
    [0, 0.5, 1, 1.5],          // even
    [0, 0.75, 1.5, 2.25],      // lilting
    [0, 0.25, 1, 2],           // front-loaded
    [0, 1, 1.5, 3],            // sparse and late
    [0, 0.5, 0.75, 2, 2.5]     // a small run
];

function musBar() {
    if (!MUS.live) return;
    const m = MUS.mood, r = MUS.rng, ctx = MUS.ctx;
    if (!MUS.bpm) MUS.bpm = m.tempo[0] + r() * (m.tempo[1] - m.tempo[0]);
    const beat = 60 / MUS.bpm;
    const beats = METERS[String(m.meter || '4')] || 4;
    const barLen = beat * beats;
    const t0 = ctx.currentTime + 0.08;

    /* ---- form: A A B A, and the density lifts across each section ---- */
    if (MUS2.barInSec >= MUS2.secLen) {
        MUS2.barInSec = 0;
        MUS2.section = MUS2.section === 'A' ? (r() < 0.6 ? 'A2' : 'B') : 'A';
    }
    const sec = MUS2.section;
    MUS2.density = 0.75 + (MUS2.barInSec / Math.max(1, MUS2.secLen)) * 0.45;

    const [deg, kind] = MUS.prog[MUS.degree % MUS.prog.length];
    const chord = CH[kind] || CH.maj7;
    const rootHz = m.root * Math.pow(2, deg / 12);
    const notes = chord.map(iv => rootHz * Math.pow(2, iv / 12));

    /* ---- horror keeps its own empty bar ---- */
    if (m.horror) {
        if (r() < 0.55) musVoice(notes[Math.floor(r() * notes.length)] * (r() < 0.5 ? 1 : 0.5),
            t0 + beat * (r() * 2), barLen * (1.2 + r()), 0.10, 620, m.timbre);
        if (r() < 0.2) {
            const src = ctx.createBufferSource();
            const len = Math.floor(ctx.sampleRate * (0.5 + r() * 0.7));
            const b = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = b.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
            src.buffer = b;
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
            bp.frequency.value = 300 + r() * 1500; bp.Q.value = 9;
            const g = ctx.createGain(); g.gain.value = 0.05 + r() * 0.05;
            src.connect(bp).connect(g).connect(MUS.gain);
            src.start(t0 + r() * beat * 2);
        }
        MUS.degree++; MUS.bar++; MUS2.barInSec++;
        MUS.timer = setTimeout(musBar, barLen * 1000);
        return;
    }

    // Calm is decided before anything is played: no beat driving it, and slow.
    const calm = (m.drums === 'none' || m.drums === 'soft') && MUS.bpm < 76;

    /* ---- drums ---- */
    musDrumBar(m, t0, beat, beats);

    /* ---- bass that moves ----
       Root, then the fifth or a passing tone. One note per bar was half the reason
       nothing ever felt like it was going anywhere. */
    const bassF = rootHz * Math.pow(2, m.bassOct);
    if (calm) {
        musLead(bassF, t0, barLen * 0.95, 0.10, 560);
    } else {
    musVoice(bassF, t0, beat * 0.9, 0.20, 620, 'felt');
    if (beats >= 4) {
        musVoice(bassF, t0 + beat * 2, beat * 0.8, 0.15, 620, 'felt');
        if (r() < 0.5) musVoice(notes[2] * Math.pow(2, m.bassOct), t0 + beat * 3, beat * 0.7, 0.12, 620, 'felt');
    } else if (r() < 0.7) {
        musVoice(notes[2] * Math.pow(2, m.bassOct), t0 + beat * (beats - 1), beat * 0.7, 0.12, 620, 'felt');
    }
    }

    /* ---- accompaniment ----
       A calm piece is one with no beat driving it, and there the plucked scatter is
       exactly what made romance sound mechanical: a chord chopped into equal pieces,
       bar after bar. Those pieces hold the chord instead, softly, and let it breathe. */
    if (calm) {
        notes.slice(0, 3).forEach((f, i) => {
            musLead(f, t0 + i * beat * 0.18 + r() * 0.04, barLen * (0.9 + r() * 0.25),
                0.055 * MUS2.density, Math.min(2200, m.bright));
        });
        if (r() < 0.5) musVoice(notes[notes.length - 1] * 2, t0 + beat * (1 + r()), beat * 2, 0.05, m.bright, m.timbre);
    } else if (r() < m.arp) {
        const order = sec === 'B' ? notes.slice().reverse() : notes;
        const step = beats >= 4 ? 0.5 : 1;
        order.forEach((f, i) => {
            const at = (i * step + (sec === 'A2' ? 0.5 : 0)) * beat;
            if (at >= barLen - beat * 0.1) return;
            musVoice(f, t0 + at, beat * 1.1, 0.085 * MUS2.density, m.bright, m.timbre);
        });
    }

    /* ---- the tune ----
       The motif, moved to sit on the current chord, and varied a little each time it
       comes back. The B section answers with the same shape inverted. */
    if (m.melody > 0.05 && MUS2.motif) {
        // Literal repetition every bar is what turns a motif into a beep. The phrase
        // still returns, but each return is displaced, stretched or has its tail bent.
        const shift = sec === 'B' ? 2 : (sec === 'A2' ? 1 : 0);
        const modes = [null, 'tail', 'stretch', 'tail'];
        const mode = sec === 'B' ? 'invert' : modes[MUS.degree % modes.length];
        const phrase = musVaryMotif(MUS2.motif, r, shift, mode);
        const sc = m.scale;
        let at = (MUS.degree % 3 === 1) ? 0.5 : 0;      // the phrase does not always start on one
        for (const n of phrase) {
            if (at >= beats) break;
            // Octave placement is part of the mood: a threat sings in the register it
            // threatens from. Bright moods sit an octave up, dark ones stay down.
            const oct = (typeof m.octave === 'number') ? m.octave : 1;
            const semi = sc[((n.deg % sc.length) + sc.length) % sc.length] + 12 * (oct + Math.floor(n.deg / sc.length));
            const f = m.root * Math.pow(2, semi / 12);
            // Rubato, gently: a played phrase never lands exactly on the grid, and
            // that tiny drift is most of what separates "performed" from "sequenced".
            const dur = n.len * beat * (calm ? 1.25 : 0.95);
            const drift = calm ? (r() - 0.5) * 0.09 : 0;
            if (r() < m.melody + 0.25) {
                const when = t0 + at * beat + drift;
                if (m.leadHold !== false && musLeadHolds(m.timbre) && (n.len >= 1 || calm))
                    musLead(f, when, dur, calm ? 0.12 : 0.13, m.bright, m.timbre);
                else musVoice(f, when, dur, 0.15, m.bright, m.timbre);
            }
            at += n.len;
        }
    }

    MUS.degree++; MUS.bar++; MUS2.barInSec++;
    if (MUS.degree % (MUS.prog.length * 2) === 0 && r() < 0.35) {
        MUS.prog = m.progs[Math.floor(r() * m.progs.length)];
    }
    MUS.timer = setTimeout(musBar, barLen * 1000);
}

function musStop(fade) {
    MUS.live = false;
    if (MUS.timer) { clearTimeout(MUS.timer); MUS.timer = null; }
    if (fade && MUS.gain && MUS.ctx) MUS.gain.gain.setTargetAtTime(0.0001, MUS.ctx.currentTime, 0.35);
}

function musStart(sub, locName, blockName) {
    const s = settings.ambience || {};
    // The controls have to be refreshed on every path through here, including the two
    // early exits below. They were only refreshed from the reroll and mood handlers,
    // so walking into a room left them invisible — and there is no way to reach the
    // reroll button when the reroll button is what is hidden.
    if (!s.enabled || s.music === false) { musStop(); musUpdateBadge(); return; }
    if (!ambEnsureCtx()) { musUpdateBadge(); return; }
    MUS.ctx = AMB.ctx;
    if (!MUS.gain) {
        MUS.gain = MUS.ctx.createGain();
        MUS.gain.connect(AMB.master);
    }
    MUS.gain.gain.setTargetAtTime((s.musicVol ?? 55) / 100, MUS.ctx.currentTime, 0.5);

    const mood = musPickMood(sub, locName, blockName);
    const seed = (sub && sub.music && sub.music.seed) || musSeedFrom(sub);
    // Identity is id + stamp + seed. Comparing the id alone meant every composed piece
    // was "ai" and every pinned one "saved", so a new one was mistaken for the one
    // already playing and never started.
    if (MUS.live && MUS.mood && MUS.mood.id === mood.id
        && (MUS.mood.stamp || 0) === (mood.stamp || 0) && MUS.seed === seed) { musUpdateBadge(); return; }

    musStop();
    MUS.mood = mood; MUS.seed = seed;
    MUS.rng = musRng(seed);
    MUS.bpm = 0;
    MUS2.section = 'A'; MUS2.barInSec = 0; MUS2.secLen = 4;
    MUS2.motif = musMakeMotif(MUS.rng, (mood.scale || [0, 2, 4, 7, 9]).length,
        (mood.tempo && mood.tempo[0] >= 72) || (mood.drums === 'drive'));
    MUS.prog = mood.progs[Math.floor(MUS.rng() * mood.progs.length)];
    MUS.degree = 0; MUS.lastMel = 3; MUS.bar = 0;
    MUS.live = true;
    if (MUS.gain) {
        MUS.gain.gain.cancelScheduledValues(MUS.ctx.currentTime);
        MUS.gain.gain.setValueAtTime(0.0001, MUS.ctx.currentTime);
        MUS.gain.gain.setTargetAtTime((s.musicVol ?? 55) / 100, MUS.ctx.currentTime + 0.15, 0.6);
    }
    musBar();
    musUpdateBadge();
    if (settings.debug) console.log('[RPG Map] music:', mood.id, 'seed', seed);
}

function musSeedFrom(sub) {
    const str = (sub && sub.name) || 'room';
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) || 1;
}

// "Not this one" — a new seed on the same room, remembered so it stays changed.
/* The dice used to change only the seed, which re-rolled the melody's wandering and
   nothing else — same chords, same key, same tempo, same drums. That is why it read
   as "the same piece starting again". It now rebuilds the piece itself: a new key, a
   reordered progression, a different tempo, and often another instrument and beat.
   No request is made — this is all local arithmetic on what is already playing. */
function musMutate(base, rng) {
    const p = JSON.parse(JSON.stringify({
        id: base.id, root: base.root, tempo: base.tempo, scale: base.scale, progs: base.progs,
        melody: base.melody, arp: base.arp, bassOct: base.bassOct, bright: base.bright,
        horror: !!base.horror, timbre: base.timbre, meter: base.meter, drums: base.drums,
        leadHold: base.leadHold, name: base.name
    }));
    p.id = 'rolled'; p.icon = '🎲'; p.stamp = Date.now();

    // a different key — a fourth, a fifth, a third away, never the same one
    const steps = [2, 3, 4, 5, 7, 8, 9];
    p.root = base.root * Math.pow(2, steps[Math.floor(rng() * steps.length)] / 12);
    if (p.root > 400) p.root /= 2;
    if (p.root < 100) p.root *= 2;

    // the same chords, entered from somewhere else, sometimes shortened
    const prog = (base.progs && base.progs[0]) ? base.progs[0].slice() : [[0, 'min7'], [7, 'dom7']];
    const cut = Math.floor(rng() * prog.length);
    let rolled = prog.slice(cut).concat(prog.slice(0, cut));
    if (rolled.length > 3 && rng() < 0.4) rolled = rolled.slice(0, rolled.length - 1);
    p.progs = [rolled];

    const mid = (base.tempo[0] + base.tempo[1]) / 2;
    const t = Math.max(30, Math.min(120, mid * (0.82 + rng() * 0.4)));
    p.tempo = [Math.round(t * 0.97), Math.round(t * 1.03)];

    // stay inside the family: a struck instrument stays struck, a singing one sings
    const struck = ['wood', 'harp', 'bell'], sung = ['celesta', 'felt', 'glass'];
    const fam = struck.includes(base.timbre) ? struck : sung;
    if (rng() < 0.7) p.timbre = fam[Math.floor(rng() * fam.length)];

    if (!base.horror && rng() < 0.6) {
        const kits = base.drums === 'none' ? ['none', 'soft'] : ['soft', 'walk', 'drive', 'waltz'];
        p.drums = kits[Math.floor(rng() * kits.length)];
        if (p.drums === 'waltz') p.meter = '3';
        else if (p.meter === '3' && rng() < 0.5) p.meter = '4';
    }
    p.bright = Math.max(400, Math.min(4000, base.bright * (0.8 + rng() * 0.5)));
    p.arp = Math.max(0, Math.min(1, base.arp + (rng() - 0.5) * 0.35));
    return p;
}

function musReroll() {
    const sub = mapState.activeSubloc;
    if (!sub) return;
    if (!sub.music) sub.music = { mood: 'auto', seed: 0 };
    sub.music.seed = (Math.random() * 4294967295) >>> 0;
    const base = musPickMood(sub);
    if (base) sub.music.rolled = musMutate(base, musRng(sub.music.seed));
    saveMapState();
    musStop(true);
    musStart(sub);
    musUpdateBadge();
}

function musSetMood(id) {
    const sub = mapState.activeSubloc;
    if (!sub) return;
    if (!sub.music) sub.music = { mood: 'auto', seed: 0 };
    delete sub.music.rolled;   // a deliberate choice clears the dice
    sub.music.mood = id;
    saveMapState();
    musStop(true);
    musStart(sub);
    musUpdateBadge();
}

// The room's own sound, chosen by hand. Auto reads the description; anything else
// simply plays, because sometimes you want rain indoors.
function ambRefreshPicker() {
    const sel = document.getElementById('rpg-amb-pick');
    if (!sel) return;
    const s = settings.ambience || {};
    if (!s.enabled) { sel.style.display = 'none'; return; }
    sel.style.display = '';
    const sub = mapState.activeSubloc || null;
    if (!sub) {
        if (sel.dataset.sig !== 'noroom') {
            sel.innerHTML = `<option value="auto">${t('mus_noroom')}</option>`;
            sel.dataset.sig = 'noroom';
        }
        sel.disabled = true;
        return;
    }
    sel.disabled = false;
    if (document.activeElement === sel) return;
    const cur = sub.ambience || 'auto';
    const aiPick = sub.ambienceAI;
    const aiLabel = aiPick && aiPick !== 'off'
        ? (AMB_PROFILES.find(p => p.id === aiPick) || {}).icon + ' ' + t(aiPick === 'room' ? 'amb_room_p' : 'amb_' + aiPick)
        : (aiPick === 'off' ? t('amb_none') : '');
    const html = `<option value="auto">${t('amb_auto')}${aiLabel ? ' — ' + escapeHtml(aiLabel) : ''}</option>`
        + `<option value="off">➖ ${t('amb_none')}</option>`
        + AMB_PROFILES.map(p => `<option value="${p.id}">${p.icon} ${t(p.id === 'room' ? 'amb_room_p' : 'amb_' + p.id)}</option>`).join('');
    const sig = html + '|' + cur;
    if (sel.dataset.sig !== sig) { sel.innerHTML = html; sel.dataset.sig = sig; }
    sel.value = cur;
}

// Words instead of a list. The engine has fifteen palettes; saying "a clock, rain
// outside" is faster than finding them, and it is the same brief the composer reads.
async function ambAskBrief() {
    const sub = mapState.activeSubloc;
    if (!sub) { toastr.info(t('mus_noroom')); return; }
    const myChat = getContext().chatId;
    const val = prompt(t('amb_brief_ask'), sub.ambienceBrief || '');
    if (val === null) return;
    sub.ambienceBrief = String(val).trim().slice(0, 200);
    // Match the words against every palette's own keywords, then against its name.
    if (!sub.ambienceBrief) {
        sub.ambience = 'auto';
    } else {
        const hay = sub.ambienceBrief.toLowerCase();
        let hit = AMB_PROFILES.find(p => p.words.some(w => wordHit(hay, w)));
        if (!hit) hit = AMB_PROFILES.find(p => hay.includes(String(t(p.id === 'room' ? 'amb_room_p' : 'amb_' + p.id)).toLowerCase()));
        // No word matched — that used to mean the pencil silently did nothing. Ask the
        // model; it only has to pick one name from a list, so it is a tiny call.
        if (!hit && apiKey()) {
            try {
                const ids = AMB_PROFILES.map(p => p.id).concat('off');
                const out = await callAI(
                    'You choose the background sound of a room. Reply with ONE word from this list and nothing else:\n'
                    + ids.join(', ') + '\n"off" means silence.',
                    'The author wants: ' + sub.ambienceBrief + '\nThe room: ' + [sub.name, sub.desc].filter(Boolean).join(' — '));
                const pickId = String((out && (out.ambience || out.sound || out.answer || out.id)) || '').trim().toLowerCase();
                if (pickId === 'off') { sub.ambience = 'off'; hit = true; }
                else { const mm = AMB_PROFILES.find(pp => pp.id === pickId); if (mm) hit = mm; }
            } catch (e) { console.warn('[RPG Map] ambience pick failed', e); }
        }
        if (hit && hit !== true) sub.ambience = hit.id;
        else if (!hit) toastr.info(t('amb_nomatch'));
    }
    if (!ownsChat(myChat)) return;   // the pick belongs to the chat that asked for it
    saveMapState();
    AMB.current = '';
    ambPlayFor(sub);
    ambRefreshPicker();
}

function ambSetProfile(id) {
    const sub = mapState.activeSubloc;
    if (!sub) return;
    sub.ambience = id;
    saveMapState();
    if (id === 'off') { ambStop(); ambUpdateBadge(null); }
    else { AMB.current = ''; ambPlayFor(sub); }
    ambRefreshPicker();
}

function musRefreshControls() {
    const s = settings.ambience || {};
    // Two rules learned the hard way:
    //  · never hide a control that is the only way to bring the others back;
    //  · never assume there is an active room. In a chat where nothing has been
    //    entered yet there is none, and reading .music off it threw, which killed
    //    the whole redraw and took the strip with it.
    const on = !!s.enabled;
    const sub = mapState.activeSubloc || null;
    const music = (sub && sub.music) || {};
    const show = (id, visible) => {
        const el = document.getElementById(id);
        if (el) el.style.display = visible ? '' : 'none';
        return el;
    };

    ambRefreshPicker();
    show('rpg-amb-brief', on && !!sub);
    show('rpg-mus-reroll', on && !!sub);
    show('rpg-mus-compose', on && !!sub);
    show('rpg-mus-save', on && !!sub);
    show('rpg-mus-del', on && !!sub && music.mood === 'pin');

    const brf = show('rpg-mus-brief', on && !!sub);
    if (brf && sub) {
        brf.style.opacity = music.brief ? '1' : '0.55';
        brf.title = music.brief ? t('mus_brief_now', { text: music.brief }) : t('mus_brief');
    }

    const sel = document.getElementById('rpg-mus-mood');
    if (!sel) return;
    sel.style.display = on ? '' : 'none';
    if (!on) return;
    if (!sub) {
        // The list stays on screen so the strip does not collapse, but it has nothing
        // to act on until you step into a room.
        const html = `<option value="auto">${t('mus_noroom')}</option>`;
        if (sel.dataset.sig !== 'noroom') { sel.innerHTML = html; sel.dataset.sig = 'noroom'; }
        sel.disabled = true;
        return;
    }
    sel.disabled = false;
    if (document.activeElement === sel) return;

    const cur = music.mood || 'auto';
    const lib = musLibrary();
    const html = `<option value="auto">${t('mus_auto')}</option>`
        + (music.ai ? `<option value="ai">🎼 ${escapeHtml(music.ai.name || t('mus_ai'))}</option>` : '')
        + MUS_MOODS.map(m => `<option value="${m.id}">${m.icon} ${t('mus_' + m.id)}</option>`).join('')
        + (lib.length ? `<optgroup label="${t('mus_lib')}">` + lib.map(p => `<option value="pin:${p.id}">⭐ ${escapeHtml(p.name)}</option>`).join('') + '</optgroup>' : '');
    const want = (cur === 'pin' && music.pin) ? ('pin:' + music.pin) : cur;
    const sig = html + '|' + want;
    if (sel.dataset.sig !== sig) { sel.innerHTML = html; sel.dataset.sig = sig; }
    sel.value = want;
}

const MUS_DEFAULT_PROMPT = `You are a game soundtrack composer. Undertale, Stardew Valley, Zelda, Ace Attorney, anime visual novels — pieces with a tune you can hum, not ambient wallpaper.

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

const NOTE_HZ = { c: 261.63, 'c#': 277.18, db: 277.18, d: 293.66, 'd#': 311.13, eb: 311.13, e: 329.63, f: 349.23, 'f#': 369.99, gb: 369.99, g: 392.00, 'g#': 415.30, ab: 415.30, a: 440.00, 'a#': 466.16, bb: 466.16, b: 493.88 };
const ROMAN = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };

function musNoteToHz(name) {
    const k = String(name || '').trim().toLowerCase().replace(/\s/g, '');
    const hz = NOTE_HZ[k];
    if (!hz) return null;
    return hz / 2;   // an octave down: this is accompaniment, not a solo
}
function musDegree(d) {
    if (typeof d === 'number' && isFinite(d)) return ((Math.round(d) % 12) + 12) % 12;
    const s = String(d || '').trim().toLowerCase().replace(/[^ivb#]/g, '');
    const flat = s.includes('b') ? -1 : 0;
    const sharp = s.includes('#') ? 1 : 0;
    const r = ROMAN[s.replace(/[b#]/g, '')];
    if (r === undefined) return null;
    return ((r + flat + sharp) % 12 + 12) % 12;
}
const musClamp = (v, lo, hi, dflt) => {
    const n = Number(v);
    return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt;
};

/* Everything the model sends passes through here, and nothing else does. */
function musSanitize(raw, fallback) {
    if (!raw || typeof raw !== 'object') return null;

    const root = musNoteToHz(raw.root) || fallback.root;

    let scale = Array.isArray(raw.scale)
        ? raw.scale.map(n => Math.round(Number(n))).filter(n => isFinite(n) && n >= 0 && n <= 11)
        : [];
    scale = [...new Set(scale)].sort((a, b) => a - b);
    if (scale.length < 3 || scale.length > 8) scale = fallback.scale;
    if (scale[0] !== 0) scale = [0, ...scale.filter(n => n !== 0)];

    const chords = [];
    // the same chord written other ways: {"degree":"V","quality":"dom7"} or "V dom7"
    const asPair = c => {
        if (Array.isArray(c)) return c;
        if (c && typeof c === 'object') return [c.degree ?? c.numeral ?? c.roman ?? c.root ?? c.chord, c.quality ?? c.type ?? c.kind ?? c.chord_type];
        if (typeof c === 'string') { const m = c.trim().match(/^([ivIV]+|[1-7])\s*[-:/ ]\s*([a-z0-9]+)$/); if (m) return [m[1], m[2]]; }
        return c;
    };
    if (Array.isArray(raw.chords)) {
        for (const c0 of raw.chords) {
            const c = asPair(c0);
            if (!Array.isArray(c) || c.length < 2) continue;
            const d = musDegree(c[0]);
            const kind = String(c[1] || '').trim();
            if (d === null || !CH[kind]) continue;      // an unknown chord name is dropped, not guessed at
            chords.push([d, kind]);
            if (chords.length >= 6) break;
        }
    }
    if (chords.length < 2) return null;                 // not enough to build a progression on

    const TIM_OK = ['celesta', 'felt', 'harp', 'bell', 'glass', 'wood'];
    const MET_OK = ['4', '3', '6', '5'];
    const DRM_OK = ['none', 'soft', 'walk', 'drive', 'waltz'];
    const AMB_OK = ['rain', 'fire', 'sea', 'crowd', 'night', 'cave', 'wind', 'room', 'none'];
    const amb = AMB_OK.includes(String(raw.ambience || '').trim().toLowerCase())
        ? String(raw.ambience).trim().toLowerCase() : null;

    return {
        id: 'ai',
        icon: '🎼',
        ambience: amb,
        timbre: TIM_OK.includes(String(raw.timbre || '').trim().toLowerCase()) ? String(raw.timbre).trim().toLowerCase() : 'celesta',
        meter: MET_OK.includes(String(raw.meter || '').trim()) ? String(raw.meter).trim() : '4',
        drums: DRM_OK.includes(String(raw.drums || '').trim().toLowerCase()) ? String(raw.drums).trim().toLowerCase() : 'soft',
        leadHold: true,
        root,
        tempo: (() => { const t = musClamp(raw.tempo, 30, 120, 60); return [Math.round(t * 0.94), Math.round(t * 1.06)]; })(),
        scale,
        progs: [chords],
        melody: musClamp(raw.melody, 0, 1, 0.5),
        arp: musClamp(raw.arp, 0, 1, 0.7),
        bassOct: -2,
        bright: musClamp(raw.bright, 400, 4000, 1800),
        horror: musClamp(raw.melody, 0, 1, 0.5) === 0 && musClamp(raw.bright, 400, 4000, 1800) < 900,
        name: String(raw.name || '').slice(0, 60),
        why: String(raw.why || '').slice(0, 200)
    };
}

/* (1.10.6) A story told from old to new, cut to fit, must lose its OLD end. Several
   places joined the latest messages oldest-first and then kept the first N characters —
   with long roleplay replies that was the scene of two or three answers ago, and the
   newest message, where you actually are, was the part cut off. */
function keepEnd(text, max) {
    const s = String(text || '');
    if (s.length <= max) return s;
    let cut = s.slice(s.length - max);
    const br = cut.search(/\n|\s/);                    // start on a whole word
    if (br > 0 && br < 80) cut = cut.slice(br + 1);
    return '…' + cut;
}
function musSceneText(n) {
    try {
        const chat = getContext().chat || [];
        return keepEnd(chat.slice(-Math.max(1, n || 1))
            .filter(m => m && !m.is_system)
            .map(m => `${m.name || ''}: ${String(m.mes || '').replace(/\s+/g, ' ').trim()}`)
            .join('\n'), 2500);
    } catch (e) { return ''; }
}

let musComposing = false;

async function musCompose(sub, silent) {
    if (musComposing) return null;
    const myChat = getContext().chatId;   // the request outlives the chat it was made in
    if (!apiKey()) { if (!silent) toastr.warning(t('mus_nokey')); return null; }
    const room = [sub && sub.name, sub && sub.desc].filter(Boolean).join(' — ') || t('default_room');
    const fallback = musPickMood(sub);
    musComposing = true;
    musSetBusy(true);
    try {
        const prompt = (settings.ambience && settings.ambience.prompt) || MUS_DEFAULT_PROMPT;
        const sys = prompt
            .replace(/\{lang\}/g, settings.language === 'ru' ? 'Russian' : 'English')
            .replace(/\{room\}/g, room)
            .replace(/\{scene\}/g, musSceneText((settings.ambience && settings.ambience.sceneLines) ?? 1) || '(no scene yet)')
            .replace(/\{brief\}/g, (sub && sub.music && sub.music.brief) || '')
            .replace(/\{previous\}/g, (() => {
                const a = sub && sub.music && sub.music.ai;
                if (!a) return '';
                return `tempo ${Math.round((a.tempo[0] + a.tempo[1]) / 2)}, timbre ${a.timbre}, meter ${a.meter}, drums ${a.drums}, bright ${a.bright}, name "${a.name || ''}"`;
            })());
        /* A local model got it right on the third press: once the JSON came out cut short (no room was
           asked for the answer), once wrapped or with a chord the code does not know. Now it gets room,
           and the same request is asked up to three times until a piece can be built from it. */
        const piece = await callAIShaped(sys, room, raw => musSanitize(raw, fallback), 'music', { maxTokens: 1200 });
        if (!ownsChat(myChat)) return null;   // chat switched while the model was writing
        if (!piece) { if (!silent) toastr.warning(t('mus_badjson')); return null; }
        if (!sub.music) sub.music = {};
        sub.music.mood = 'ai';
        piece.stamp = Date.now();             // makes every fresh piece a different one to the player

        // The model may choose the room's sound too — but only where you have not.
        // A hand-picked effect is a decision, and a decision must not be quietly
        // overwritten every time a new piece is written.
        const chosenByHand = sub.ambience && sub.ambience !== 'auto';
        if (piece.ambience && !chosenByHand) {
            sub.ambienceAI = piece.ambience === 'none' ? 'off' : piece.ambience;
            AMB.current = '';
            try { ambPlayFor(sub); } catch (e) { }
        }
        sub.music.ai = piece;                 // kept on the room: composed once, not every entry
        saveMapState();
        // The name comes from the model and toastr renders HTML: a stray tag or quote
        // would break the layout, and worse.
        if (!silent) toastr.success(piece.name ? `🎼 ${escapeHtml(piece.name)}` : t('mus_composed'));
        if (settings.debug) console.log('[RPG Map] composed:', piece);
        return piece;
    } catch (e) {
        console.error('[RPG Map] compose failed', e);
        if (!silent) toastr.error(t('mus_failed'));
        return null;
    } finally {
        musComposing = false;
        musSetBusy(false);
    }
}

// A few words from you beat any amount of guessing from the room's description:
// you know the scene is tender, the walls do not.
async function musAskBrief() {
    const sub = mapState.activeSubloc;
    if (!sub) { toastr.info(t('mus_noroom')); return; }
    const myChat = getContext().chatId;
    const cur = (sub.music && sub.music.brief) || '';
    const val = prompt(t('mus_brief_ask'), cur);
    if (val === null) return;
    if (!sub.music) sub.music = {};
    delete sub.music.rolled;   // a new brief replaces any dice roll
    sub.music.brief = String(val).trim().slice(0, 300);
    saveMapState();
    if (!sub.music.brief) { musRefreshControls(); return; }
    const piece = await musCompose(sub, false);
    if (!ownsChat(myChat)) return;
    if (piece) { musStop(true); musStart(sub); musUpdateBadge(); }
}

function musSetBusy(on) {
    const el = document.getElementById('rpg-mus-compose');
    if (el) el.textContent = on ? '⏳' : '🎼';
}

/* ============================================================
   THE LIBRARY
   A piece you liked is just a handful of numbers. Save it, name it, and pin it to
   any room — the same evening music in the same café, every time you walk in.
   ============================================================ */
function musLibrary() {
    const a = settings.ambience || (settings.ambience = {});
    if (!Array.isArray(a.library)) a.library = [];
    return a.library;
}

function musSaveCurrent() {
    if (!MUS.mood) { toastr.info(t('mus_nothing')); return; }
    const suggested = MUS.mood.name || t('mus_' + MUS.mood.id) || t('mus_piece');
    const name = prompt(t('mus_saveas'), suggested);
    if (name === null) return;
    const lib = musLibrary();
    lib.push({
        id: 'p' + Date.now().toString(36),
        name: String(name).trim().slice(0, 60) || suggested,
        seed: MUS.seed,
        piece: {
            root: MUS.mood.root, tempo: MUS.mood.tempo, scale: MUS.mood.scale,
            progs: MUS.mood.progs, melody: MUS.mood.melody, arp: MUS.mood.arp,
            bassOct: MUS.mood.bassOct, bright: MUS.mood.bright, horror: !!MUS.mood.horror,
            icon: MUS.mood.icon || '⭐', id: 'saved'
        }
    });
    if (lib.length > 60) lib.splice(0, lib.length - 60);
    saveSettings();
    toastr.success(t('mus_saved'));
    musRefreshControls();
}

function musPinned(id) {
    return musLibrary().find(p => p.id === id) || null;
}

function musUsePiece(id) {
    const sub = mapState.activeSubloc;
    const entry = musPinned(id);
    if (!sub || !entry) return;
    if (entry.piece) entry.piece.stamp = entry.piece.stamp || (parseInt(id.slice(1), 36) || 1);
    if (!sub.music) sub.music = {};
    delete sub.music.rolled;   // a deliberate choice clears the dice
    sub.music.mood = 'pin';
    sub.music.pin = id;
    sub.music.seed = entry.seed || musSeedFrom(sub);
    saveMapState();
    musStop(true);
    musStart(sub);
    musUpdateBadge();
}

function musDeletePiece(id) {
    const lib = musLibrary();
    const i = lib.findIndex(p => p.id === id);
    if (i < 0) return;
    if (!confirm(t('mus_del_ask', { name: lib[i].name }))) return;
    lib.splice(i, 1);
    // Any room still pointing at it must fall back, or it would play nothing forever.
    (mapState.maps || []).forEach(map => (map.blocks || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(sb => {
        if (sb.music && sb.music.pin === id) { sb.music.mood = 'auto'; delete sb.music.pin; }
    }))));
    saveSettings(); saveMapState();
    const sub = mapState.activeSubloc;
    if (sub) { musStop(true); musStart(sub); }
    musUpdateBadge();
    toastr.info(t('mus_deleted'));
}

function musDeleteCurrent() {
    const sub = mapState.activeSubloc;
    if (sub && sub.music && sub.music.mood === 'pin' && sub.music.pin) musDeletePiece(sub.music.pin);
}

function musUpdateBadge() {
    const el = document.getElementById('rpg-mus-badge');
    if (!el) return;
    const s = settings.ambience || {};
    if (!s.enabled) { el.style.display = 'none'; musRefreshControls(); return; }
    if (s.music === false || !MUS.mood) {
        el.style.display = '';
        el.textContent = '🔇';
        el.style.opacity = '0.5';
        el.title = t('mus_off');
        musRefreshControls();
        return;
    }
    el.style.opacity = '1';
    el.style.display = '';
    el.textContent = MUS.mood.icon;
    el.title = t('mus_now', { what: t('mus_' + MUS.mood.id) });
    musRefreshControls();
}


function ambUpdateBadge(profile) {
    const el = document.getElementById('rpg-amb-badge');
    if (!el) return;
    const s = settings.ambience || {};
    if (!s.enabled || s.room === false) {
        el.style.display = '';
        el.textContent = '🔈';
        el.style.opacity = '0.5';
        el.title = t('amb_off');
        return;
    }
    if (!profile) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.style.opacity = '1';
    el.textContent = profile.icon;
    el.title = t('amb_now', { what: t(profile.id === 'room' ? 'amb_room_p' : 'amb_' + profile.id) });
}

// Ambience must never start on its own: browsers block sound until the person has
// clicked, and a room that begins humming unasked is worse than silence. The badge
// is that click.
function ambToggleFromBadge() {
    // This used to flip the master switch, which took the music down with it and hid
    // every control on the strip. It is the ROOM's sound and nothing else.
    const s = settings.ambience || (settings.ambience = {});
    s.room = s.room === false;
    saveSettings();
    ambSetVolumes();
    $('#rpg-amb-room').prop('checked', s.room !== false);
    ambUpdateBadge(AMB_PROFILES.find(p => p.id === AMB.current));
    musRefreshControls();
}

/* ------------------------------------------------------------
   BORROWED CREDENTIALS
   An empty key here falls back to Tavern RPG Engine's, so the same key does
   not have to be pasted into every module. Own settings win only when BOTH
   key and model are filled — a key without a model cannot make a request on
   its own, and half-borrowing would send it to the wrong endpoint.
   Nothing about what is sent or how anything is generated changes here.
   ------------------------------------------------------------ */



/* ------------------------------------------------------------
   STRICT JSON MODE
   response_format is an OpenAI parameter, not a standard one. KoboldCpp turns it
   into a grammar constraint that forbids anything but an object — a model that
   opens with "[" then cannot finish and bails out with EOS after a few tokens.
   Local backends therefore do not get it. Nothing is lost: the reply is pulled out
   with a regex that finds the first object in any text, preamble or code fence
   included, which is why the request works without the parameter at all.
   ------------------------------------------------------------ */
function isLocalEndpoint(url) {
    const u = String(url || '').toLowerCase();
    if (!u) return false;
    return /(^|\/\/)(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|host\.docker\.internal)([:/]|$)/.test(u)
        || /:(5001|5000|8080|8000|1234|11434|5002)(\/|$)/.test(u)          // kobold, ooba, lm studio, ollama
        || /192\.168\.|10\.\d+\.|172\.(1[6-9]|2\d|3[01])\./.test(u);   // the local network
}
function wantsStrictJson(url) {
    if (settings.strictJson === false) return false;      // switched off by hand
    return !isLocalEndpoint(url);
}

const KEY_SOURCE = 'tavern_rpg_engine';
/* An address you typed always wins. Borrowing used to take the neighbour's URL and
   model along with the key whenever your own pair was incomplete — so pointing this
   at LM Studio and leaving the key blank (it does not need one) quietly sent every
   request to OpenRouter instead, and it looked like it was working. A local endpoint
   needs no key at all, so a placeholder is supplied rather than a borrowed one. */

/* OpenAI-style backends live under /v1. Leave that off — "http://localhost:1234" —
   and the request goes to /chat/completions, which LM Studio and KoboldCpp answer
   with "Unexpected endpoint or method". The segment is added when the address has
   no version in it at all, so ".../api/v1" and ".../v1" are left exactly as typed. */
function normalizeBase(url) {
    let u = String(url || '').trim().replace(/\s+/g, '');
    if (!u) return u;
    u = u.replace(/\/+$/, '');
    u = u.replace(/\/(chat\/completions|completions|images|images\/generations|embeddings)$/i, '');
    if (!/\/v\d+($|\/)/i.test(u)) u += '/v1';
    return u;
}

function apiConf() {
    const own = String(settings.baseUrl || '').trim();
    if (own) {
        const local = isLocalEndpoint(own);
        return {
            url: own,
            key: (settings.apiKey || '').trim() || (local ? 'local' : borrowedRaw().key),
            model: (settings.model || '').trim() || (local ? '' : borrowedRaw().model),
            from: (settings.apiKey || '').trim() ? null : (local ? null : borrowedRaw().from)
        };
    }
    if ((settings.apiKey || '').trim() && (settings.model || '').trim()) {
        return { url: '', key: settings.apiKey.trim(), model: settings.model.trim(), from: null };
    }
    const b = borrowedRaw();
    return b.key ? b : { url: '', key: (settings.apiKey || '').trim(), model: (settings.model || '').trim(), from: null };
}
function borrowedRaw() {
    try {
        const x = extension_settings[KEY_SOURCE];
        if (x && x.apiKey && x.model) return { url: x.baseUrl, key: x.apiKey, model: x.model, from: KEY_SOURCE };
    } catch (e) { /* a neighbour with broken settings must not break the map */ }
    return { url: '', key: '', model: '', from: null };
}
function apiKey() { return apiConf().key || ''; }
function apiUrl() { return normalizeBase(apiConf().url) || 'https://openrouter.ai/api/v1'; }
function apiModel() { return apiConf().model || ''; }
function borrowedFrom() { return apiConf().from; }

// Say out loud where the requests actually go. Guessing from behaviour is how an
// hour disappears: a fast answer from the wrong endpoint looks exactly like a fast
// answer from the right one.
function routeSummary() {
    const c = apiConf();
    const url = c.url || 'https://openrouter.ai/api/v1';
    const where = isLocalEndpoint(url) ? 'local' : 'remote';
    const keySrc = c.from ? ('borrowed from ' + c.from) : (c.key ? 'own' : 'MISSING');
    return `${url}  ·  model: ${c.model || '(none)'}  ·  key: ${keySrc}  ·  strict JSON: ${wantsStrictJson(url) ? 'on' : 'off'}  ·  ${where}`;
}
function showRoute() {
    const el = document.getElementById('rpg-map-route');
    if (el) el.textContent = routeSummary();
    console.log('[RPG Map] requests go to →', routeSummary());
}

/* What is actually wrong, before anything is sent. A generic "AI could not…"
   sends people to the console; these say which field is empty or which wall the
   request hit. */
function apiProblem() {
    const c = apiConf();
    if (!c.key) return t('err_no_key');
    if (!c.model) return t('err_no_model');
    return null;
}
function describeAiError(e) {
    const msg = String(e?.message || e || '');
    if (/Failed to fetch|NetworkError|Load failed|ERR_/i.test(msg)) return t('err_network');
    if (/^API 401|^API 403/.test(msg)) return t('err_auth');
    if (/^API 429/.test(msg)) return t('err_rate');
    if (/^API 404/.test(msg)) return t('err_404');
    if (/JSON|Unexpected token|Unexpected AI response/i.test(msg)) return t('err_shape');
    return msg || t('err_unknown');
}

/* Asking once is why a map "fails" and then works on the third press: the strict
   JSON flag trips some models, and others bury the answer one object deeper.
   This asks up to three times — strict, plain, then plain with a blunt reminder —
   and stops the moment `accept` recognises the shape. */
async function callAIShaped(systemPrompt, userPrompt, accept, label = 'AI', extra) {
    const rounds = [
        { opts: undefined, tail: '' },
        { opts: { noStrict: true }, tail: '' },
        { opts: { noStrict: true }, tail: '\n\nReply with the JSON object only. No prose, no code fences, no commentary.' },
    ];
    let lastErr = null;
    for (let i = 0; i < rounds.length; i++) {
        try {
            const raw = await callAI(systemPrompt, userPrompt + rounds[i].tail, extra ? Object.assign({}, rounds[i].opts, extra) : rounds[i].opts);
            const value = accept(raw);
            if (value) {
                if (i) console.warn(`[RPG Map] ${label}: attempt ${i + 1} gave a usable answer`);
                return value;
            }
            console.warn(`[RPG Map] ${label}: attempt ${i + 1} had the wrong shape. Raw:`, JSON.stringify(raw)?.slice(0, 400));
        } catch (e) {
            lastErr = e;
            // A key or a wall will not improve on the next try.
            if (/401|403|key|model/i.test(String(e?.message || ''))) throw e;
            console.warn(`[RPG Map] ${label}: attempt ${i + 1} failed:`, e?.message || e);
        }
    }
    if (lastErr) throw lastErr;
    return null;
}

async function callAI(systemPrompt, userPrompt, opts) {
    const problem = apiProblem();
    if (problem) throw new Error(problem);
    let endpointUrl = (apiUrl() || 'https://openrouter.ai/api/v1').replace(/\/$/, '') + '/chat/completions';
    const response = await fetch(endpointUrl, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey().trim()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: (opts && opts.model) || apiModel(),
            messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
            temperature: settings.temperature,
            // only callers that write longer text set a ceiling; nothing changes for the rest.
            // Paid per token actually written — an unreached ceiling costs nothing.
            ...((opts && opts.maxTokens) ? { max_tokens: opts.maxTokens } : {}),
            // opts.noStrict lets a caller retry without response_format. Some models
            // answer a schema-less json_object request with a bare number — "-1" — and
            // asking again in plain text gets a real answer out of the same model.
            ...((opts && opts.noStrict === true) ? {} : (wantsStrictJson(endpointUrl) ? { response_format: { type: "json_object" } } : {}))
        })
    });
    if (!response.ok) {
        let detail = '';
        try { detail = (await response.json())?.error?.message || ''; } catch (e) {}
        throw new Error(`API ${response.status} ${detail}`.trim());
    }
    const data = await response.json();
    if (!data || !data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error("Unexpected AI response shape");
    }
    let content = (data.choices[0].message.content || '').trim();
    // cut off by the length limit: say so with the text itself, not a bare "bad JSON"
    if (data.choices[0].finish_reason === 'length') console.warn('[RPG Map] the answer hit the length limit. Raw:', content.slice(-600));
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const body = jsonMatch ? jsonMatch[0] : content;
    try { return JSON.parse(body); } catch (e) {
        // what local models write around good JSON: a trailing comma, // notes, curly quotes, a second
        // object after the first, an answer cut short — read what is there before calling it broken
        const fixed = looseJsonObject(content);
        if (fixed !== null) return fixed;
        throw e;
    }
}
function looseJsonObject(text) {
    let x = String(text || '').replace(/```(?:json)?/gi, '');
    const a = x.indexOf('{'); if (a < 0) return null;
    x = x.slice(a);
    const tidy = y => y.replace(/[“”]/g, '"').replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1');
    // the first whole object
    let inS = false, es = false, d = 0;
    for (let k = 0; k < x.length; k++) {
        const ch = x[k];
        if (es) { es = false; continue; }
        if (ch === '\\') { es = true; continue; }
        if (ch === '"') { inS = !inS; continue; }
        if (inS) continue;
        if (ch === '{' || ch === '[') d++;
        else if ((ch === '}' || ch === ']') && --d === 0) {
            try { return JSON.parse(tidy(x.slice(0, k + 1))); } catch (e) { break; }
        }
    }
    // cut short: close what is open
    let y = tidy(x); const st = []; inS = false; es = false;
    for (const ch of y) {
        if (es) { es = false; continue; }
        if (ch === '\\') { es = true; continue; }
        if (ch === '"') { inS = !inS; continue; }
        if (inS) continue;
        if (ch === '{' || ch === '[') st.push(ch === '{' ? '}' : ']');
        else if (ch === '}' || ch === ']') st.pop();
    }
    if (inS) y += '"';
    y = y.replace(/,\s*$/, '').replace(/:\s*$/, ': null');
    while (st.length) y += st.pop();
    try { return JSON.parse(y); } catch (e) { return null; }
}

// Collect character lore, works for both solo and group chats
function collectLore() {
    const context = getContext();
    let lore = "";
    if (settings.scanCard) {
        if (isGroupChat() && selected_group) {
            const g = (groups || []).find(gr => gr.id === selected_group);
            const members = g?.members || [];
            members.forEach(memberFile => {
                const ch = characters.find(c => c.avatar === memberFile || c.name === memberFile);
                if (ch && ch.description) lore += `${ch.name}: ${ch.description}\n`;
            });
        } else if (context.characterId !== undefined && characters[context.characterId]) {
            lore += (characters[context.characterId].description || "") + "\n";
        }
    }
    if (settings.scanLore && context.worldInfo) {
        lore += JSON.stringify(context.worldInfo) + "\n";
    }
    return lore;
}

function primaryCharName() {
    const context = getContext();
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(gr => gr.id === selected_group);
        if (g && g.members && g.members.length) {
            const first = characters.find(c => c.avatar === g.members[0] || c.name === g.members[0]);
            if (first) return first.name;
        }
        return "The group";
    }
    return characters[context.characterId]?.name || "Character";
}

// === SMART MAP BUILD FROM CHAT STORY & DIRECTIONS ===
/* The model answers, the JSON parses, and then "blocks" is not where it was asked to
   be — wrapped in one more object, spelled with a capital, or handed back as the bare
   list. All of these mean exactly the same thing, so they are read rather than
   rejected. Nothing is invented here: if none of the shapes match, the raw answer is
   logged so the real one can be seen instead of guessed at. */
function extractBlocks(result, depth = 0) {
    if (!result || depth > 3) return null;
    if (Array.isArray(result)) return result;
    if (Array.isArray(result.blocks)) return result.blocks;

    // "Blocks", "BLOCKS"
    const key = Object.keys(result).find(k => k.toLowerCase() === 'blocks');
    if (key && Array.isArray(result[key])) return result[key];

    // an object keyed "0", "1", "2" instead of an array
    if (key && result[key] && typeof result[key] === 'object') {
        const vals = Object.values(result[key]);
        if (vals.length && vals.every(v => v && typeof v === 'object')) return vals;
    }

    // { "map": { "blocks": [...] } } — one wrapper, unwrapped
    const values = Object.values(result);
    if (values.length === 1 && values[0] && typeof values[0] === 'object') {
        // A list under some other name is only accepted if it actually looks like a
        // list of blocks. Taking it on the strength of "there was only one key" would
        // have swallowed { "rooms": [...] } and built a map out of the wrong thing.
        if (Array.isArray(values[0])) return looksLikeBlocks(values[0]) ? values[0] : null;
        return extractBlocks(values[0], depth + 1);
    }
    return null;
}

function looksLikeBlocks(arr) {
    return Array.isArray(arr) && arr.length > 0 && arr.every(b =>
        b && typeof b === 'object' && typeof b.name === 'string' && Array.isArray(b.locations));
}

async function generateMapFromLore(userDirections = "") {
    if (!settings.enabled) return;
    const context = getContext();
    const myChat = context.chatId;   // the chat this map is being built FOR

    const lore = collectLore();

    if (!context.chat || !Array.isArray(context.chat)) { toastr.error(t('err_no_chat')); return; }
    const problem = apiProblem();
    if (problem) { toastr.error(problem); showRoute(); return; }

    const numMsgs = Math.min(10, context.chat.length);
    const recentChatSlice = context.chat.slice(-numMsgs).filter(m => !m.is_system);
    const recentHistoryText = recentChatSlice.map(m => `${m.name}: ${m.mes}`).join('\n\n');

    toastr.info(t('toast_designing'));

    try {
        const gc = genCounts();
        const sysPrompt = `You are an RPG level designer. Generate a logical, interesting Map structure for this story.
Generate exactly ${gc.blocks} Blocks (regions/areas). Each Block has ${gc.locs} Locations (streets/buildings). Each Location has ${gc.rooms} Sub-locations (rooms).
CRITICAL: Keep descriptions completely empty (e.g. ""). Just generate the names and structure.
${t('ai_lang_names')}
Mark 1 or 2 sub-locations as "locked": true.
Output strictly JSON:
{
  "blocks": [
    {
      "name": "Block Name",
      "locations": [
        {
          "name": "Location Name",
          "sublocs": [
            { "name": "Room Name", "desc": "", "locked": true/false }
          ]
        }
      ]
    }
  ]
}`;

        let userPrompt = `Character Lore:\n${lore.substring(0, 1000)}\n\nRecent Story context:\n${keepEnd(recentHistoryText, 1500)}`;
        if (userDirections) {
            userPrompt += `\n\nCRITICAL USER DIRECTIONS: Generate the map specifically for this requested location/setting: "${userDirections}". Build blocks and rooms related to this place.`;
        }

        const blocks = await callAIShaped(sysPrompt, userPrompt, (raw) => {
            const b = extractBlocks(raw);
            return (b && b.length) ? b : null;
        }, 'map');
        if (!ownsChat(myChat)) return;   // user switched chats while the AI was thinking —
                                         // do NOT write the old chat's map into the new one
        if (!blocks || !blocks.length) throw new Error("No blocks returned");

        mapState.maps[mapState.activeMapIndex].blocks = blocks;
        mapState.mapGenerated = true;
        saveMapState();
        renderMapTree();
        toastr.success(t('toast_designed'));
        // (1.12.0) "Add trials when a map is made": one more request, after the map, never inside its prompt
        if (trialsOn() && trialSettings().onCreate) pickTrialRooms(true).catch(() => { });
    } catch (e) {
        console.error("Map Gen Error:", e, '\nroute →', routeSummary());
        toastr.error(`${t('toast_gen_fail')} — ${describeAiError(e)}`);
    }
}

// === GENERATE A ROOM DESCRIPTION ON DEMAND ===
/* A model that has lost the thread sometimes answers with a bare number — a "-1"
   lands in the description or the name and is then faithfully turned into the string
   "-1" and saved. Nothing downstream can tell it from a real answer, so it is caught
   here: a value that is a number, or a string that is nothing but a number, is not a
   description and never was. */
function isJunkText(v) {
    if (v == null) return true;
    if (typeof v === 'number' || typeof v === 'boolean') return true;
    const str = String(v).trim();
    if (!str) return true;
    if (/^-?\d+([.,]\d+)?$/.test(str)) return true;          // "-1", "0", "42"
    if (/^(null|undefined|nan|none|n\/a|error|false|true)$/i.test(str)) return true;
    return false;
}

/* The prompt for a room's description, word for word as it always was, now with its places named, so
   it can be changed in the settings: {ROOM} {PLACE} {REGION} {LANG} {GUIDANCE}. Empty there = this one. */
const ROOM_DESC_PROMPT_DEFAULT = `You are an RPG Game Master. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, highly detailed, atmospheric description (D&D search style). Brief (2-3 sentences), strictly factual. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`;
const ROOM_DESC_STYLES = {
    default: ROOM_DESC_PROMPT_DEFAULT,
    otome: `You are the art director of a romantic visual novel. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, vivid description (2-3 sentences): light, colour, texture, scent and small telling details that set the mood for romance and quiet moments. Keep it clean and beautiful — no dirt, grime, decay or squalor unless the place is truly meant to be that way. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    cozy: `You are the narrator of a cosy slice-of-life story. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, warm description (2-3 sentences): light, textures, everyday objects and small homely details that make the place feel lived in and inviting. Calm, no menace and no grime. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    dark: `You are the narrator of a dark, tense story. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, ominous description (2-3 sentences): shadow, cold, silence and small wrong details that unsettle. Eerie rather than gory. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    fairy: `You are the storyteller of a fairy tale. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, enchanting description (2-3 sentences): colour, light and small marvellous details, as in a beloved storybook. Gentle wonder, no grime. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    modern: `You are the narrator of a contemporary story set in a modern city. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, grounded description (2-3 sentences): real present-day objects, light, sounds and small details of modern life. Natural and believable; no fantasy and no grime unless the place calls for it. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`
};
const ROOM_DESC_STYLE_IDS = ['default', 'otome', 'cozy', 'dark', 'fairy', 'modern'];
// the style for this chat: chosen here, else the character's, else the default
function descStyleId() {
    if (mapState && ROOM_DESC_STYLE_IDS.includes(mapState.descStyle)) return mapState.descStyle;
    const av = styleCharAvatar();
    const id = av && settings.descStyleChar ? settings.descStyleChar[av] : '';
    return ROOM_DESC_STYLE_IDS.includes(id) ? id : 'default';
}
function chooseDescStyle(id) {
    if (!ROOM_DESC_STYLE_IDS.includes(id)) return;
    mapState.descStyle = id; saveMapState();
    const av = styleCharAvatar();
    if (av) { if (!settings.descStyleChar || typeof settings.descStyleChar !== 'object') settings.descStyleChar = {}; settings.descStyleChar[av] = id; saveSettings(); }
    try { const ta = document.getElementById('rpg-map-desc-prompt'); if (ta && !String(settings.descPrompt || '').trim()) ta.value = ROOM_DESC_STYLES[id]; } catch (e) { }
    $('.rpg-map-dstyle').val(id);
}
function descStyleOptions(sel) { return ROOM_DESC_STYLE_IDS.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${escapeHtml(t('ds_' + id))}</option>`).join(''); }
function roomDescPrompt(room, place, region, guidance) {
    const tpl = String(settings.descPrompt || '').trim() ? String(settings.descPrompt) : (ROOM_DESC_STYLES[descStyleId()] || ROOM_DESC_PROMPT_DEFAULT);
    const g = guidance ? `\nFollow this guidance from the player: ${guidance}` : '';
    // your own text without {GUIDANCE} still hears what you typed for this room
    const withG = tpl.includes('{GUIDANCE}') ? tpl : tpl + (g ? g : '');
    return withG.split('{ROOM}').join(room).split('{PLACE}').join(place).split('{REGION}').join(region)
        .split('{LANG}').join(t('ai_lang_text')).split('{GUIDANCE}').join(g);
}
async function generateRoomDescription(sub, blockName, locName, userPrompt = "") {
    const myChat = getContext().chatId;
    toastr.info(t('toast_describing'));
    try {
        const sysPrompt = roomDescPrompt(sub.name, locName, blockName, userPrompt);

        const ask = userPrompt ? `Describe the room. Guidance: ${userPrompt}` : "Describe the room.";
        const read = (r) => {
            let v = r && r.desc;
            if (v && typeof v === 'object') v = v.text || v.description || '';
            return v;
        };

        let result = await callAI(sysPrompt, ask);
        if (!ownsChat(myChat)) return;   // chat changed during the request
        let d = read(result);

        if (isJunkText(d)) {
            // Same model, same prompt, without the strict-JSON flag: that flag is what
            // some models choke on, and the answer is usually fine the second time.
            console.warn('[RPG Map] description rejected, retrying without strict JSON:', JSON.stringify(result));
            try {
                result = await callAI(sysPrompt, ask, { noStrict: true });
                if (!ownsChat(myChat)) return;
                d = read(result);
            } catch (e2) { console.warn('[RPG Map] retry failed:', e2); }
        }

        if (isJunkText(d)) {
            console.warn('[RPG Map] description rejected twice:', JSON.stringify(result));
            toastr.error(t('toast_desc_junk'));
            return;                       // keep whatever was there; do not overwrite with rubbish
        }
        sub.desc = String(d).trim();
        saveMapState();
        selectSublocation(sub, mapState.activeMapIndex, locName, blockName);
        toastr.success(t('toast_desc_done'));
    } catch (e) { console.error(e, '\nroute →', routeSummary()); toastr.error(`${t('toast_desc_fail')} — ${describeAiError(e)}`); }
}

// === ROOM IMAGE ENGINE ===================================================
// Optimization: images NEVER live inside mapState (which is duplicated into
// settings AND into every chat checkpoint). We keep only a tiny string in
// sub.image — either a remote URL, or "idb:<key>" pointing at IndexedDB where
// the actual bytes are stored once. So saving stays lightweight.

// Only one night used to exist and it always brought candles with it, which suits a
// 19th-century parlour and nothing else. The candles now live in their own entry, and
// the plain nights are free of them.
const IMG_TIME_PRESETS = [
    'dawn, soft golden light',
    'early morning, pale cool light and long shadows',
    'midday, bright natural light',
    'afternoon, warm even daylight',
    'sunset, warm orange glow',
    'dusk, fading blue light after sunset',
    'night, moonlight through the windows, cool blue shadows, no other light source',
    'deep night, almost no light, heavy darkness, only faint outlines visible',
    'moonless night, pitch dark, lit only by what little light the scene itself has',
    'night with moonlight and candlelight, dark atmosphere',
    'night lit by a single lamp, warm pool of light surrounded by darkness',
    'night lit by firelight, flickering orange glow on the walls',
    'starry night, clear sky, faint silver light',
    'foggy night, diffuse haze, distant lights blurred',
    'overcast grey daylight',
    'stormy daylight, dark clouds and low light'
];
// what the lists show: short and in the language of the screen; the value sent to the picture model is the full English line
const IMG_TIME_LABELS = {
    en: ['Dawn', 'Early morning', 'Midday', 'Afternoon', 'Sunset', 'Dusk', 'Night · moonlight', 'Deep night', 'Moonless night', 'Night · moon and candles', 'Night · a single lamp', 'Night · firelight', 'Starry night', 'Foggy night', 'Overcast day', 'Stormy day'],
    ru: ['Рассвет', 'Раннее утро', 'Полдень', 'День', 'Закат', 'Сумерки', 'Ночь · луна', 'Глубокая ночь', 'Безлунная ночь', 'Ночь · луна и свечи', 'Ночь · одна лампа', 'Ночь · огонь очага', 'Звёздная ночь', 'Туманная ночь', 'Пасмурный день', 'Грозовой день']
};
const IMG_WEATHER_LABELS = { en: ['Clear', 'Light rain', 'Heavy rain and fog', 'Snowfall', 'Storm, distant lightning'], ru: ['Ясно', 'Лёгкий дождь', 'Ливень и туман', 'Снегопад', 'Гроза вдали'] };
const IMG_WEATHER_PRESETS = [
    'clear weather',
    'light rain, wet reflections',
    'heavy rain and fog',
    'snowfall',
    'stormy with distant lightning'
];

const IDB_NAME = 'rpgMapImages';
const IDB_STORE = 'imgs';
function idbOpen() {
    return new Promise((res, rej) => {
        const r = indexedDB.open(IDB_NAME, 1);
        r.onupgradeneeded = () => { r.result.createObjectStore(IDB_STORE); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    });
}
async function idbSet(key, val) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
    });
}
async function idbGet(key) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const rq = tx.objectStore(IDB_STORE).get(key);
        rq.onsuccess = () => res(rq.result || null);
        rq.onerror = () => rej(rq.error);
    });
}
async function idbDel(key) {
    try {
        const db = await idbOpen();
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
    } catch (e) {}
}

function parseSize(size) {
    const m = String(size || '').match(/^(\d+)\s*[xX*]\s*(\d+)$/);
    if (!m) return null;
    const w = parseInt(m[1]), h = parseInt(m[2]);
    return (w && h) ? { w, h } : null;
}

// Convert "1024x576" → "16:9" (OpenRouter/Gemini prefer aspect_ratio). Fallback 16:9.
function aspectFromSize(size) {
    const m = String(size || '').match(/^(\d+)\s*[xX*]\s*(\d+)$/);
    if (!m) return '16:9';
    let w = parseInt(m[1]), h = parseInt(m[2]);
    if (!w || !h) return '16:9';
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const g = gcd(w, h) || 1;
    return `${w / g}:${h / g}`;
}

// Two supported backends:
//  - openrouter: POST /chat/completions with modalities:["image","text"] (nano-banana, grok, etc.)
//                image returns as a data: URL inside choices[0].message.images
//  - openai:     POST /images/generations (api.navy, OpenAI, most SD proxies)
/* (Suite Hub 1.4) The Suite Hub can give the Map its drawing connection — the cloud filled there (address, key,
   model, type). Only the connection: size, style and the rest stay the Map's own. «Own» in the hub (the default)
   changes nothing. The Map has no ComfyUI, so «local» there leaves it on its own settings. */
function hubImg() {
    try {
        const h = extension_settings.tavern_rpg_engine && extension_settings.tavern_rpg_engine.images;
        const c = h && h.cloud;
        if (h && h.use && h.use.rpg_map_engine === 'cloud' && c && String(c.url || '').trim() && String(c.model || '').trim())
            return { apiUrl: String(c.url).trim().replace(/\/+$/, ''), apiKey: String(c.key || '').trim(), model: String(c.model).trim(), mode: c.mode === 'openai' || c.mode === 'openrouter' ? c.mode : 'auto' };
    } catch (e) { /* a broken hub must not stop drawing */ }
    return null;
}
// what the pictures are drawn with: the Map's settings, the connection replaced by the hub's when it gives one
function imagesUse() { const h = hubImg(); return h ? Object.assign({}, settings.images, h, { fromHub: true }) : settings.images; }
function detectImageMode() {
    const cfg = imagesUse();
    if (cfg.mode === 'openai' || cfg.mode === 'openrouter') return cfg.mode;
    const u = (cfg.apiUrl || '').toLowerCase();
    if (u.includes('openrouter')) return 'openrouter';
    return 'openai';
}

const imgNoB64 = new Set();   // image services that refuse response_format (asked once, remembered for the session)
async function callImageAI(prompt) {
    const cfg = imagesUse();
    if (!cfg.apiUrl || !cfg.model) throw new Error('Image API not configured');
    const base = cfg.apiUrl.replace(/\/$/, '');
    const mode = detectImageMode();

    if (mode === 'openrouter') {
        // OpenRouter's dedicated Image API: POST /images  →  { data:[{ b64_json, media_type? }] }
        // The size you pick used to be thrown away here: only the aspect ratio was
        // sent, so every image came back at whatever the model felt like — which is
        // why a 1920x1080 preset still produced a small, soft picture. The pixel size
        // now goes with it, and if a model rejects the field the request is retried
        // without it rather than failing.
        const dim = parseSize(cfg.size);
        // Three steps down, not one. Dropping straight from "everything" to "nothing"
        // on the first 400 would throw the size away because of an unrelated field —
        // width/height are undocumented on some proxies, size is documented on all of
        // them. Losing the extras must never cost the size itself.
        //   2: size + width + height   1: size only   0: aspect ratio only
        const doPost = async (level) => {
            const body = { model: cfg.model, prompt, n: 1 };
            const ar = aspectFromSize(cfg.size);
            if (ar) body.aspect_ratio = ar;
            if (level >= 1 && dim) body.size = `${dim.w}x${dim.h}`;
            if (level >= 2 && dim) { body.width = dim.w; body.height = dim.h; }
            return fetch(base + '/images', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${(cfg.apiKey || '').trim()}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': (typeof location !== 'undefined' ? location.origin : 'https://sillytavern.app'),
                    'X-Title': 'SillyTavern RPG Map'
                },
                body: JSON.stringify(body)
            });
        };
        let resp = await doPost(2);
        for (let level = 1; level >= 0 && !resp.ok && (resp.status === 400 || resp.status === 422); level--) {
            let txt = '';
            try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
            if (!/size|dimension|resolution|width|height|unsupported|unknown|invalid|unexpected/i.test(txt)) break;
            resp = await doPost(level);
        }
        if (!resp.ok) {
            let detail = '';
            try { detail = (await resp.json())?.error?.message || ''; } catch (e) {}
            throw new Error(`Image API ${resp.status} ${detail}`.trim());
        }
        const data = await resp.json();
        const item = data?.data?.[0] || {};
        if (item.b64_json) {
            const mt = item.media_type || 'image/png';
            return { b64: `data:${mt};base64,${item.b64_json}` };
        }
        if (item.url) return { url: item.url };
        throw new Error('No image in OpenRouter response');
    }

    // default: OpenAI-images style (api.navy, OpenAI, most SD proxies)
    //   2: size + width + height   1: size only (what api.navy documents)   0: neither
    const doPost = async (level) => {
        const body = { model: cfg.model, prompt, n: 1 };
        // (1.10.17) the picture itself, not a link: a lent link expires and cannot be copied to the folder
        if (!imgNoB64.has(base)) body.response_format = 'b64_json';
        const d = parseSize(cfg.size);
        if (level >= 1 && cfg.size) body.size = cfg.size;
        if (level >= 2 && d) { body.width = d.w; body.height = d.h; }   // some proxies read these instead
        return fetch(base + '/images/generations', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${(cfg.apiKey || '').trim()}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    };

    let resp = await doPost(2);
    // a service that does not take response_format (gpt-image answers with the picture anyway): asked again without it
    if (!resp.ok && (resp.status === 400 || resp.status === 422) && !imgNoB64.has(base)) {
        let txt = ''; try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
        if (/response_format/i.test(txt)) { imgNoB64.add(base); resp = await doPost(2); }
    }
    // Step down one field at a time: an undocumented width/height must not cost the
    // documented size. Some models also reject a non-standard size (e.g. 1024x576),
    // and only then is the size itself given up.
    for (let level = 1; level >= 0 && !resp.ok && (resp.status === 400 || resp.status === 422); level--) {
        let txt = '';
        try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
        if (!/size|dimension|resolution|width|height|unsupported|unknown|invalid|unexpected/i.test(txt)) break;
        resp = await doPost(level);
    }
    if (!resp.ok) {
        let detail = '';
        try { const j = await resp.json(); detail = j?.error?.message || j?.message || JSON.stringify(j).slice(0, 200); }
        catch (e) { try { detail = (await resp.text()).slice(0, 200); } catch (_) {} }
        throw new Error(`Image API ${resp.status} ${detail}`.trim());
    }

    const data = await resp.json();
    const item = (data && Array.isArray(data.data) && data.data[0]) ? data.data[0] :
                 (data && Array.isArray(data.images) && data.images[0]) ? data.images[0] :
                 (data && Array.isArray(data.output) && data.output[0]) ? data.output[0] : {};
    const b64 = item.b64_json || item.b64 || (typeof item === 'string' && item.startsWith('data:') ? item : null);
    const url = item.url || (item.image_url && (item.image_url.url || item.image_url)) || data.url ||
                (typeof item === 'string' && /^https?:\/\//.test(item) ? item : null);
    if (b64) return { b64: String(b64).startsWith('data:') ? b64 : ('data:image/png;base64,' + b64) };
    if (url) return { url };
    throw new Error('No image found in response (unexpected format)');
}

// ============================================================
// TIMES OF DAY — one room, one picture, four lights
// The room's picture is sent back to the image model with "the same room, only the light
// changes": morning, day, evening, night. The variants live in IndexedDB like the picture
// itself; the room keeps only their keys (sub.timeImages). Which one is on screen is decided
// by code from the Scene Card's clock — no request when the time turns.
// ============================================================
const TOD_PARTS = ['morning', 'day', 'evening', 'night'];
const TOD_LIGHT = {
    morning: 'early morning, pale cool light and long soft shadows',
    day: 'midday, bright natural daylight',
    evening: 'sunset turning to dusk, warm orange light fading into blue',
    night: 'night, moonlight through the windows, cool blue shadows, deep darkness'
};
const TOD_PROMPT_DEFAULT = 'Keep this exact image: the same room, the same composition and camera angle, the same furniture, architecture, objects and art style. Change only the time of day and its lighting: {TIME}. Lamps, candles or a fire already in the room may glow when it is dark. No people, no text.';
function todPrompt(part) {
    const tpl = String((settings.images && settings.images.todPrompt) || '').trim() || TOD_PROMPT_DEFAULT;
    return tpl.split('{TIME}').join(TOD_LIGHT[part] || part);
}
// what time the room's own picture shows (from the light it was generated with; a picked file: day)
function roomBasePart(sub) { return partOfDay(sub && sub.imgTime) || 'day'; }
// the Scene Card's part of the day, as the map last read it
function roomPartNow() {
    if (mapState && TOD_PARTS.includes(mapState.todPin)) return mapState.todPin;   // chosen by hand (no Scene Card, or wanted so)
    if (mapState && mapState.lastPart) return mapState.lastPart;
    try { const n = sceneNow(); return n ? partOfDay(n.time) : ''; } catch (e) { return ''; }
}
// the picture the room should show now: its variant for this time of day, or the picture itself
/* ---- seasons (a separate add-on, off by default) ----
   "season": four pictures of the room in spring, summer, autumn and winter, shown in the daytime;
             morning, evening and night stay the shared ones above.
   "full":   every season also has its own morning, evening and night (made only by a button). */
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const SEASON_LOOK = {
    spring: 'spring — fresh green leaves and blossom outside, soft clear light',
    summer: 'summer — lush green foliage outside, warm air and bright light',
    autumn: 'autumn — red and golden leaves outside, a few fallen leaves, mellow light',
    winter: 'winter — snow outside and on the window ledges, frost on the glass, cold pale light'
};
const SEASON_PROMPT_DEFAULT = 'Keep this exact image: the same room, the same composition and camera angle, the same furniture, architecture, objects and art style. Change only the season — what is seen through the windows and its traces in the room: {SEASON}. Keep the time of day and the light as they are. No people, no text.';
function seasonMode() { const m = settings.images && settings.images.seasons; return m === 'season' || m === 'full' ? m : 'off'; }
function seasonPrompt(season) {
    const tpl = String((settings.images && settings.images.seasonPrompt) || '').trim() || SEASON_PROMPT_DEFAULT;
    return tpl.split('{SEASON}').join(SEASON_LOOK[season] || season);
}
// the time-of-day edit, in a season: "night, moonlight…, in winter — snow outside…"
function seasonTimePrompt(season, part) {
    const tpl = String((settings.images && settings.images.todPrompt) || '').trim() || TOD_PROMPT_DEFAULT;
    return tpl.split('{TIME}').join(`${TOD_LIGHT[part] || part}, in ${SEASON_LOOK[season] || season}`);
}
// the month of a Scene Card date, in English or Russian words or in numbers; a season named in it wins
const MONTH_WORDS = [[/\bjan|январ/, 1], [/\bfeb|феврал/, 2], [/\bmar(?!k)|март/, 3], [/\bapr|апрел/, 4], [/\bmay\b|\bмая\b|\bмай\b/, 5], [/\bjun|июн/, 6], [/\bjul|июл/, 7], [/\baug|август/, 8], [/\bsep|сентябр/, 9], [/\boct|октябр/, 10], [/\bnov|ноябр/, 11], [/\bdec|декабр/, 12]];
function seasonOfDate(dateText) {
    const d = String(dateText || '').toLowerCase().replace(/ё/g, 'е');
    if (!d.trim()) return '';
    if (/spring|весн/.test(d)) return 'spring';
    if (/summer|лет[оа]\b|летн/.test(d)) return 'summer';
    if (/autumn|\bfall\b|осен/.test(d)) return 'autumn';
    if (/winter|зим/.test(d)) return 'winter';
    let month = 0;
    for (const [re, n] of MONTH_WORDS) if (re.test(d)) { month = n; break; }
    if (!month) {
        let m = d.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
        if (m) month = +m[2];
        else if ((m = d.match(/\b(\d{1,2})[./](\d{1,2})[./](\d{2,4})\b/))) month = +m[2];
    }
    if (!(month >= 1 && month <= 12)) return '';
    const north = month <= 2 || month === 12 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn';
    if (!(settings.images && settings.images.southern)) return north;
    return { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[north];
}
function roomSeasonNow() {
    if (seasonMode() === 'off') return '';
    if (mapState && SEASONS.includes(mapState.seasonPin)) return mapState.seasonPin;
    try { const n = sceneNow(); return seasonOfDate(n && n.date); } catch (e) { return ''; }
}
// the picture the room should show now: its variant for this season and time of day, or the picture itself
function roomImageRef(sub) {
    if (!sub || !sub.image) return sub ? sub.image : null;
    const part = roomPartNow();
    const basePart = roomBasePart(sub);
    const mode = seasonMode();
    const season = roomSeasonNow();
    if (mode !== 'off' && season) {
        if (mode === 'full' && part && part !== basePart) {
            const st = sub.seasonTimes && sub.seasonTimes[season] && sub.seasonTimes[season][part];
            if (st) return st;
        }
        if ((!part || part === basePart) && sub.seasonImages && sub.seasonImages[season]) return sub.seasonImages[season];
    }
    const v = sub.timeImages && part && part !== basePart ? sub.timeImages[part] : null;
    return v || sub.image;
}
function dropSeasonImages(sub) {
    if (!sub) return;
    const refs = [];
    if (sub.seasonImages) refs.push(...Object.values(sub.seasonImages));
    if (sub.seasonTimes) Object.values(sub.seasonTimes).forEach(o => o && refs.push(...Object.values(o)));
    refs.forEach(ref => { if (String(ref).startsWith('idb:')) idbDel(String(ref).slice(4)); });
    delete sub.seasonImages; delete sub.seasonTimes; delete sub.seasonBgFiles;
}
function dropTimeImages(sub) {
    dropSeasonImages(sub);            // made from the same picture: they go with it
    if (!sub || !sub.timeImages) return;
    Object.values(sub.timeImages).forEach(ref => { if (String(ref).startsWith('idb:')) idbDel(String(ref).slice(4)); });
    delete sub.timeImages;
    delete sub.timeBgFiles;
}
/* (1.10.15) A picture a service only lends — a link that stops opening after a while (NagaAI keeps its
   pictures for a short time) — is taken home the moment it is drawn, so a room can be edited later
   (times of day, seasons). A room whose link has already gone is read from its copy in the
   backgrounds folder when there is one; otherwise it is said plainly that the picture must be drawn again. */
function blobToDataUrl(blob) {
    return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
}
async function keepImage(img) {
    if (!img || img.b64 || !img.url || !/^https?:/i.test(String(img.url))) return img;
    try {
        const r = await fetch(img.url);
        if (r.ok) { const b = await r.blob(); if (/^image\//i.test(b.type) || b.size > 2000) return { b64: await blobToDataUrl(b) }; }
    } catch (e) { /* this site does not let the page read it: the link is kept as it was */ }
    return img;
}
// the picture to send for editing: { src } — a data URL, or a link the service may still open — or { gone } / {}
async function editSource(sub, ref) {
    const d = await refToDataUrl(ref);
    if (d) return { src: d };
    let gone = false;
    if (/^https?:/i.test(String(ref))) {
        try {
            const r = await fetch(ref);
            if (r.ok) { const b = await r.blob(); if (/^image\//i.test(b.type) || b.size > 2000) return { src: await blobToDataUrl(b) }; }
            else if ([403, 404, 410].includes(r.status)) gone = true;
        } catch (e) { /* cannot be read from the page: the service may still open it */ }
    }
    if (sub && ref === sub.image && sub.bgFile) {
        try { const r = await fetch('/backgrounds/' + encodeURIComponent(sub.bgFile)); if (r.ok) return { src: await blobToDataUrl(await r.blob()) }; } catch (e) { /* not there */ }
    }
    if (gone) return { gone: true };
    return /^https?:/i.test(String(ref)) ? { src: String(ref) } : {};
}
async function refToDataUrl(ref) {
    if (!ref) return null;
    if (String(ref).startsWith('idb:')) return await idbGet(String(ref).slice(4));
    if (String(ref).startsWith('data:')) return ref;
    return null;   // a picture on another site: sent as its address where the service takes one
}
function dataUrlToBlob(dataUrl) {
    const m = String(dataUrl).match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
    if (!m) return null;
    const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: m[1] || 'image/png' });
}
// an image anywhere in an answer: data[0] (b64 or url), a chat message's images[], or a data URL / link in its text
function pickImageFrom(data) {
    const item = (data && Array.isArray(data.data) && data.data[0]) || null;
    if (item) {
        if (item.b64_json) return { b64: `data:${item.media_type || 'image/png'};base64,${item.b64_json}` };
        if (item.url) return { url: item.url };
    }
    const msg = data && data.choices && data.choices[0] && data.choices[0].message;
    if (msg) {
        const im = Array.isArray(msg.images) && msg.images[0];
        const u = im && (im.image_url ? (im.image_url.url || im.image_url) : im.url);
        if (u) return String(u).startsWith('data:') ? { b64: u } : { url: u };
        const parts = Array.isArray(msg.content) ? msg.content : [];
        const pi = parts.find(x => x && (x.type === 'image_url' || x.type === 'output_image' || x.image_url));
        const pu = pi && (pi.image_url ? (pi.image_url.url || pi.image_url) : pi.url);
        if (pu) return String(pu).startsWith('data:') ? { b64: pu } : { url: pu };
        const txt = typeof msg.content === 'string' ? msg.content : '';
        const d = txt.match(/data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+/);
        if (d) return { b64: d[0] };
        const l = txt.match(/https?:\/\/\S+\.(?:png|jpe?g|webp)(?:\?\S*)?/i);
        if (l) return { url: l[0].replace(/[)\]]+$/, '') };
    }
    return null;
}
/* One picture in, one picture out. OpenRouter: its image endpoint with the picture as an input
   reference. OpenAI-style services (api.navy and the like): /images/edits with the picture as a
   file; a service without it is asked through chat with the picture attached, the way Nano
   Banana takes it on most proxies. */
async function callImageEdit(src, prompt) {
    const cfg = imagesUse();
    if (!cfg.apiUrl || !cfg.model) throw new Error('Image API not configured');
    const base = cfg.apiUrl.replace(/\/$/, '');
    const auth = { 'Authorization': `Bearer ${(cfg.apiKey || '').trim()}` };
    const fail = async (resp) => { let d = ''; try { const j = await resp.json(); d = j?.error?.message || j?.message || ''; } catch (e) { } return new Error(`Image API ${resp.status} ${d}`.trim()); };
    const viaChat = async () => {
        const resp = await fetch(base + '/chat/completions', {
            method: 'POST',
            headers: Object.assign({ 'Content-Type': 'application/json' }, auth),
            body: JSON.stringify({ model: cfg.model, modalities: ['image', 'text'], messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: src } }, { type: 'text', text: prompt }] }] })
        });
        if (!resp.ok) throw await fail(resp);
        const got = pickImageFrom(await resp.json());
        if (!got) throw new Error('No image in the answer');
        return got;
    };
    if (detectImageMode() === 'openrouter') {
        const body = { model: cfg.model, prompt, n: 1, input_references: [{ type: 'image_url', image_url: { url: src } }] };
        const ar = aspectFromSize(cfg.size);
        if (ar) body.aspect_ratio = ar;
        const resp = await fetch(base + '/images', {
            method: 'POST',
            headers: Object.assign({ 'Content-Type': 'application/json', 'HTTP-Referer': (typeof location !== 'undefined' ? location.origin : 'https://sillytavern.app'), 'X-Title': 'SillyTavern RPG Map' }, auth),
            body: JSON.stringify(body)
        });
        if (resp.ok) { const got = pickImageFrom(await resp.json()); if (got) return got; }
        else if (![400, 404, 405, 422].includes(resp.status)) throw await fail(resp);
        return await viaChat();          // a model that only edits through chat
    }
    /* Three doors, tried in turn; a "this way is not supported here" answer moves on to the next,
       anything else (a key, the balance) stops at once:
       • /images/generations with the picture in "image_url" — api.navy's documented way to edit
         (a string or a list; an https address or a data: URL);
       • /images/edits with the picture as a file — OpenAI's own and its copies (NagaAI and others);
       • chat with the picture attached.
       (1.10.13) The order depends on the service. Most services quietly drop an unknown "image_url" on
       /images/generations and draw a brand-new picture — answered «200», so the room came back as some
       other room (NagaAI did exactly that). So only api.navy starts there; every other service starts
       with /images/edits, then chat; generations only on a service that has no /images/edits at all. */
    const errs = [];
    const moveOn = st => [400, 404, 405, 415, 422, 501].includes(st);
    const navy = /(^|\/\/|\.)api\.navy\b/i.test(base);
    let editsMissing = false;     // the service has no /images/edits at all
    const viaGenerations = async () => {
        const body = { model: cfg.model, prompt, image_url: src, response_format: 'b64_json' };
        if (cfg.size) body.size = cfg.size;
        const resp = await fetch(base + '/images/generations', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, auth), body: JSON.stringify(body) });
        if (resp.ok) { const got = pickImageFrom(await resp.json()); if (got) return got; errs.push('generations: no image'); return null; }
        const e = await fail(resp); if (!moveOn(resp.status)) throw e; errs.push('generations: ' + e.message); return null;
    };
    const viaEdits = async () => {
        let blob = String(src).startsWith('data:') ? dataUrlToBlob(src) : null;
        if (!blob && /^https?:/i.test(String(src))) { try { const r = await fetch(src); if (r.ok) blob = await r.blob(); } catch (e) { /* the address can not be read from here */ } }
        if (!blob) { errs.push('edits: the picture could not be read'); return null; }
        const fd = new FormData();
        fd.append('model', cfg.model);
        fd.append('prompt', prompt);
        fd.append('n', '1');
        if (cfg.size) fd.append('size', cfg.size);
        fd.append('image', blob, 'room.png');
        if (!imgNoB64.has(base)) fd.append('response_format', 'b64_json');
        let resp = await fetch(base + '/images/edits', { method: 'POST', headers: auth, body: fd });
        if (!resp.ok && [400, 422].includes(resp.status) && !imgNoB64.has(base)) {
            let txt = ''; try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
            if (/response_format/i.test(txt)) { imgNoB64.add(base); fd.delete('response_format'); resp = await fetch(base + '/images/edits', { method: 'POST', headers: auth, body: fd }); }
        }
        if (resp.ok) {
            const j = await resp.json();
            const got = pickImageFrom(j); if (got) return got;
            // a long job can answer «200» with the failure inside
            errs.push('edits: ' + ((j && j.error && (j.error.message || j.error)) || 'no image')); return null;
        }
        const e = await fail(resp); if (!moveOn(resp.status)) throw e; errs.push('edits: ' + e.message);
        if ([404, 405, 501].includes(resp.status)) editsMissing = true;
        return null;
    };
    if (navy) {
        const a = await viaGenerations(); if (a) return a;
        const b = await viaEdits(); if (b) return b;
    } else {
        const b = await viaEdits(); if (b) return b;
        try { return await viaChat(); }
        catch (e) { errs.push('chat: ' + ((e && e.message) || e)); }
        // generations with the picture only where there is no edits door at all: where edits exists, it would
        // just draw a new room and call it done
        if (editsMissing) { const a = await viaGenerations(); if (a) return a; }
        console.warn('[RPG Map] time of day — every way refused:', errs); throw new Error(errs.join(' · '));
    }
    try { return await viaChat(); }
    catch (e) { errs.push('chat: ' + ((e && e.message) || e)); console.warn('[RPG Map] time of day — every way refused:', errs); throw new Error(errs.join(' · ')); }
}
/* (1.10.16) The room's own picture (★) drawn again from another time of day — when the day came out worse than
   the night, say. Same prompt as every time of day; the other times stay as they are. */
function baseRedoFrom(sub) {
    const base = roomBasePart(sub), made = TOD_PARTS.filter(p => p !== base && sub.timeImages && sub.timeImages[p]);
    if (!made.length) return '';
    const pin = mapState && mapState.todPin, now = roomPartNow();
    return made.includes(pin) ? pin : made.includes(now) ? now : made[0];
}
async function remakeBaseImage(sub, fromPart) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    const ref = sub && sub.timeImages && sub.timeImages[fromPart];
    if (!ref) return;
    const myChat = getContext().chatId, baseRef = sub.image, part = roomBasePart(sub);
    const es = await editSource(sub, ref);
    if (!es.src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
    try {
        const img = await keepImage(await callImageEdit(es.src, todPrompt(part)));
        if (!ownsChat(myChat) || sub.image !== baseRef) return;
        if (img.b64) {
            const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            await idbSet(key, img.b64);
            if (sub.imageKey) idbDel(sub.imageKey);
            sub.imageKey = key; sub.image = 'idb:' + key;
        } else if (img.url) {
            if (sub.imageKey) { idbDel(sub.imageKey); sub.imageKey = null; }
            sub.image = img.url;
        } else return;
        if (cfg.saveToBgFolder) {
            try {
                const safe = String(sub.name || 'room').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'room';
                sub.bgFile = await uploadBgToST(img.b64 || img.url, `rpg_${safe}_${Math.random().toString(36).slice(2, 6)}.png`);
            } catch (e) { console.warn('[RPG Map] room picture: folder copy failed', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
        }
        saveMapState();
        toastr.success(t('tod_done'));
        if (mapState.activeSubloc === sub) applyRoomBackground(sub);
    } catch (e) {
        console.warn('[RPG Map] room picture from', fromPart, e);
        toastr.error(t('tod_fail', { part: t('tod_' + part), err: describeAiError(e) }));
    }
}
async function makeTimeImages(sub, onStep, only = null, redo = false) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    if (!sub || !sub.image) return;
    const myChat = getContext().chatId;
    const es = await editSource(sub, sub.image);
    const src = es.src;
    if (!src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
    const baseRef = sub.image;
    const basePart = roomBasePart(sub);
    let made = 0;
    /* Each time of day is kept the moment it is made: if the third one fails, the first two stay,
       and the button makes only what is still missing. One time can be made again on its own. */
    for (const part of (only || TOD_PARTS)) {
        if (part === basePart) continue;
        if (!redo && sub.timeImages && sub.timeImages[part]) continue;
        if (onStep) onStep(part);
        try {
            const img = await keepImage(await callImageEdit(src, todPrompt(part)));
            if (!ownsChat(myChat) || sub.image !== baseRef) return;     // chat changed, or the picture itself was replaced
            let ref = null;
            if (img.b64) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, img.b64); ref = 'idb:' + key; }
            else if (img.url) ref = img.url;
            if (!ref) continue;
            const old = sub.timeImages && sub.timeImages[part];
            if (old && String(old).startsWith('idb:')) idbDel(String(old).slice(4));   // a remade one replaces the old
            sub.timeImages = Object.assign({}, sub.timeImages || {}, { [part]: ref });
            // the backgrounds folder too, when the picture itself goes there
            if (cfg.saveToBgFolder) {
                try {
                    const safe = String(sub.name || 'room').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'room';
                    const file = await uploadBgToST(img.b64 || img.url, `rpg_${safe}_${part}_${Math.random().toString(36).slice(2, 6)}.png`);
                    sub.timeBgFiles = Object.assign({}, sub.timeBgFiles || {}, { [part]: file });
                } catch (e) { console.warn('[RPG Map] time of day: folder copy failed', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
            }
            saveMapState();
            made++;
        } catch (e) {
            console.warn('[RPG Map] time of day', part, e);
            toastr.error(t('tod_fail', { part: t('tod_' + part), err: describeAiError(e) }));
            break;
        }
    }
    if (made) {
        toastr.success(t('tod_done'));
        if (mapState.activeSubloc === sub) applyRoomBackground(sub);
    }
}
// keeps one made variant: IndexedDB (or its address), and the backgrounds folder when that is on
async function storeVariant(img, sub, tag, oldRef) {
    let ref = null, file = null;
    if (img.b64) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, img.b64); ref = 'idb:' + key; }
    else if (img.url) ref = img.url;
    if (!ref) return null;
    if (oldRef && String(oldRef).startsWith('idb:')) idbDel(String(oldRef).slice(4));
    if (settings.images.saveToBgFolder) {
        try {
            const safe = String(sub.name || 'room').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'room';
            file = await uploadBgToST(img.b64 || img.url, `rpg_${safe}_${tag}_${Math.random().toString(36).slice(2, 6)}.png`);
        } catch (e) { console.warn('[RPG Map] folder copy failed', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
    }
    return { ref, file };
}
/* Seasons in the daytime: made from the room's own picture, one request each, each kept the moment
   it is made. "full": a season's morning, evening or night — for one time of day across the four
   seasons ("all seasons for the night"), each from that season's picture if it has one. */
async function makeSeasonImages(sub, onStep, only = null, redo = false) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    if (!sub || !sub.image) return;
    const myChat = getContext().chatId;
    const es = await editSource(sub, sub.image);
    const src = es.src;
    if (!src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
    const baseRef = sub.image;
    let made = 0;
    for (const season of (only || SEASONS)) {
        if (!redo && sub.seasonImages && sub.seasonImages[season]) continue;
        if (onStep) onStep(season);
        try {
            const img = await keepImage(await callImageEdit(src, seasonPrompt(season)));
            if (!ownsChat(myChat) || sub.image !== baseRef) return;
            const got = await storeVariant(img, sub, season, sub.seasonImages && sub.seasonImages[season]);
            if (!got) continue;
            sub.seasonImages = Object.assign({}, sub.seasonImages || {}, { [season]: got.ref });
            if (got.file) sub.seasonBgFiles = Object.assign({}, sub.seasonBgFiles || {}, { [season]: got.file });
            saveMapState();
            made++;
        } catch (e) {
            console.warn('[RPG Map] season', season, e);
            toastr.error(t('tod_fail', { part: t('sea_' + season), err: describeAiError(e) }));
            break;
        }
    }
    if (made) { toastr.success(t('sea_done')); if (mapState.activeSubloc === sub) applyRoomBackground(sub); }
}
async function makeSeasonTimes(sub, part, onStep, only = null, redo = false) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    if (!sub || !sub.image || !TOD_PARTS.includes(part) || part === roomBasePart(sub)) return;
    const myChat = getContext().chatId;
    const baseRef = sub.image;
    let made = 0;
    for (const season of (only || SEASONS)) {
        if (!redo && sub.seasonTimes && sub.seasonTimes[season] && sub.seasonTimes[season][part]) continue;
        if (onStep) onStep(season);
        // from the season's own picture when it has one (its snow, its leaves), else from the room's picture
        const fromRef = (sub.seasonImages && sub.seasonImages[season]) || sub.image;
        const es = await editSource(sub, fromRef);
        const src = es.src;
        if (!src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
        try {
            const prompt = sub.seasonImages && sub.seasonImages[season] ? todPrompt(part) : seasonTimePrompt(season, part);
            const img = await keepImage(await callImageEdit(src, prompt));
            if (!ownsChat(myChat) || sub.image !== baseRef) return;
            const old = sub.seasonTimes && sub.seasonTimes[season] && sub.seasonTimes[season][part];
            const got = await storeVariant(img, sub, `${season}_${part}`, old);
            if (!got) continue;
            const st = Object.assign({}, sub.seasonTimes || {});
            st[season] = Object.assign({}, st[season] || {}, { [part]: got.ref });
            sub.seasonTimes = st;
            if (got.file) { const bf = Object.assign({}, sub.seasonBgFiles || {}); bf[`${season}_${part}`] = got.file; sub.seasonBgFiles = bf; }
            saveMapState();
            made++;
        } catch (e) {
            console.warn('[RPG Map] season time', season, part, e);
            toastr.error(t('tod_fail', { part: `${t('sea_' + season)} · ${t('tod_' + part)}`, err: describeAiError(e) }));
            break;
        }
    }
    if (made) { toastr.success(t('sea_done')); if (mapState.activeSubloc === sub) applyRoomBackground(sub); }
}
// the clock turned: the room on screen shows its picture for the new time (no request)
function refreshTimeOfDayBg() {
    const sub = mapState && mapState.activeSubloc;
    if (sub && (sub.timeImages || sub.seasonImages || sub.seasonTimes) && settings.images.syncBackground) applyRoomBackground(sub);
}

// ============================================================
// BACKGROUND STYLE PRESETS
// One global {STYLE} line meant editing it by hand every time the story changed
// era. Now: a named list, a choice per chat, and optionally a default per
// character. Resolution order: this chat's choice → the character's default →
// the global field. The prompts stay in English because image models read it best.
// ============================================================
const STYLE_SEEDS = [
    { id: 'modern_anime', name: 'Modern anime', style: 'modern anime setting, clean semi-realistic detail, neon and natural light' },
    { id: 'victorian', name: 'Victorian England', style: '19th-century Victorian England, gaslight and candlelight, dark wood panelling, brocade and brass, anime visual novel background, painterly semi-realistic detail' },
    { id: 'fantasy', name: 'Medieval fantasy', style: 'high fantasy medieval world, weathered stone and timber, torchlight and hearth fire, painterly anime background art, rich detail' },
    { id: 'pastel', name: 'Pastel cartoon', style: 'bright pastel cartoon world, soft rounded shapes, cheerful saturated colours, clean flat animation background, storybook charm' },
    { id: 'cyberpunk', name: 'Cyberpunk city', style: 'near-future cyberpunk city, rain-slick streets, neon and holographic signs, dense urban detail, cinematic anime background' },
    { id: 'edo', name: 'Feudal Japan', style: 'Edo-period Japan, wooden architecture, paper lanterns, tatami and shoji, ukiyo-e inspired palette, detailed anime background' },
];

function normalizeStylePresets() {
    const img = settings.images;
    if (!Array.isArray(img.stylePresets)) {
        img.stylePresets = cloneState(STYLE_SEEDS);
        // someone who already tuned the global line by hand keeps it as a preset too
        const own = String(img.style || '').trim();
        if (own && !STYLE_SEEDS.some(p => p.style === own)) {
            img.stylePresets.unshift({ id: 'own_' + Date.now().toString(36), name: settings.language === 'ru' ? 'Мой стиль' : 'My style', style: own });
        }
    }
    img.stylePresets = img.stylePresets.filter(p => p && p.id && typeof p.style === 'string');
    if (!img.charStyle || typeof img.charStyle !== 'object') img.charStyle = {};
}
function stylePresetById(id) { return id ? (settings.images.stylePresets || []).find(p => p.id === id) || null : null; }

// The character whose default applies. Group chats have no single owner, so they
// only ever use their own choice or the global line.
function styleCharAvatar() {
    try {
        const ctx = getContext();
        if (isGroupChat() && selected_group) return null;
        return characters[ctx.characterId]?.avatar || null;
    } catch (e) { return null; }
}
function activeStyleId() {
    if (mapState.imgStyleSet) return stylePresetById(mapState.imgStyleId) ? mapState.imgStyleId : '';
    const av = styleCharAvatar();
    const id = av ? settings.images.charStyle[av] : '';
    return stylePresetById(id) ? id : '';
}
function effectiveImgStyle() {
    const p = stylePresetById(activeStyleId());
    return p ? p.style : (settings.images.style || '');
}
function effectiveImgStyleName() {
    const p = stylePresetById(activeStyleId());
    return p ? p.name : t('style_global');
}

function chooseChatStyle(id) {
    mapState.imgStyleSet = true;
    mapState.imgStyleId = stylePresetById(id) ? id : '';
    saveMapState();
    // a character that already has a default follows the new choice, so the tick
    // keeps meaning "this character's chats look like this one"
    const av = styleCharAvatar();
    if (av && Object.prototype.hasOwnProperty.call(settings.images.charStyle, av)) {
        settings.images.charStyle[av] = mapState.imgStyleId;
        saveSettings();
    }
    refreshStyleUI();
}

function readCardForStyle() {
    const ctx = getContext();
    const pick = ch => ch ? [ch.name, ch.description, ch.scenario].filter(Boolean).join('\n') : '';
    let text = '';
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(gr => gr.id === selected_group);
        (g?.members || []).forEach(m => { text += pick(characters.find(c => c.avatar === m || c.name === m)) + '\n\n'; });
    } else {
        text = pick(characters[ctx.characterId]);
    }
    if (settings.scanLore && ctx.worldInfo) text += '\n' + JSON.stringify(ctx.worldInfo);
    return text.slice(0, 6000);
}

async function suggestStyleFromCard() {
    const card = readCardForStyle();
    if (!card.trim()) { toastr.warning(t('style_auto_fail', { err: 'no character card' })); return; }
    const myChat = getContext().chatId;
    const btn = $('#rpg-style-auto');
    const prev = btn.html();
    btn.prop('disabled', true).html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('style_auto_busy'))}`);
    try {
        const sys = `You choose the visual setting style for background art in a roleplay. Read the character card and decide the era, place, genre and mood of the world it lives in.
Output strictly JSON: { "name": "2-4 word name for the style", "style": "one line, 12-30 words, ENGLISH, comma-separated: era and place, architecture and materials, typical light sources, art style" }
The style describes environments only — no people, no character names, no franchise or artist names. If the card is set in the present day, say so; do not invent a historical era.`;
        const r = await callAIShaped(sys, `Character card:\n${card}`, x => (x && x.style && !isJunkText(x.style)) ? x : null, 'style');
        if (!r) throw new Error('empty answer');
        if (!ownsChat(myChat)) return;
        const preset = { id: 'st_' + Date.now().toString(36), name: String(r.name || primaryCharName()).trim().slice(0, 40), style: String(r.style).trim() };
        settings.images.stylePresets.push(preset);
        saveSettings();
        chooseChatStyle(preset.id);
        toastr.success(t('style_auto_done', { name: preset.name }));
    } catch (e) {
        toastr.error(t('style_auto_fail', { err: e?.message || e }));
    } finally {
        btn.prop('disabled', false).html(prev);
    }
}

function styleSettingsHtml() {
    return `
                <label for="rpg-style-chat">${t('style_chat')}</label>
                <select id="rpg-style-chat" class="text_pole"></select>
                <label for="rpg-style-text">${t('style_text')}</label>
                <textarea id="rpg-style-text" class="text_pole" rows="3"></textarea>
                <label class="checkbox_label"><input type="checkbox" id="rpg-style-char"> <span>${t('style_char')}</span></label>
                <div class="rpg-btnrow">
                    <button type="button" class="menu_button" id="rpg-style-new"><i class="fa-solid fa-plus"></i> ${t('style_new')}</button>
                    <button type="button" class="menu_button" id="rpg-style-del"><i class="fa-solid fa-trash"></i> ${t('style_del')}</button>
                    <button type="button" class="menu_button" id="rpg-style-auto"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('style_auto')}</button>
                </div>`;
}

function refreshStyleUI() {
    const sel = $('#rpg-style-chat');
    if (!sel.length) return;
    const cur = activeStyleId();
    const opts = [`<option value="">${escapeHtml(t('style_default_opt'))}</option>`]
        .concat((settings.images.stylePresets || []).map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`));
    sel.html(opts.join('')).val(cur);
    const p = stylePresetById(cur);
    $('#rpg-style-text').val(p ? p.style : '').prop('disabled', !p);
    $('#rpg-style-del').prop('disabled', !p);
    const av = styleCharAvatar();
    $('#rpg-style-char').prop('disabled', !av)
        .prop('checked', !!av && Object.prototype.hasOwnProperty.call(settings.images.charStyle, av));
    $('#rpg-room-style-name').text(t('style_in_use', { name: effectiveImgStyleName() }));
}

function bindStyleUI() {
    $('#rpg-style-chat').on('change', function () { chooseChatStyle(String($(this).val() || '')); });
    $('#rpg-style-text').on('change', function () {
        const p = stylePresetById(activeStyleId());
        if (!p) return;
        p.style = String($(this).val() || '').trim();
        saveSettings();
    });
    $('#rpg-style-char').on('change', function () {
        const av = styleCharAvatar();
        if (!av) return;
        if (this.checked) settings.images.charStyle[av] = activeStyleId();
        else delete settings.images.charStyle[av];
        saveSettings();
        refreshStyleUI();
    });
    $('#rpg-style-new').on('click', () => {
        const name = (window.prompt(t('style_new_name'), '') || '').trim();
        if (!name) return;
        const preset = { id: 'st_' + Date.now().toString(36), name: name.slice(0, 40), style: effectiveImgStyle() };
        settings.images.stylePresets.push(preset);
        saveSettings();
        chooseChatStyle(preset.id);
        $('#rpg-style-text').trigger('focus');
    });
    $('#rpg-style-del').on('click', () => {
        const p = stylePresetById(activeStyleId());
        if (!p || !window.confirm(t('style_del_confirm', { name: p.name }))) return;
        settings.images.stylePresets = settings.images.stylePresets.filter(x => x.id !== p.id);
        // characters pointing at it fall back to the global line; chats do the same on read
        for (const av of Object.keys(settings.images.charStyle)) if (settings.images.charStyle[av] === p.id) delete settings.images.charStyle[av];
        saveSettings();
        chooseChatStyle('');
    });
    $('#rpg-style-auto').on('click', suggestStyleFromCard);
    refreshStyleUI();
}

// Two-step: (1) condense name+desc into a short English scene phrase → {ROOM};
// (2) assemble the user's template and call the image model.
async function generateRoomImage(sub, blockName, locName, timeVal, weatherVal) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    const myChat = getContext().chatId;

    toastr.info(t('toast_img_generating'));
    try {
        // step 1 — scene phrase, ALWAYS in English (image models prefer it)
        let scene = sub.name;
        try {
            const r = await callAI(
                `You convert an RPG room into a concise ENGLISH scene phrase for an image generator.
Output strictly JSON: { "scene": "..." } — a short English phrase (4-12 words) describing ONLY the empty environment (no people, no characters), capturing the key visual features.`,
                `Room name: ${sub.name}\nDescription: ${sub.desc || ''}`
            );
            // Without this check a junk answer went straight into the image prompt:
            // "detailed digital painting of -1", which is exactly the sort of picture
            // that has nothing to do with the room.
            if (r && r.scene && !isJunkText(r.scene)) scene = String(r.scene).trim();
            else if (r) console.warn('[RPG Map] scene phrase rejected, using the room name:', JSON.stringify(r));
        } catch (e) { /* fall back to the raw name */ }

        // step 2 — build the prompt from the editable template
        const prompt = String(cfg.template || '')
            .split('{ROOM}').join(scene)
            .split('{STYLE}').join(effectiveImgStyle())
            .split('{TIME}').join(timeVal || cfg.timeOfDay || '')
            .split('{WEATHER}').join(weatherVal || cfg.weather || '')
            .split('{SIZE}').join(cfg.size || '1024x576');

        const img = await keepImage(await callImageAI(prompt));
        if (!ownsChat(myChat)) return;   // chat changed during the request

        // the times of day were made from the old picture: they go with it
        dropTimeImages(sub);
        // store lightly — never base64 inside mapState
        if (img.url) {
            if (sub.imageKey) { idbDel(sub.imageKey); sub.imageKey = null; }
            sub.image = img.url;
        } else if (img.b64) {
            const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            await idbSet(key, img.b64);
            if (sub.imageKey) idbDel(sub.imageKey);
            sub.imageKey = key;
            sub.image = 'idb:' + key;
        }
        sub.imgTime = timeVal || cfg.timeOfDay;
        sub.imgWeather = weatherVal || cfg.weather;

        // (experimental) also drop it into ST's backgrounds folder so it can be
        // used as a native background via /bg
        if (cfg.saveToBgFolder) {
            try {
                let dataUrl = img.b64 || img.url;
                if (dataUrl) {
                    // meaningful, varied name from the AI scene phrase (fallback to room name)
                    const basis = (scene && scene !== sub.name) ? scene : sub.name;
                    let safe = String(basis).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'room';
                    const fname = `rpg_${safe}_${Math.random().toString(36).slice(2, 6)}.png`;
                    const returned = await uploadBgToST(dataUrl, fname);
                    sub.bgFile = returned;
                    toastr.success(t('toast_bg_uploaded'));
                }
            } catch (e) { console.warn('bg folder save failed:', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
        }

        saveMapState();
        selectSublocation(sub, mapState.activeMapIndex, locName, blockName);
        toastr.success(t('toast_img_done'));
    } catch (e) { console.error('Image gen error:', e); toastr.error(t('toast_img_fail') + ' — ' + describeAiError(e)); }
}

function removeRoomImage(sub, blockIndex, locName, blockName) {
    dropTimeImages(sub);
    if (sub.imageKey) idbDel(sub.imageKey);
    sub.image = null;
    sub.imageKey = null;
    saveMapState();
    selectSublocation(sub, blockIndex, locName, blockName);
}

// Let the user pick ANY local image file as the room's picture. Stored in
// IndexedDB (never inside mapState) so saves stay small; used both as the note
// photo and as the travel background.
function chooseRoomImageFile(sub, blockIndex, locName, blockName) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const dataUrl = ev.target.result;
                const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                await idbSet(key, dataUrl);
                if (sub.imageKey) idbDel(sub.imageKey);
                dropTimeImages(sub);
                sub.imageKey = key;
                sub.image = 'idb:' + key;
                delete sub.imgTime;           // a picked file is taken as daytime
                saveMapState();
                selectSublocation(sub, blockIndex, locName, blockName);
                if (mapState.activeSubloc && mapState.activeSubloc.name === sub.name) applyRoomBackground(sub);
                toastr.success(t('toast_img_done'));
            } catch (err) { console.error('Pick image error:', err); toastr.error(t('toast_img_fail')); }
        };
        reader.readAsDataURL(file);
    };
    input.click();
}

// A picture of your own for one time of day or one season of a room: kept in IndexedDB like a
// generated one, in the same place (sub.timeImages / sub.seasonImages), so it is shown and removed the same way.
function chooseVariantFile(sub, kind, key, done) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const dataUrl = String(ev.target.result || '');
                if (!/^data:image\/(png|jpeg|webp|gif);/i.test(dataUrl)) return;
                const id = (kind === 'season' ? 'sea_' : 'tod_') + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                await idbSet(id, dataUrl);
                const field = kind === 'season' ? 'seasonImages' : 'timeImages';
                const old = sub[field] && sub[field][key];
                if (old && String(old).startsWith('idb:')) idbDel(String(old).slice(4));
                sub[field] = Object.assign({}, sub[field] || {}, { [key]: 'idb:' + id });
                saveMapState();
                toastr.success(t('toast_img_done'));
            } catch (err) { console.error('[RPG Map] own picture', err); toastr.error(t('toast_img_fail')); }
            if (done) done();
        };
        reader.readAsDataURL(file);
    };
    input.click();
}

// Resolve a stored image reference to a usable <img> src (URL or IndexedDB).
function applyRoomImageSrc(sub) {
    const imgEl = document.getElementById('rpg-room-photo-img');
    if (!imgEl || !sub.image) return;
    // only a picture or a web address: a map file could carry anything here (a javascript: link)
    const setSrc = (src) => { if (src && /^(https?:|data:image\/|blob:)/i.test(String(src))) { imgEl.src = src; imgEl.onclick = () => window.open(src, '_blank', 'noopener'); } };
    const ref = roomImageRef(sub);     // the room at this time of day, if it has one
    if (String(ref).startsWith('idb:')) {
        idbGet(String(ref).slice(4)).then(setSrc).catch(() => {});
    } else {
        setSrc(ref);
    }
}

/* (1.10.18) one time of day or one season deleted on its own (before: only all of them at once).
   A season takes with it the times of day that were made from it. */
function dropOneVariant(sub, kind, key) {
    const del = ref => { if (ref && String(ref).startsWith('idb:')) idbDel(String(ref).slice(4)); };
    if (kind === 'season') {
        del(sub.seasonImages && sub.seasonImages[key]);
        if (sub.seasonImages) { delete sub.seasonImages[key]; if (!Object.keys(sub.seasonImages).length) delete sub.seasonImages; }
        if (sub.seasonBgFiles) { delete sub.seasonBgFiles[key]; if (!Object.keys(sub.seasonBgFiles).length) delete sub.seasonBgFiles; }
        if (sub.seasonTimes && sub.seasonTimes[key]) { Object.values(sub.seasonTimes[key]).forEach(del); delete sub.seasonTimes[key]; if (!Object.keys(sub.seasonTimes).length) delete sub.seasonTimes; }
        if (mapState.seasonPin === key) mapState.seasonPin = '';
    } else {
        del(sub.timeImages && sub.timeImages[key]);
        if (sub.timeImages) { delete sub.timeImages[key]; if (!Object.keys(sub.timeImages).length) delete sub.timeImages; }
        if (sub.timeBgFiles) { delete sub.timeBgFiles[key]; if (!Object.keys(sub.timeBgFiles).length) delete sub.timeBgFiles; }
        if (mapState.todPin === key) mapState.todPin = '';
    }
    saveMapState();
}
// the small pictures on the strips: from the store or the address, only real pictures
function loadTileThumbs(root) {
    root.querySelectorAll('.rpg-tile-pic[data-ref]').forEach(async el => {
        const ref = el.getAttribute('data-ref');
        if (!ref) return;
        let src = null;
        try { src = String(ref).startsWith('idb:') ? await idbGet(String(ref).slice(4)) : ref; } catch (e) { src = null; }
        if (!src || !/^(data:image\/(png|jpe?g|webp|gif);|https?:\/\/)/i.test(String(src)) || !el.isConnected) return;
        el.style.backgroundImage = `url("${String(src).replace(/["\\\n\r]/g, '')}")`;
        el.classList.add('on');
    });
}
function closeTileMenu() {
    document.querySelectorAll('.rpg-tile-menu').forEach(m => m.remove());
    document.removeEventListener('pointerdown', tileMenuOutside, true);
    document.removeEventListener('keydown', tileMenuKey, true);
}
function tileMenuOutside(e) { if (!e.target.closest('.rpg-tile-menu, .rpg-tile-more')) closeTileMenu(); }
function tileMenuKey(e) {
    const m = document.querySelector('.rpg-tile-menu');
    if (!m) return;
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); const back = m.parentElement && m.parentElement.querySelector('.rpg-tile-more'); closeTileMenu(); if (back) back.focus(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [...m.querySelectorAll('[role="menuitem"]')]; const i = items.indexOf(document.activeElement);
        const n = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]; if (n) n.focus();
    }
}
function openTileMenu(btn, sub, blockIndex, locName, blockName) {
    const wasOpen = btn.parentElement.querySelector('.rpg-tile-menu');
    closeTileMenu();
    if (wasOpen) return;
    const imgOn = settings.images.enabled;
    const part = btn.getAttribute('data-part'), season = btn.getAttribute('data-season');
    const isSea = SEASONS.includes(season);
    if (!isSea && !TOD_PARTS.includes(part)) return;
    const key = isSea ? season : part;
    const base = !isSea && part === roomBasePart(sub);
    const has = isSea ? !!(sub.seasonImages && sub.seasonImages[season]) : (base || !!(sub.timeImages && sub.timeImages[part]));
    const pinned = isSea ? mapState.seasonPin === season : mapState.todPin === part;
    const name = t((isSea ? 'sea_' : 'tod_') + key);
    const items = [];
    if (has) items.push(pinned ? ['follow', 'fa-rotate-left', t('m_follow')] : ['show', 'fa-eye', t('m_show')]);
    if (base) {
        const from = imgOn ? baseRedoFrom(sub) : '';
        if (from) items.push(['base', 'fa-rotate', t('tod_base_redo', { part: name, from: t('tod_' + from) }), from]);
        items.push(['roomfile', 'fa-folder-open', t('m_room_file')]);
    } else {
        if (imgOn) items.push(has ? ['redo', 'fa-rotate', t('m_redo')] : ['make', 'fa-wand-magic-sparkles', t('m_make')]);
        items.push(['file', 'fa-folder-open', t('m_file')]);
        if (has) items.push(['del', 'fa-trash', t('m_del'), '', 'danger']);
    }
    const menu = document.createElement('div');
    menu.className = 'rpg-tile-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', name);
    menu.innerHTML = items.map(([act, icon, label, from, cls]) => `<button type="button" role="menuitem" class="rpg-tile-mi${cls ? ' ' + cls : ''}" data-act="${act}"${from ? ` data-from="${from}"` : ''}><i class="fa-solid ${icon}" aria-hidden="true"></i> ${escapeHtml(label)}</button>`).join('');
    btn.parentElement.appendChild(menu);
    // keep it inside the card
    const card = btn.closest('.rpg-info-scroll') || btn.closest('#rpg-map-info-content');
    if (card) { const r = menu.getBoundingClientRect(), c = card.getBoundingClientRect(); if (r.right > c.right - 4) menu.classList.add('to-left'); }
    const again = () => { if (ownsChat(getContext().chatId)) { selectSublocation(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) applyRoomBackground(sub); } };
    menu.addEventListener('click', async e => {
        const it = e.target.closest('[data-act]');
        if (!it) return;
        e.stopPropagation();
        const act = it.dataset.act;
        closeTileMenu();
        const tileEl = btn.closest('.rpg-tile');
        const busy = () => tileEl && tileEl.classList.add('busy');
        if (act === 'show') { if (isSea) mapState.seasonPin = season; else mapState.todPin = part; saveMapState(); again(); }
        else if (act === 'follow') { if (isSea) mapState.seasonPin = ''; else mapState.todPin = ''; saveMapState(); again(); }
        else if (act === 'base') { busy(); try { await remakeBaseImage(sub, it.dataset.from); } finally { again(); } }
        else if (act === 'roomfile') chooseRoomImageFile(sub, blockIndex, locName, blockName);
        else if (act === 'file') chooseVariantFile(sub, isSea ? 'season' : 'time', key, again);
        else if (act === 'make' || act === 'redo') { busy(); try { if (isSea) await makeSeasonImages(sub, null, [season], act === 'redo'); else await makeTimeImages(sub, null, [part], act === 'redo'); } finally { again(); } }
        else if (act === 'del') { dropOneVariant(sub, isSea ? 'season' : 'time', key); toastr.info(t('m_deleted', { name })); again(); }
    });
    setTimeout(() => { document.addEventListener('pointerdown', tileMenuOutside, true); document.addEventListener('keydown', tileMenuKey, true); }, 0);
    const first = menu.querySelector('[role="menuitem"]'); if (first) first.focus({ preventScroll: true });
}

function buildImageControls(sub) {
    const imgOn = settings.images.enabled;
    const bgOn = settings.images.syncBackground;
    if (!imgOn && !bgOn) return '';

    let inner = '';
    if (imgOn) {
        const cur = { time: sub.imgTime || settings.images.timeOfDay, weather: sub.imgWeather || settings.images.weather };
        const lang = settings.language === 'ru' ? 'ru' : 'en';
        const opts = (list, labels, selected, empty) => {
            const all = list.includes(selected) ? list : [selected, ...list];
            return all.map(v => {
                const i = list.indexOf(v);
                const label = !v ? empty : (i >= 0 && labels[lang][i]) ? labels[lang][i] : v;
                return `<option value="${escapeHtml(v || '')}" title="${escapeHtml(v || '')}" ${v === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
            }).join('');
        };
        inner += `
            <div class="rpg-img-tw">
                <select id="rpg-room-img-time" class="rpg-room-prompt" title="${t('img_time')}" aria-label="${escapeHtml(t('img_time'))}">${opts(IMG_TIME_PRESETS, IMG_TIME_LABELS, cur.time, t('img_time'))}</select>
                <select id="rpg-room-img-weather" class="rpg-room-prompt" title="${t('img_weather')}" aria-label="${escapeHtml(t('img_weather'))}">${opts(IMG_WEATHER_PRESETS, IMG_WEATHER_LABELS, cur.weather, t('img_weather'))}</select>
            </div>`;
    }
    /* (1.10.18) one quiet row for the picture itself: draw, from a file, remove */
    inner += `<div class="rpg-quiet-row">`
        + (imgOn ? `<button class="rpg-quiet-btn" id="rpg-gen-image"><i class="fa-solid fa-image"></i> ${sub.image ? t('btn_regen_image') : t('btn_gen_image')}</button>` : '')
        + `<button class="rpg-quiet-btn" id="rpg-pick-image"><i class="fa-solid fa-folder-open"></i> ${t('btn_pick_image')}</button>`
        + (sub.image ? `<button class="rpg-quiet-btn danger" id="rpg-remove-image"><i class="fa-solid fa-trash"></i> ${t('btn_remove_image')}</button>` : '')
        + `</div>`;
    if (imgOn) inner += `<div class="rpg-room-style-name" id="rpg-room-style-name">${escapeHtml(t('style_in_use', { name: effectiveImgStyleName() }))}</div>`;
    /* (1.10.18) THE STRIPS: the times of day (and the seasons) as small pictures. A click shows one (again:
       back to the Scene Card); a missing one is made. «⋯» on each: show, make again, your own file, delete
       only this one — and for the room's own picture, draw it again from another time. */
    const tile = (o) => `<span class="rpg-tod-item rpg-tile${o.has ? ' has' : ''}${o.now ? ' now' : ''}${o.pin ? ' pinned' : ''}">`
        + `<button type="button" class="rpg-tod-chip rpg-tile-btn${o.sea ? ' rpg-sea-chip' : ''}${o.has ? ' has' : ''}${o.now ? ' now' : ''}${o.pin ? ' pinned' : ''}" ${o.attr} title="${escapeHtml(o.tip)}" aria-label="${escapeHtml(o.label + ' — ' + o.tip)}">`
        + `<span class="rpg-tile-pic" data-ref="${o.has ? escapeHtml(o.ref || '') : ''}">${o.has ? '' : '<i class="fa-solid fa-plus" aria-hidden="true"></i>'}</span>`
        + `<span class="rpg-tile-lab">${o.pin ? '<i class="fa-solid fa-thumbtack rpg-tod-pinico" aria-hidden="true"></i> ' : ''}${escapeHtml(o.label)}${o.base ? ' ★' : ''}</span></button>`
        + `<button type="button" class="rpg-tile-more" ${o.attr} title="${escapeHtml(t('tile_more', { name: o.label }))}" aria-label="${escapeHtml(t('tile_more', { name: o.label }))}" aria-haspopup="menu"><i class="fa-solid fa-ellipsis" aria-hidden="true"></i></button></span>`;
    if (sub.image) {
        const basePart = roomBasePart(sub);
        const now = roomPartNow();
        const pin = TOD_PARTS.includes(mapState.todPin) ? mapState.todPin : '';
        const tiles = TOD_PARTS.map(p => {
            const has = p === basePart || !!(sub.timeImages && sub.timeImages[p]);
            const tip = !has ? (imgOn ? t('tod_make_one') : t('tod_own_one')) : p === pin ? t('tod_pinned') : t('tod_pin');
            return tile({ has, now: p === now, pin: p === pin, base: p === basePart, label: t('tod_' + p), tip, attr: `data-part="${p}"`, ref: p === basePart ? sub.image : (sub.timeImages && sub.timeImages[p]) });
        }).join('');
        const missing = TOD_PARTS.some(p => p !== basePart && !(sub.timeImages && sub.timeImages[p]));
        const acts = (missing && imgOn ? `<button type="button" class="rpg-strip-act" id="rpg-tod-make"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('strip_make_missing')}</button>` : '')
            + (sub.timeImages && Object.keys(sub.timeImages).length ? `<button type="button" class="rpg-strip-act danger" id="rpg-tod-remove" title="${escapeHtml(t('tod_remove'))}"><i class="fa-solid fa-xmark"></i> ${t('strip_remove_all')}</button>` : '');
        inner += `<div class="rpg-strip"><div class="rpg-strip-head"><span class="rpg-strip-name">${t('strip_tod')}</span><span class="rpg-strip-acts">${acts}</span></div><div class="rpg-tod-row rpg-strip-row">${tiles}</div></div>`;
        // seasons: a second strip, only when switched on in the settings
        const mode = seasonMode();
        if (mode !== 'off') {
            const sNow = roomSeasonNow();
            const sPin = SEASONS.includes(mapState.seasonPin) ? mapState.seasonPin : '';
            const sTiles = SEASONS.map(x => {
                const has = !!(sub.seasonImages && sub.seasonImages[x]);
                const tip = !has ? (imgOn ? t('tod_make_one') : t('tod_own_one')) : x === sPin ? t('tod_pinned') : t('tod_pin');
                return tile({ sea: true, has, now: x === sNow, pin: x === sPin, label: t('sea_' + x), tip, attr: `data-season="${x}"`, ref: sub.seasonImages && sub.seasonImages[x] });
            }).join('');
            let sActs = '';
            if (imgOn && SEASONS.some(x => !(sub.seasonImages && sub.seasonImages[x]))) sActs += `<button type="button" class="rpg-strip-act" id="rpg-sea-make" title="${escapeHtml(t('sea_btn'))}"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('strip_make_missing')}</button>`;
            // the full cycle: every season for the time of day now shown (morning, evening or night)
            if (imgOn && mode === 'full' && now && now !== basePart) {
                const done = SEASONS.filter(x => sub.seasonTimes && sub.seasonTimes[x] && sub.seasonTimes[x][now]).length;
                if (done < SEASONS.length) sActs += `<button type="button" class="rpg-strip-act" id="rpg-sea-time-make" data-part="${now}"><i class="fa-solid fa-circle-half-stroke"></i> ${escapeHtml(t('sea_all_for', { part: t('tod_' + now) }))} (${done}/${SEASONS.length})</button>`;
            }
            if (sub.seasonImages || sub.seasonTimes) sActs += `<button type="button" class="rpg-strip-act danger" id="rpg-sea-remove" title="${escapeHtml(t('sea_remove'))}"><i class="fa-solid fa-xmark"></i> ${t('strip_remove_all')}</button>`;
            inner += `<div class="rpg-strip rpg-sea-strip"><div class="rpg-strip-head"><span class="rpg-strip-name">${t('strip_sea')}</span><span class="rpg-strip-acts">${sActs}</span></div><div class="rpg-tod-row rpg-sea-row rpg-strip-row">${sTiles}</div></div>`;
        }
    }
    return `<div class="rpg-img-controls">${inner}</div>`;
}

// === CHAT BACKGROUND SYNC =================================================
// When enabled, entering a room changes the SillyTavern chat background:
//   - a room with a picture (sub.image)       → our own overlay layer
//   - a room with a folder background (bgFile) → native /bg command
//   - a room with neither                      → overlay cleared (normal bg)
function runSlash(cmd) {
    try {
        const ctx = getContext();
        if (ctx && typeof ctx.executeSlashCommandsWithOptions === 'function') return ctx.executeSlashCommandsWithOptions(cmd);
        if (ctx && typeof ctx.executeSlashCommands === 'function') return ctx.executeSlashCommands(cmd);
    } catch (e) { console.error('slash command failed:', e); }
}
// A background layer we fully own — SillyTavern never touches it, so it always
// updates (unlike poking #bg_custom, which ST resets). Sits above ST's own
// background but below the chat UI.
// Two picture layers inside it, so one room can dissolve into the next instead of
// the image being swapped in place; and a dark veil beside it for "through the dark".
const BG = { front: 0, url: '', token: 0 };
function ensureBgOverlay() {
    let el = document.getElementById('rpg-room-bg');
    if (!el) {
        el = document.createElement('div');
        el.id = 'rpg-room-bg';
        el.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:0;transition:opacity .45s ease;overflow:hidden;';
        el.innerHTML = '<div class="rpg-bg-layer"></div><div class="rpg-bg-layer"></div>'
            + '<div class="rpg-bg-life" aria-hidden="true"><div class="rpg-bg-light"></div><div class="rpg-bg-motes"></div><div class="rpg-bg-motes far"></div><div class="rpg-bg-vignette"></div></div>';
        document.body.appendChild(el);
    }
    syncBgLife(el);
    return el;
}
/* A living background: the picture breathes (a slow camera that wanders a little differently in each
   room), the light of the time of day comes and goes — a candle's unsteady glow in the evening and at
   night, a cool haze in the morning — and dust drifts through it. Only transform and opacity move, so
   it costs the page next to nothing; with reduced motion it all stands still. */
function syncBgLife(el) {
    el = el || document.getElementById('rpg-room-bg');
    if (!el) return;
    const on = sceneSettings().life !== false;
    el.classList.toggle('life', on);
    let part = '';
    try { part = roomPartNow() || ''; } catch (e) { part = ''; }
    el.dataset.part = TOD_PARTS.includes(part) ? part : 'day';
}
function ensureBgVeil() {
    let v = document.getElementById('rpg-room-veil');
    if (!v) {
        v = document.createElement('div');
        v.id = 'rpg-room-veil';
        document.body.appendChild(v);
    }
    return v;
}
function sceneSettings() {
    return settings.scene || (settings.scene = Object.assign({}, defaultSettings.scene));
}
// The picture is fetched and decoded BEFORE it is shown: a large room used to paint
// itself in strips over the old one.
function preloadImage(url, cap = 6000) {
    return new Promise(res => {
        const img = new Image();
        let done = false;
        const fin = () => { if (!done) { done = true; res(); } };
        const timer = setTimeout(fin, cap);
        img.onload = () => {
            if (typeof img.decode === 'function') img.decode().catch(() => { }).then(() => { clearTimeout(timer); fin(); });
            else { clearTimeout(timer); fin(); }
        };
        img.onerror = () => { clearTimeout(timer); fin(); };
        img.src = url;
    });
}
// instant: swap under the dark veil, no dissolve of its own
async function setOverlayBg(url, instant = false) {
    const root = ensureBgOverlay();
    const tok = ++BG.token;
    if (BG.url === url && root.style.opacity === '1') return;
    await preloadImage(url);
    if (tok !== BG.token) return;                       // another room was chosen meanwhile
    const layers = root.querySelectorAll('.rpg-bg-layer');
    const wasOn = root.style.opacity === '1' && !!BG.url;
    const next = layers[wasOn ? 1 - BG.front : BG.front];
    const prev = layers[wasOn ? BG.front : 1 - BG.front];
    next.style.backgroundImage = `url("${String(url).replace(/"/g, '\\"')}")`;
    // the slow "living camera" restarts with every room
    const drift = sceneSettings().style === 'drift';
    next.classList.remove('drift', 'alive');
    // each room's camera wanders its own way
    const rnd = () => (Math.random() * 2 - 1);
    next.style.setProperty('--rpg-dx', (rnd() * 1.4).toFixed(2) + '%');
    next.style.setProperty('--rpg-dy', (rnd() * 1).toFixed(2) + '%');
    if (drift) { void next.offsetWidth; next.classList.add('drift'); }
    else if (sceneSettings().life !== false) { void next.offsetWidth; next.classList.add('alive'); }
    syncBgLife(root);
    if (instant || !wasOn) {
        next.style.transition = 'none'; prev.style.transition = 'none';
        next.style.opacity = '1'; prev.style.opacity = '0';
        void next.offsetWidth;
        next.style.transition = ''; prev.style.transition = '';
    } else {
        next.style.opacity = '1'; prev.style.opacity = '0';
    }
    BG.front = Array.prototype.indexOf.call(layers, next);
    BG.url = url;
    root.style.opacity = '1';
}
function clearOverlayBg() {
    BG.token++;
    BG.url = '';
    const el = document.getElementById('rpg-room-bg');
    if (el) { el.style.opacity = '0'; }
}
// Read the backgrounds SillyTavern already knows about (from its gallery DOM).
function listStBackgrounds() {
    const out = [];
    document.querySelectorAll('#bg_menu_content .bg_example').forEach(el => {
        const file = el.getAttribute('bgfile') || el.getAttribute('data-bgfile') || el.getAttribute('title') || '';
        let url = '';
        const bi = el.style.backgroundImage || (window.getComputedStyle ? getComputedStyle(el).backgroundImage : '');
        const m = bi && bi.match(/url\(["']?(.*?)["']?\)/);
        if (m) url = m[1];
        if (file) out.push({ file, url });
    });
    return out;
}
function bgThumbUrl(bgFile) {
    const found = listStBackgrounds().find(b => b.file === bgFile);
    return found ? found.url : `backgrounds/${bgFile}`;
}
// What the room should look like: its own picture (generated or picked), a folder
// background, or nothing — the normal background shows through.
async function roomBgTarget(sub) {
    if (!sub) return { kind: 'none' };
    if (sub.image) {
        let url = roomImageRef(sub);
        if (String(url).startsWith('idb:')) {
            try { const d = await idbGet(String(url).slice(4)); if (!d) return { kind: 'none' }; url = d; }
            catch (e) { return { kind: 'none' }; }
        }
        return { kind: 'url', url };
    }
    if (sub.bgFile) return { kind: 'file', file: sub.bgFile };
    return { kind: 'none' };
}
function showRoomBg(target, instant = false) {
    if (target.kind === 'url') return setOverlayBg(target.url, instant);   // room picture wins
    clearOverlayBg();
    if (target.kind === 'file') runSlash('/bg ' + target.file);          // a folder background → native /bg
}
async function applyRoomBackground(sub) {
    if (!settings.images.syncBackground || !sub) return;
    const tok = BG.token;
    const target = await roomBgTarget(sub);
    if (tok !== BG.token && target.kind !== 'url') return;
    await showRoomBg(target);
}

/* ============================================================
   SCENE CHANGE — one beat for picture, room sound and music
   ------------------------------------------------------------
   Walking into a room used to be three separate switches: the picture jumped,
   the room sound was cut and restarted at full volume, the music dropped out.
   Now the old scene fades, everything changes at the same moment, and the new
   scene comes in — dissolving, through the dark, or with a slowly moving camera.
   ============================================================ */
const SCENE = { token: 0, cardTimer: null };
const SCENE_OUT = { fade: 450, dark: 550, drift: 450 };   // ms until the change itself
function sceneWait(ms) { return new Promise(r => setTimeout(r, ms)); }
function sceneReduced() {
    try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}
function musSameAs(sub) {
    if (!MUS.live || !MUS.mood) return false;
    const mood = musPickMood(sub);
    const seed = (sub && sub.music && sub.music.seed) || musSeedFrom(sub);
    return MUS.mood.id === mood.id && (MUS.mood.stamp || 0) === (mood.stamp || 0) && MUS.seed === seed;
}
// Fades out only what is actually going to change; returns the switch-over.
function sceneSoundOut(sub, outMs) {
    const s = settings.ambience || {};
    const live = s.enabled && AMB.ctx;
    const prof = live ? ambPickProfile(sub) : null;
    const ambChange = live && (prof ? prof.id : '') !== AMB.current;
    const musChange = live && s.music !== false && MUS.live && !musSameAs(sub);
    if (ambChange && AMB.current && AMB.roomGain) {
        AMB.roomGain.gain.cancelScheduledValues(AMB.ctx.currentTime);
        AMB.roomGain.gain.setTargetAtTime(0, AMB.ctx.currentTime, Math.max(0.05, outMs / 4000));
    }
    if (musChange) musStop(true);
    return () => {
        if (ambChange && AMB.ctx) {
            ambStop();
            AMB.roomGain.gain.cancelScheduledValues(AMB.ctx.currentTime);
            AMB.roomGain.gain.setValueAtTime(0, AMB.ctx.currentTime);
        }
        ambPlayFor(sub);
        if (AMB.ctx) ambSetVolumes();          // brings the room in softly (and heals an earlier dip)
        musStart(sub);
    };
}
function roomPlaceName(sub) {
    try {
        for (const b of getActiveBlocks()) for (const l of (b.locations || []))
            if ((l.sublocs || []).includes(sub)) return l.name || b.name || '';
    } catch (e) { }
    return '';
}
function showSceneCard(sub) {
    if (!sub || !sub.name) return;
    let card = document.getElementById('rpg-scene-card');
    if (!card) {
        card = document.createElement('div');
        card.id = 'rpg-scene-card';
        card.setAttribute('aria-live', 'polite');
        document.body.appendChild(card);
    }
    const place = roomPlaceName(sub);
    card.innerHTML = `${place && place !== sub.name ? `<div class="rpg-scene-place">${escapeHtml(place)}</div>` : ''}<div class="rpg-scene-name">${escapeHtml(sub.name)}</div><div class="rpg-scene-line"></div>`;
    card.classList.remove('show'); void card.offsetWidth; card.classList.add('show');
    clearTimeout(SCENE.cardTimer);
    SCENE.cardTimer = setTimeout(() => card.classList.remove('show'), 2600);
}
async function sceneEnter(sub) {
    const tok = ++SCENE.token;
    const sc = sceneSettings();
    const syncBg = settings.images.syncBackground && sub;
    const dark = sc.style === 'dark' && syncBg && !sceneReduced();
    const outMs = SCENE_OUT[sc.style] || SCENE_OUT.fade;
    const soundIn = sceneSoundOut(sub, outMs);
    const veil = dark ? ensureBgVeil() : null;
    if (veil) veil.classList.add('on');
    // the picture is fetched while the old scene is still fading
    const target = syncBg ? roomBgTarget(sub).then(async t => { if (t.kind === 'url') await preloadImage(t.url); return t; }) : Promise.resolve(null);
    const [t] = await Promise.all([Promise.race([target, sceneWait(6000).then(() => target)]), sceneWait(outMs)]);
    if (tok !== SCENE.token) return;                  // another room was chosen meanwhile
    if (t) await showRoomBg(t, dark);
    if (tok !== SCENE.token) return;
    soundIn();
    if (sc.title) showSceneCard(sub);
    if (veil) { await sceneWait(120); if (tok === SCENE.token) veil.classList.remove('on'); }
}
// (experimental) upload a generated image into ST's backgrounds/ folder
async function uploadBgToST(dataUrl, filename) {
    let blob;
    try { const r = await fetch(dataUrl); if (!r.ok) throw new Error(String(r.status)); blob = await r.blob(); }
    catch (e) { if (/^https?:/i.test(String(dataUrl))) { const err = new Error('link'); err.link = true; throw err; } throw e; }
    const fd = new FormData();
    fd.append('avatar', blob, filename);   // ST's background upload uses the generic file field
    const ctx = getContext();
    const headers = (ctx && typeof ctx.getRequestHeaders === 'function') ? ctx.getRequestHeaders() : {};
    delete headers['Content-Type'];        // let the browser set the multipart boundary
    const resp = await fetch('/api/backgrounds/upload', { method: 'POST', headers, body: fd });
    if (!resp.ok) throw new Error('bg upload ' + resp.status);
    const data = await resp.json().catch(() => ({}));
    return data.fileName || data.name || filename;
}

// === INVENTORY INTEGRATION (extension: tavern_rpg_engine) ===
// Preferred path: the official window.RPG.inventory bridge — it syncs the chat,
// writes the in-chat checkpoint AND refreshes the backpack UI. The direct
// extension_settings access is kept only as a fallback for older engine builds
// (it updates settings but leaves an open backpack window stale).
function invBridge() {
    const inv = window.RPG && window.RPG.inventory;
    return (inv && inv.available) ? inv : null;
}
function getInventoryItems() {
    const inv = invBridge();
    if (inv && typeof inv.list === 'function') {
        try { return inv.list(); } catch (e) { /* fall through */ }
    }
    const context = getContext();
    const rpgEngineState = extension_settings['tavern_rpg_engine']?.chatStates?.[context.chatId];
    return rpgEngineState?.inventory || [];
}

function removeInventoryItem(keyId) {
    const inv = invBridge();
    if (inv && typeof inv.remove === 'function') {
        try { inv.remove(keyId); return; } catch (e) { /* fall through */ }
    }
    const context = getContext();
    const rpgEngineState = extension_settings['tavern_rpg_engine']?.chatStates?.[context.chatId];
    if (rpgEngineState && rpgEngineState.inventory) {
        rpgEngineState.inventory = rpgEngineState.inventory.filter(i => i.id !== keyId);
        if (typeof saveSettingsDebounced === 'function') saveSettingsDebounced();
    }
}

// Item is a "key/lockpick" in either language.
// Word-start match, not substring: a plain .includes('ключ') used to flag
// "выключатель" / "заключение" as keys.
function itemIsKeyLike(name) {
    const n = String(name || '').toLowerCase();
    const words = new Set([...(langObj().key_words || []), ...I18N.en.key_words, ...I18N.ru.key_words]);
    const tokens = n.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    for (const w of words) {
        const stem = String(w).toLowerCase();
        if (tokens.some(tk => tk.startsWith(stem))) return true;
    }
    return false;
}
function itemIsPickLike(name) {
    const n = String(name || '').toLowerCase();
    return n.includes('pick') || n.includes('отмычк') || n.includes('lockpick');
}
// Robust success chance even if the inventory item has no `chance` field.
// A real key defaults to 85% (never a guaranteed 100%); a lockpick to 40%.
function keyChance(key) {
    if (typeof key.chance === 'number' && !isNaN(key.chance)) return key.chance;
    return itemIsPickLike(key.name) ? 40 : 85;
}

// === MAP RENDER WITH TABS & BUILDER ===
function renderMapTree() {
    // The header is rebuilt with the tree, so the music controls have to be put back
    // each time — otherwise they exist only until the first redraw.
    setTimeout(() => { try { musRefreshControls(); ambUpdateBadge(AMB_PROFILES.find(p => p.id === AMB.current)); } catch (e) { } }, 0);
    const tabsHolder = $('#rpg-map-tabs-holder');
    const tree = $('#rpg-map-tree-container');
    if (tree.length === 0 || tabsHolder.length === 0) return;

    tabsHolder.empty();

    let tabsHtml = `<div class="rpg-map-tabs-container">`;
    mapState.maps.forEach((map, mIdx) => {
        const isActive = mapState.activeMapIndex === mIdx;
        const delBtn = (mapState.isEditMode && mapState.maps.length > 1) ? `<i class="fa-solid fa-xmark rpg-map-tab-del" data-midx="${mIdx}"></i>` : '';
        tabsHtml += `
            <div class="rpg-map-tab ${isActive ? 'active' : ''}" data-midx="${mIdx}" title="${t('title_rename_tab')}">
                <span>${escapeHtml(map.name === 'Main' ? t('tab_main') : map.name)}</span>
                ${delBtn}
            </div>
        `;
    });
    if (mapState.isEditMode) {
        tabsHtml += `<button class="rpg-map-tab-add" id="rpg-map-add-tab-btn" title="${t('title_new_tab')}"><i class="fa-solid fa-plus"></i></button>`;
    }
    tabsHtml += `</div>`;
    tabsHolder.html(tabsHtml);

    const activeBlocks = getActiveBlocks();

    // Built as one string and inserted once. Appending row by row meant the browser
    // recalculated the layout after every single room; on a large map that is the
    // whole reason the panel took a moment to open.
    const html = [];

    activeBlocks.forEach((block, bIdx) => {
        let editHtml = mapState.isEditMode ? `
            <span class="rpg-tree-edit-actions">
                <i class="fa-solid fa-pen rpg-tree-rename-btn" style="color:#3f5d78;" title="${t('title_rename')}" data-type="block" data-bidx="${bIdx}"></i>
                <i class="fa-solid fa-plus rpg-tree-add-btn" title="${t('title_add_loc')}" data-type="loc" data-bidx="${bIdx}"></i>
                <i class="fa-solid fa-trash rpg-tree-del-btn" title="${t('title_del_region')}" data-type="block" data-bidx="${bIdx}"></i>
            </span>
        ` : '';
        const blockDnd = mapState.isEditMode ? `draggable="true" data-dtype="block" data-bidx="${bIdx}" style="cursor:grab;"` : '';
        html.push(`<div class="rpg-map-block" ${blockDnd} data-rowb="${bIdx}"><span title="${escapeHtml(t('title_rename_tab'))}"><i class="fa-solid fa-map"></i> ${escapeHtml(block.name)}</span>${editHtml}</div>`);

        (block.locations || []).forEach((loc, lIdx) => {
            let locEditHtml = mapState.isEditMode ? `
                <span class="rpg-tree-edit-actions">
                    <i class="fa-solid fa-pen rpg-tree-rename-btn" style="color:#3f5d78;" title="${t('title_rename')}" data-type="loc" data-bidx="${bIdx}" data-lidx="${lIdx}"></i>
                    <i class="fa-solid fa-plus rpg-tree-add-btn" title="${t('title_add_room')}" data-type="sub" data-bidx="${bIdx}" data-lidx="${lIdx}"></i>
                    <i class="fa-solid fa-trash rpg-tree-del-btn" title="${t('title_del_loc')}" data-type="loc" data-bidx="${bIdx}" data-lidx="${lIdx}"></i>
                </span>
            ` : '';
            const locDnd = mapState.isEditMode ? `draggable="true" data-dtype="loc" data-bidx="${bIdx}" data-lidx="${lIdx}" style="cursor:grab;"` : '';
            html.push(`<div class="rpg-map-loc" ${locDnd} data-rowb="${bIdx}" data-rowl="${lIdx}"><span title="${escapeHtml(t('title_rename_tab'))}"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(loc.name)}</span>${locEditHtml}</div>`);

            (loc.sublocs || []).forEach((sub, sIdx) => {
                const isActive = mapState.activeSubloc && mapState.activeSubloc.name === sub.name;

                let subEditHtml = mapState.isEditMode ? `
                    <span class="rpg-tree-edit-actions">
                        <i class="fa-solid fa-pen rpg-tree-rename-btn" style="color:#3f5d78;" title="${t('title_rename')}" data-type="sub" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}"></i>
                        <i class="fa-solid ${sub.locked ? 'fa-lock' : 'fa-lock-open'} rpg-tree-lock-toggle-btn" title="${sub.locked ? t('title_lock_open') : t('title_lock_close')}" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}"></i>
                        <i class="fa-solid fa-trash rpg-tree-del-btn" title="${t('title_del_room')}" data-type="sub" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}"></i>
                    </span>
                ` : '';

                const subDnd = mapState.isEditMode ? `draggable="true" data-dtype="sub" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}" style="cursor:grab;"` : '';
                // The three indices are now always present, not only in edit mode: the
                // click handler is delegated and reads them off the row instead of
                // closing over them, so one listener replaces one per room.
                html.push(`
                    <div class="rpg-map-subloc ${sub.locked ? 'locked' : ''} ${isActive ? 'active' : ''}" ${subDnd} data-rowb="${bIdx}" data-rowl="${lIdx}" data-rows="${sIdx}">
                        <span><i class="fa-solid fa-door-open"></i> ${escapeHtml(sub.name)}</span>
                        ${trialsOn() && sub.trial ? (() => { const tr = trialOf(sub); if (!tr) return ''; const run = mapState.trialAt && tr.state === 'active'; return `<span class="rpg-trial-mark${tr.state === 'done' ? ' done' : ''}${run ? ' run' : ''}" title="${escapeHtml(t('tr_room_title') + ' · ' + trialGenreLabel(tr.genre) + (tr.genre === 'tower' ? ' · ' + t('tr_floor', { n: tr.floor }) : ' · ' + tr.tier + '/5'))}">${trialGenre(tr.genre).icon}</span>`; })() : ''}
                        ${sub.locked ? '<i class="fa-solid fa-lock rpg-lock-icon"></i>' : ''}
                        ${subEditHtml}
                    </div>
                `);
            });
        });
    });

    /* A map not built yet: a small card with the choice instead of an empty page —
       build from the story (a place may be named), import, and how rooms are described. */
    if (!mapState.mapGenerated && !activeBlocks.length) {
        mapPane('tree');                              // the card lives on the list side (phone)
        html.unshift(`<div class="rpg-map-start">
            <span class="rpg-ms-stamp">${escapeHtml(t('ms_stamp'))}</span>
            <div class="rpg-ms-title">${escapeHtml(t('ms_title'))}</div>
            <label class="rpg-ms-l" for="rpg-ms-dir">${escapeHtml(t('ms_dir'))}</label>
            <input type="text" id="rpg-ms-dir" class="rpg-ms-in" maxlength="200" placeholder="${escapeHtml(t('ms_dir_ph'))}">
            <label class="rpg-ms-l" for="rpg-ms-style">${escapeHtml(t('ds_lbl'))}</label>
            <select id="rpg-ms-style" class="rpg-ms-in rpg-map-dstyle">${descStyleOptions(descStyleId())}</select>
            <small class="rpg-ms-note">${escapeHtml(String(settings.descPrompt || '').trim() ? t('ds_own') : t('ds_card'))}</small>
            <div class="rpg-ms-acts">
                <button type="button" class="rpg-ms-go" id="rpg-ms-create"><i class="fa-solid fa-wand-magic-sparkles"></i> ${escapeHtml(t('ms_create'))}</button>
                <button type="button" class="rpg-ms-ghost" id="rpg-ms-import"><i class="fa-solid fa-file-import"></i> ${escapeHtml(t('ms_import'))}</button>
            </div></div>`);
    }

    if (mapState.isEditMode) {
        html.push(`<button id="rpg-map-add-block-btn"><i class="fa-solid fa-plus"></i> ${t('tree_add_block')}</button>`);
        html.push(`<button id="rpg-map-regen-btn" style="width:100%; padding:8px; border:1px solid #6a4a82; background:transparent; color:#6a4a82; border-radius:6px; margin-top:10px; font-weight:bold;"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('tree_regen')}</button>`);
    }

    tree.html(html.join(''));

    refreshFaces();                                   // who is where, as small portraits on the rooms

    // One handler for the whole tree, rebound once per render rather than once per row.
    tree.off('click.rpgtree').on('click.rpgtree', '.rpg-map-subloc', function (e) {
        if (e.target.closest('.rpg-tree-edit-actions')) return;
        const b = parseInt(this.dataset.rowb), l = parseInt(this.dataset.rowl), sIdx = parseInt(this.dataset.rows);
        const blocks = getActiveBlocks();
        const block = blocks && blocks[b];
        const loc = block && block.locations && block.locations[l];
        const sub = loc && loc.sublocs && loc.sublocs[sIdx];
        if (!sub) return;
        selectSublocation(sub, b, loc.name, block.name);
        mapPane('info');
    });

    if (mapState.isEditMode) {
        attachTreeDnD();
    }
}

// Guards against corrupted room data (e.g. the AI once returned desc as an
// object instead of a string, which then crashed rendering). Coerces fields to
// safe types and reports whether anything was fixed.
function normalizeSubloc(sub) {
    if (!sub || typeof sub !== 'object') return false;
    let changed = false;
    const toText = (v) => {
        if (typeof v === 'string') return v;
        if (v == null) return '';
        if (typeof v === 'object') return v.text || v.description || v.desc || '';
        return String(v);
    };
    if (typeof sub.desc !== 'string') { sub.desc = toText(sub.desc); changed = true; }
    if (isJunkText(sub.desc) && sub.desc !== '') { sub.desc = ''; changed = true; }
    if (isJunkText(sub.name)) { sub.name = t('default_room_name') || 'Room'; changed = true; }
    else if (typeof sub.name !== 'string') { sub.name = String(sub.name); changed = true; }
    if (sub.image != null && typeof sub.image !== 'string') { sub.image = null; sub.imageKey = null; changed = true; }
    if (sub.bgFile != null && typeof sub.bgFile !== 'string') { sub.bgFile = null; changed = true; }
    if (sub.timeImages != null && (typeof sub.timeImages !== 'object' || Array.isArray(sub.timeImages))) { delete sub.timeImages; changed = true; }
    if (sub.timeBgFiles != null && (typeof sub.timeBgFiles !== 'object' || Array.isArray(sub.timeBgFiles))) { delete sub.timeBgFiles; changed = true; }
    const okRef = r => typeof r === 'string' && /^(idb:|data:image\/|https?:\/\/)/i.test(r);
    if (sub.seasonImages != null) {
        if (typeof sub.seasonImages !== 'object' || Array.isArray(sub.seasonImages)) { delete sub.seasonImages; changed = true; }
        else Object.keys(sub.seasonImages).forEach(k => { if (!SEASONS.includes(k) || !okRef(sub.seasonImages[k])) { delete sub.seasonImages[k]; changed = true; } });
    }
    if (sub.seasonTimes != null) {
        if (typeof sub.seasonTimes !== 'object' || Array.isArray(sub.seasonTimes)) { delete sub.seasonTimes; changed = true; }
        else Object.keys(sub.seasonTimes).forEach(k => {
            const o = sub.seasonTimes[k];
            if (!SEASONS.includes(k) || !o || typeof o !== 'object' || Array.isArray(o)) { delete sub.seasonTimes[k]; changed = true; return; }
            Object.keys(o).forEach(pp => { if (!TOD_PARTS.includes(pp) || !okRef(o[pp])) { delete o[pp]; changed = true; } });
        });
    }
    else if (sub.timeImages) Object.keys(sub.timeImages).forEach(k => { const r = sub.timeImages[k]; if (!TOD_PARTS.includes(k) || typeof r !== 'string' || !/^(idb:|data:image\/|https?:\/\/)/i.test(r)) { delete sub.timeImages[k]; changed = true; } });
    return changed;
}

function selectSublocation(sub, blockIndex, locName = "", blockName = "") {
    const panel = $('#rpg-map-info-content');
    if (normalizeSubloc(sub)) saveMapState();   // self-heal corrupted data so the room renders again

    try {
    panel.empty();
    const isLocked = sub.locked;
    const hasDesc = sub.desc && sub.desc.trim().length > 0;
    const photoHtml = (!isLocked && (sub.image || sub.bgFile))
        ? `<div class="rpg-room-photo-wrap ${settings.images.frame === 'worn' ? 'worn' : ''}"><img class="rpg-room-photo" id="rpg-room-photo-img" ${(!sub.image && sub.bgFile) ? `src="${String(bgThumbUrl(sub.bgFile)).replace(/"/g, '&quot;')}"` : ''} alt="${escapeHtml(sub.name)}"></div>`
        : '';

    let html = `
        <div class="rpg-info-title">${escapeHtml(sub.name)}${!isLocked ? `<button class="rpg-here-mini" id="rpg-set-here" title="${t('btn_set_here')}" style="margin-left:8px;padding:2px 8px;font-size:11px;font-weight:600;vertical-align:middle;cursor:pointer;border:1px solid rgba(139,92,246,.5);border-radius:10px;background:rgba(139,92,246,.14);color:#6b4fa0;white-space:nowrap;"><i class="fa-solid fa-location-dot"></i> ${t('btn_here_mini')}</button>` : ''}</div>
        <div class="rpg-info-status ${isLocked ? 'closed' : 'open'}">${isLocked ? t('status_locked') : t('status_open')}</div>
        ${photoHtml}
        <div class="rpg-info-desc" id="rpg-info-desc">${isLocked ? t('desc_locked') : (hasDesc ? escapeHtml(sub.desc) : t('desc_empty'))}</div>
        ${roomPeopleHtml(sub, blockName, locName)}
        ${trialRoomHtml(sub)}
        <div class="rpg-travel-actions">
    `;

    if (isLocked) {
        html += `<button class="rpg-travel-btn rpg-btn-unlock" id="rpg-unlock-action"><i class="fa-solid fa-key"></i> ${t('btn_open_door')}</button>`;
    } else {
        /* (1.10.18) one loud thing: going there. The description's tools and the rest are a quiet row each. */
        html += `<div class="rpg-desc-tools"><input type="text" id="rpg-room-prompt" class="rpg-room-prompt" placeholder="${t('ph_ai_prompt')}" aria-label="${escapeHtml(t('ph_ai_prompt'))}">`
            + `<div class="rpg-quiet-row"><button class="rpg-quiet-btn" id="rpg-ai-gen-desc" data-block="${escapeHtml(blockName)}" data-loc="${escapeHtml(locName)}"><i class="fa-solid ${hasDesc ? 'fa-rotate' : 'fa-wand-magic-sparkles'}"></i> ${hasDesc ? t('btn_regen_desc') : t('btn_gen_desc')}</button>`
            + `<button class="rpg-quiet-btn" id="rpg-manual-edit-desc"><i class="fa-solid fa-pen"></i> ${t('btn_edit_manual')}</button></div></div>`;

        html += buildImageControls(sub);

        html += `<div class="rpg-go">`;
        if (mapState.isSolo) {
            html += `<button class="rpg-travel-btn rpg-btn-alone rpg-go-main" id="rpg-go-alone-move" data-block="${blockIndex}" data-blockname="${escapeHtml(blockName)}" data-loc="${escapeHtml(locName)}"><i class="fa-solid fa-person-walking"></i> ${t('btn_move_alone')}</button>`
                + `<div class="rpg-quiet-row"><button class="rpg-quiet-btn" id="rpg-go-together"><i class="fa-solid fa-users"></i> ${t('btn_call_char')}</button>`
                + (mapState.activeSubloc && mapState.activeSubloc.name === sub.name ? `<button class="rpg-quiet-btn" id="rpg-go-back-to-char"><i class="fa-solid fa-person-walking-arrow-loop-left"></i> ${t('btn_return_char')}</button>` : '')
                + `</div>`;
        } else {
            html += `<button class="rpg-travel-btn rpg-btn-together rpg-go-main" id="rpg-go-together"><i class="fa-solid fa-users"></i> ${t('btn_go_together')}</button>`
                + `<div class="rpg-quiet-row"><button class="rpg-quiet-btn" id="rpg-go-alone"><i class="fa-solid fa-user"></i> ${t('btn_go_alone')}</button></div>`;
        }
        html += `</div>`;
    }

    html += `</div>`;
    panel.html(html);
    panel.find('.rpg-room-oh').on('click', function () { overhearName(String($(this).data('name'))); });
    try { bindTrialRoom(sub, blockIndex, locName, blockName); } catch (e) { console.warn('[RPG Map] trial room', e); }

    if (isLocked) {
        $('#rpg-unlock-action').off('click').on('click', () => showUnlockModal(sub, { blockIndex, locName, blockName }));
    } else {
        $('#rpg-ai-gen-desc').off('click').on('click', function () {
            const pr = $('#rpg-room-prompt').val() || "";
            generateRoomDescription(sub, $(this).data('block'), $(this).data('loc'), pr);
        });
        $('#rpg-gen-image').off('click').on('click', async function () {
            const tv = $('#rpg-room-img-time').val();
            const wv = $('#rpg-room-img-weather').val();
            const $btn = $(this);
            if ($btn.hasClass('rpg-img-busy')) return;                 // ignore double-clicks while working
            const prev = $btn.html();
            $btn.addClass('rpg-img-busy').prop('disabled', true)
                .html(`<i class="fa-solid fa-spinner fa-spin"></i> ${t('img_generating_status')}`);
            try { await generateRoomImage(sub, blockName, locName, tv, wv); }
            finally { $btn.removeClass('rpg-img-busy').prop('disabled', false); if ($btn.is(':visible')) $btn.html(prev); }
        });
        $('#rpg-remove-image').off('click').on('click', () => removeRoomImage(sub, blockIndex, locName, blockName));
        $('#rpg-tod-make').off('click').on('click', async function () {
            const $btn = $(this);
            if ($btn.hasClass('rpg-img-busy')) return;
            $btn.addClass('rpg-img-busy').prop('disabled', true);
            try { await makeTimeImages(sub, part => { if ($btn.is(':visible')) $btn.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_making', { part: t('tod_' + part) }))}`); }); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        // a chip: a made time is shown by hand (again: back to the Scene Card); a missing one is made
        const todBusy = () => $('.rpg-tile.busy, .rpg-tod-chip.busy, .rpg-tod-redo.busy, #rpg-tod-make.rpg-img-busy, #rpg-sea-make.rpg-img-busy, #rpg-sea-time-make.rpg-img-busy').length > 0;
        $('.rpg-tod-chip').off('click').on('click', async function () {
            const part = $(this).data('part');
            if (!TOD_PARTS.includes(part) || todBusy()) return;
            const has = part === roomBasePart(sub) || !!(sub.timeImages && sub.timeImages[part]);
            if (has) {
                mapState.todPin = mapState.todPin === part ? '' : part;
                saveMapState();
                selectSublocation(sub, blockIndex, locName, blockName);
                if (mapState.activeSubloc === sub) applyRoomBackground(sub);
                return;
            }
            if (!settings.images.enabled) { chooseVariantFile(sub, 'time', part, () => { selectSublocation(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) applyRoomBackground(sub); }); return; }
            $(this).addClass('busy').html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_' + part))}`);
            try { await makeTimeImages(sub, null, [part]); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('.rpg-tod-file').off('click keydown').on('click keydown', function (e) {
            if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault(); e.stopPropagation();
            if (todBusy()) return;
            const part = $(this).data('part'), season = $(this).data('season');
            const after = () => { selectSublocation(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) applyRoomBackground(sub); };
            if (SEASONS.includes(season)) chooseVariantFile(sub, 'season', season, after);
            else if (TOD_PARTS.includes(part) && part !== roomBasePart(sub)) chooseVariantFile(sub, 'time', part, after);
        });
        $('.rpg-tod-redo').off('click keydown').on('click keydown', async function (e) {
            if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault(); e.stopPropagation();
            const part = $(this).data('part'), from = $(this).data('from');
            if (TOD_PARTS.includes(from) && !todBusy()) {
                $(this).addClass('busy');
                try { await remakeBaseImage(sub, from); }
                finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
                return;
            }
            if (!TOD_PARTS.includes(part) || todBusy()) return;
            $(this).addClass('busy');
            try { await makeTimeImages(sub, null, [part], true); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        // seasons: the same as the times of day — a made one is shown by hand, a missing one is made
        $('.rpg-sea-chip').off('click').on('click', async function () {
            const season = $(this).data('season');
            if (!SEASONS.includes(season) || todBusy()) return;
            if (sub.seasonImages && sub.seasonImages[season]) {
                mapState.seasonPin = mapState.seasonPin === season ? '' : season;
                saveMapState();
                selectSublocation(sub, blockIndex, locName, blockName);
                if (mapState.activeSubloc === sub) applyRoomBackground(sub);
                return;
            }
            if (!settings.images.enabled) { chooseVariantFile(sub, 'season', season, () => { selectSublocation(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) applyRoomBackground(sub); }); return; }
            $(this).addClass('busy').html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('sea_' + season))}`);
            try { await makeSeasonImages(sub, null, [season]); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('.rpg-sea-redo').off('click keydown').on('click keydown', async function (e) {
            if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault(); e.stopPropagation();
            const season = $(this).data('season');
            if (!SEASONS.includes(season) || todBusy()) return;
            $(this).addClass('busy');
            try { await makeSeasonImages(sub, null, [season], true); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('#rpg-sea-make').off('click').on('click', async function () {
            const $btn = $(this);
            if ($btn.hasClass('rpg-img-busy') || todBusy()) return;
            $btn.addClass('rpg-img-busy').prop('disabled', true);
            try { await makeSeasonImages(sub, x => { if ($btn.is(':visible')) $btn.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_making', { part: t('sea_' + x) }))}`); }); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('#rpg-sea-time-make').off('click').on('click', async function () {
            const $btn = $(this);
            const part = $btn.data('part');
            if ($btn.hasClass('rpg-img-busy') || todBusy()) return;
            $btn.addClass('rpg-img-busy').prop('disabled', true);
            try { await makeSeasonTimes(sub, part, x => { if ($btn.is(':visible')) $btn.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_making', { part: `${t('sea_' + x)} · ${t('tod_' + part)}` }))}`); }); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('#rpg-sea-remove').off('click').on('click', () => {
            dropSeasonImages(sub);
            saveMapState();
            selectSublocation(sub, blockIndex, locName, blockName);
            if (mapState.activeSubloc === sub) applyRoomBackground(sub);
        });
        $('#rpg-tod-remove').off('click').on('click', () => {
            const keep = { a: sub.seasonImages, b: sub.seasonTimes, c: sub.seasonBgFiles };
            delete sub.seasonImages; delete sub.seasonTimes; delete sub.seasonBgFiles;   // only the shared times go
            dropTimeImages(sub);
            if (keep.a) sub.seasonImages = keep.a; if (keep.b) sub.seasonTimes = keep.b; if (keep.c) sub.seasonBgFiles = keep.c;
            saveMapState();
            selectSublocation(sub, blockIndex, locName, blockName);
            if (mapState.activeSubloc === sub) applyRoomBackground(sub);
        });
        $('#rpg-pick-image').off('click').on('click', () => chooseRoomImageFile(sub, blockIndex, locName, blockName));
        // (1.10.18) the strips: their small pictures and the «⋯» menus
        loadTileThumbs(panel[0]);
        $('.rpg-tile-more').off('click').on('click', function (e) { e.preventDefault(); e.stopPropagation(); if ($('.rpg-tile.busy').length) return; openTileMenu(this, sub, blockIndex, locName, blockName); });
        applyRoomImageSrc(sub);
        $('#rpg-manual-edit-desc').off('click').on('click', () => {
            const descEl = $('#rpg-info-desc');
            descEl.html(`
                <textarea id="rpg-edit-desc" class="rpg-edit-desc">${sub.desc ? sub.desc.replace(/</g, '&lt;') : ''}</textarea>
                <div class="rpg-edit-actions">
                    <button id="rpg-save-desc" class="rpg-travel-btn rpg-btn-ai-gen"><i class="fa-solid fa-check"></i> ${t('btn_save')}</button>
                    <button id="rpg-cancel-desc" class="rpg-travel-btn rpg-btn-edit-desc"><i class="fa-solid fa-xmark"></i> ${t('btn_cancel')}</button>
                </div>
            `);
            $('#rpg-save-desc').off('click').on('click', () => {
                sub.desc = $('#rpg-edit-desc').val();
                saveMapState();
                selectSublocation(sub, blockIndex, locName, blockName);
            });
            $('#rpg-cancel-desc').off('click').on('click', () => selectSublocation(sub, blockIndex, locName, blockName));
        });
        $('#rpg-go-together').off('click').on('click', () => startTravel(sub, blockIndex, false));
        $('#rpg-set-here').off('click').on('click', () => setCurrentHere(sub, blockIndex));
        $('#rpg-go-alone').off('click').on('click', () => startTravel(sub, blockIndex, true));
        $('#rpg-go-alone-move').off('click').on('click', function () {
            startTravel(sub, $(this).data('block'), true);
        });
        $('#rpg-go-back-to-char').off('click').on('click', endSoloAdventure);
    }
    } catch (err) {
        // Last-resort safety net: never leave the panel blank. Show the name and
        // a way to reset the description so the user can recover.
        console.error('selectSublocation render error:', err);
        panel.html(`
            <div class="rpg-info-title">${escapeHtml((sub && sub.name) || 'Room')}</div>
            <div class="rpg-info-desc">${t('desc_empty')}</div>
            <div class="rpg-travel-actions">
                <button class="rpg-travel-btn rpg-btn-edit-desc" id="rpg-recover-room"><i class="fa-solid fa-rotate"></i> ${t('btn_edit_manual')}</button>
            </div>
        `);
        $('#rpg-recover-room').off('click').on('click', () => {
            if (sub) { sub.desc = ''; sub.image = sub.image && typeof sub.image === 'string' ? sub.image : null; }
            saveMapState();
            selectSublocation(sub, blockIndex, locName, blockName);
        });
    }
}
function addBlockManual() {
    const name = prompt(t('prompt_block_name'), t('default_new_region'));
    if (!name) return;

    const useAi = confirm(t('confirm_ai_fill_region'));
    if (useAi) {
        generateBlockStructureWithAI(name);
    } else {
        getActiveBlocks().push({ name, locations: [] });
        saveMapState(); renderMapTree();
    }
}

async function generateBlockStructureWithAI(blockName) {
    const myChat = getContext().chatId;
    toastr.info(t('toast_building_region'));
    try {
        const gc = genCounts();
        const sysPrompt = `You are an RPG map builder. Generate exactly ${gc.locs} Locations (areas) for the region "${blockName}".
Each Location must have ${gc.rooms} Sub-locations (rooms). Keep descriptions empty (""). ${t('ai_lang_names')}
Output JSON: { "locations": [{"name": "Location Name", "sublocs": [{"name": "Room Name", "locked": false}]}] }`;
        const locations = await callAIShaped(sysPrompt, "Generate structure.", (raw) => {
            if (!raw) return null;
            if (Array.isArray(raw.locations) && raw.locations.length) return raw.locations;
            const key = Object.keys(raw).find(k => k.toLowerCase() === 'locations');
            if (key && Array.isArray(raw[key]) && raw[key].length) return raw[key];
            if (Array.isArray(raw) && raw.length) return raw;
            return null;
        }, 'region');
        if (!ownsChat(myChat)) return;   // chat changed during the request
        getActiveBlocks().push({ name: blockName, locations: locations || [] });
        saveMapState(); renderMapTree();
        toastr.success(t('toast_region_done'));
    } catch (e) { console.error(e, '\nroute →', routeSummary()); toastr.error(`${t('toast_ai_failed')} — ${describeAiError(e)}`); }
}

function addLocationManual(bIdx) {
    const name = prompt(t('prompt_loc_name'));
    if (!name) return;
    getActiveBlocks()[bIdx].locations.push({ name, sublocs: [] });
    saveMapState(); renderMapTree();
}

function addSublocationManual(bIdx, lIdx) {
    const name = prompt(t('prompt_room_name'));
    if (!name) return;
    const isLocked = confirm(t('confirm_room_locked'));
    getActiveBlocks()[bIdx].locations[lIdx].sublocs.push({ name, desc: "", locked: isLocked, lockAttempts: 0 });
    saveMapState(); renderMapTree();
}

// === RENAME (regions / locations / rooms) ===
/* Renaming happens in place: the name turns into a field (Enter or a click away keeps it, Escape
   leaves it as it was) — no browser dialog. A double click on a region's, a place's or a tab's name
   renames it, also outside edit mode; in edit mode the ✎ does the same. */
function inlineRename(span, current, onSave) {
    if (!span || span.querySelector('.rpg-inline-rename')) return;
    const keep = [...span.childNodes];
    const icon = span.querySelector('i');
    const inp = document.createElement('input');
    inp.type = 'text'; inp.className = 'rpg-inline-rename'; inp.maxLength = 80; inp.value = current || '';
    inp.setAttribute('aria-label', t('title_rename'));
    span.textContent = '';
    if (icon) span.appendChild(icon);
    span.appendChild(inp);
    let done = false;
    const finish = save => {
        if (done) return; done = true;
        const v = String(inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (save && v && v !== current) { onSave(v); return; }
        span.textContent = ''; keep.forEach(n => span.appendChild(n));
    };
    ['click', 'mousedown', 'pointerdown', 'dblclick', 'dragstart'].forEach(ev => inp.addEventListener(ev, e => e.stopPropagation()));
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
    inp.addEventListener('blur', () => finish(true));
    inp.focus(); inp.select();
}
function renameTarget(type, bIdx, lIdx, sIdx) {
    const blocks = getActiveBlocks();
    try {
        if (type === 'block') return blocks[bIdx];
        if (type === 'loc') return blocks[bIdx].locations[lIdx];
        if (type === 'sub') return blocks[bIdx].locations[lIdx].sublocs[sIdx];
    } catch (e) { /* gone */ }
    return null;
}
function renameElementManual(type, bIdx, lIdx, sIdx, span) {
    const target = renameTarget(type, bIdx, lIdx, sIdx);
    if (!target) return;
    if (span) { inlineRename(span, target.name, v => applyRename(type, bIdx, lIdx, sIdx, v)); return; }
    const promptKey = type === 'block' ? 'prompt_rename_block' : type === 'loc' ? 'prompt_rename_loc' : 'prompt_rename_room';
    const newName = prompt(t(promptKey), target.name);
    if (!newName || newName === target.name) return;
    applyRename(type, bIdx, lIdx, sIdx, newName);
}
function applyRename(type, bIdx, lIdx, sIdx, newName) {
    const target = renameTarget(type, bIdx, lIdx, sIdx);
    if (!target || !newName || newName === target.name) { renderMapTree(); return; }

    // keep the "active room" pointer in sync if we renamed it
    const wasActive = type === 'sub' && mapState.activeSubloc && mapState.activeSubloc.name === target.name;
    target.name = newName;
    if (wasActive) mapState.activeSubloc = target;

    saveMapState();
    renderMapTree();
    updateContextInjection();
    updateSoloBar();
}

function deleteElementManual(type, bIdx, lIdx, sIdx) {
    if (!confirm(t('confirm_delete_element'))) return;
    if (type === 'block') getActiveBlocks().splice(bIdx, 1);
    if (type === 'loc') getActiveBlocks()[bIdx].locations.splice(lIdx, 1);
    if (type === 'sub') getActiveBlocks()[bIdx].locations[lIdx].sublocs.splice(sIdx, 1);
    saveMapState(); renderMapTree();
}

// === SMART DOOR UNLOCKING (LIMIT 2 ATTEMPTS) ===
function showUnlockModal(sub, ctx = {}) {
    let modal = $('#rpg-unlock-modal');
    if (modal.length === 0) {
        $('body').append(`<div id="rpg-unlock-modal"></div>`);
        modal = $('#rpg-unlock-modal');
    }

    if (sub.lockAttempts === undefined) sub.lockAttempts = 0;

    const reRenderPanel = () => selectSublocation(sub, ctx.blockIndex ?? mapState.activeMapIndex, ctx.locName || "", ctx.blockName || "");

    const inventory = getInventoryItems();
    const keys = inventory.filter(i => itemIsKeyLike(i.name));

    let keysHtml = "";
    keys.forEach(key => {
        const chance = keyChance(key);
        const safeName = escapeHtml(key.name);
        if (sub.lockAttempts >= 2 && itemIsPickLike(key.name)) {
            keysHtml += `<div class="rpg-unlock-option" style="opacity:0.3; cursor:not-allowed;">${t('unlock_broken', { name: safeName })}</div>`;
        } else {
            keysHtml += `<div class="rpg-unlock-option rpg-use-key" data-id="${escapeHtml(key.id)}">${t('unlock_use_key', { name: safeName, chance })}</div>`;
        }
    });

    modal.html(`
        <h3><i class="fa-solid fa-key"></i> ${t('unlock_title')}</h3>
        <p style="font-size:0.75rem; color:#aaa; margin-bottom:10px;">${t('unlock_attempts', { n: sub.lockAttempts })}</p>
        ${keysHtml}
        <div class="rpg-unlock-option" id="rpg-scan-char-unlock">${t('unlock_ask_char')}</div>
        <div class="rpg-unlock-option" id="rpg-lockpick-rng" style="${sub.lockAttempts >= 2 ? 'opacity:0.3; cursor:not-allowed;' : ''}">${t('unlock_force')}</div>
        <button id="rpg-unlock-close" style="background:#424242; color:white; width:100%; border:none; padding:8px; border-radius:4px; cursor:pointer; margin-top:10px;">${t('btn_cancel')}</button>
    `);

    modal.fadeIn();
    $('#rpg-unlock-close').on('click', () => modal.fadeOut());

    if (sub.lockAttempts < 2) {
        $('#rpg-lockpick-rng').off('click').on('click', () => {
            sub.lockAttempts++;
            saveMapState();
            if (Math.random() < 0.1) {
                toastr.success(t('toast_pick_success'));
                sub.locked = false;
                saveMapState(); renderMapTree(); reRenderPanel(); modal.fadeOut();
            } else {
                toastr.error(t('toast_pick_fail', { n: sub.lockAttempts }));
                showUnlockModal(sub, ctx);
            }
        });
    }

    $('.rpg-use-key').off('click').on('click', function () {
        const keyId = $(this).data('id');
        const key = inventory.find(i => i.id === keyId);
        if (!key) return;

        if (itemIsPickLike(key.name)) {
            sub.lockAttempts++;
            saveMapState();
        }

        // Remove the item (key or lockpick) from inventory
        removeInventoryItem(keyId);

        const roll = Math.random() * 100;
        if (roll <= keyChance(key)) {
            toastr.success(t('toast_key_success'));
            sub.locked = false;
            saveMapState(); renderMapTree(); reRenderPanel(); modal.fadeOut();
        } else {
            toastr.error(t('toast_key_fail'));
            showUnlockModal(sub, ctx);
        }
    });

    $('#rpg-scan-char-unlock').off('click').on('click', () => {
        const context = getContext();
        const lastMsgs = context.chat.slice(-5).filter(m => !m.is_user);
        const kws = langObj().scan_keywords || I18N.en.scan_keywords;
        let found = false;
        lastMsgs.forEach(m => {
            const low = (m.mes || '').toLowerCase();
            if (kws.some(k => low.includes(k))) found = true;
        });

        if (found) {
            toastr.success(t('toast_scan_success'));
            sub.locked = false;
            saveMapState(); renderMapTree(); reRenderPanel(); modal.fadeOut();
        } else {
            toastr.error(t('toast_scan_fail'));
        }
    });
}

// === TRAVEL & EXPLORE ===
async function getTravelInfo(fromName, toName) {
    if (!mapState.travelTimes) mapState.travelTimes = {};
    const key = `${fromName}->${toName}`;
    if (mapState.travelTimes[key]) return mapState.travelTimes[key];
    const myChat = getContext().chatId;
    let info = { distance: t('travel_default_distance'), time: t('travel_default_time') };
    try {
        const sys = `Estimate a realistic travel distance and time between two in-world places, fitting the story's setting and era. Keep both very short. ${t('ai_lang_text')}
Output strictly JSON: { "distance": "e.g. 3 miles", "time": "e.g. 30 minutes" }`;
        const r = await callAI(sys, `From "${fromName}" to "${toName}".`);
        if (r && r.distance && r.time) info = { distance: r.distance, time: r.time };
    } catch (e) {}
    if (!ownsChat(myChat)) return info;   // chat changed: hand the info back, but don't cache/save
    mapState.travelTimes[key] = info;
    saveMapState();
    return info;
}

// Mark a room as the current location WITHOUT writing anything to the chat.
// Useful when a scene already starts you somewhere (e.g. the foyer) and you
// just want the map/context to catch up, not narrate a journey.
/* When you moved on the map, counted in messages: the suite's "where are we" takes the newer
   of this and the story's last change of place (window.RPG.world). */
function stampMove() { try { mapState.movedAt = (getContext().chat || []).length; } catch (e) { } }
function setCurrentHere(sub, blockIndex) {
    stampMove();
    mapState.activeBlockIndex = blockIndex;
    mapState.activeSubloc = sub;
    mapState.hereMap = activeMapId();          // (1.10.5) the map you are on
    mapState.soloHistoryCount = 0;
    saveMapState();
    renderMapTree();
    $('#rpg-map-modal').removeClass('visible');
    updateSoloBar();
    updateContextInjection();
    sceneEnter(sub);
    setTimeout(checkVoices, 1200);
}

async function startTravel(sub, blockIndex, isSolo = false, opts = {}) {
    const myChat = getContext().chatId;
    const charName = primaryCharName();
    const activeBlocks = getActiveBlocks();

    /* The encounter is rolled HERE, before anything reaches the textarea, and its
       situation is written in parallel with the travel estimate. It used to be rolled
       after the arrival line was already in the box and only popped up once its own AI
       call came back — by then the person had sent the message, the reply was being
       written, and the outcome could only go into the NEXT message, where it no longer
       meant anything. */
    const encounterRolled = !(opts && opts.noEncounter) && Math.random() < (settings.eventChance ?? 0.25);
    const encounterReady = encounterRolled ? buildMapEncounter(sub) : null;
    if (encounterRolled) holdSendForEncounter(true);

    // Compose the full message FIRST, set the textarea ONCE at the end.
    // Previously the travel line was written and then immediately overwritten
    // by the "go alone / go together" line — the journey narration never
    // reached the chat (and the getTravelInfo AI call was wasted).
    let travelMsg = '';
    if (mapState.activeBlockIndex !== blockIndex) {
        const oldBlockName = activeBlocks[mapState.activeBlockIndex] ? activeBlocks[mapState.activeBlockIndex].name : (activeBlocks[blockIndex]?.name || "start");
        const newBlockName = activeBlocks[blockIndex] ? activeBlocks[blockIndex].name : "the new location";

        if (oldBlockName !== newBlockName) {
            const tr = await getTravelInfo(oldBlockName, newBlockName);   // may await the AI
            if (!ownsChat(myChat)) { holdSendForEncounter(false); return; }   // chat changed while estimating the journey
            travelMsg = t('sys_travel', { old: oldBlockName, new: newBlockName, dist: tr.distance, time: tr.time, char: charName });
        }
        mapState.activeBlockIndex = blockIndex;
    }

    // who goes along and who stays: decided against the room being left
    try { whereOnTravel(playerRef(), isSolo, mapState.isSolo); } catch (e) { console.warn('[RPG Map] where/travel', e); }
    mapState.activeSubloc = sub;
    mapState.hereMap = activeMapId();          // (1.10.5) the map you are on
    mapState.isSolo = isSolo;
    stampMove();
    mapState.soloHistoryCount = 0;

    saveMapState();
    renderMapTree();
    $('#rpg-map-modal').removeClass('visible');
    updateSoloBar();
    updateContextInjection();
    sceneEnter(sub);
    setTimeout(checkVoices, 1200);                     // after the arrival, not over it

    const goMsg = isSolo
        ? t('sys_go_alone', { name: sub.name })
        : t('sys_go_together', { name: sub.name, desc: sub.desc || t('default_room') });
    if (isSolo) toastr.info(t('toast_solo_enter', { name: sub.name }));
    // who is in that room by "Who is where" — the story model knows nothing of the note otherwise
    const hereNow = (() => {
        try {
            if (!ohSettings().announce) return '';
            const ref = roomRef(sub);
            const people = whoIsIn(ref).map(n => { const w = whereOf(n); return w.doing ? `${n} (${w.doing})` : n; });
            return people.length ? t('sys_here_now', { list: people.join(', ') }) : '';
        } catch (e) { return ''; }
    })();
    const arrival = (travelMsg ? travelMsg + '\n\n' : '') + goMsg + (hereNow ? '\n' + hereNow : '');
    $('#send_textarea').val(arrival).trigger('input');

    // hidden random encounter (not every time): resolved BEFORE the arrival is sent,
    // so the reply that describes the arrival also describes what happened on it
    if (encounterReady) {
        showEncounterLoading();
        const enc = await encounterReady;
        if (!ownsChat(myChat)) { holdSendForEncounter(false); return; }   // don't pop an encounter from the old chat
        showEncounterModal(sub, enc, arrival);
    }
}

// === HIDDEN RANDOM ENCOUNTERS (reaction mini-game + inventory + consequences) ===
const ENCOUNTER_AI_TIMEOUT_MS = 20000;   // a stuck model must not hold the send button forever

async function buildMapEncounter(sub) {
    let enc = {
        situation: t('enc_default_situation', { name: sub.name }),
        success: t('enc_default_success'),
        fail: t('enc_default_fail')
    };
    try {
        const sys = `Create a SHORT hidden random encounter for a player who just entered a location in an RPG.
It should be a small surprise, threat or opportunity. Keep it tense and brief.
Output strictly JSON: { "situation": "1-2 sentences: what suddenly happens", "success": "1 sentence consequence if the player reacts fast/well", "fail": "1 sentence consequence if the player reacts slowly/poorly" }
${t('ai_lang_text')} Fit the location.`;
        const timeout = new Promise(res => setTimeout(() => res(null), ENCOUNTER_AI_TIMEOUT_MS));
        const r = await Promise.race([callAI(sys, `Location: "${sub.name}". Description: ${sub.desc || 'unknown'}.`), timeout]);
        if (r && r.situation) enc = { situation: r.situation, success: r.success || enc.success, fail: r.fail || enc.fail };
    } catch (e) {}
    return enc;
}

/* While an encounter is open the arrival line is already in the box, and sending it
   would cut the event out of the very message it belongs to. So sending waits:
   both the button and Enter are caught in the capture phase, before SillyTavern's own
   handlers see them. Skipping or finishing the event releases it at once. */
let encounterPending = false;
function holdSendForEncounter(on) { encounterPending = !!on; }
function blockSendWhilePending(e) {
    if (!encounterPending) return;
    if (e.type === 'keydown') {
        if (e.key !== 'Enter' || e.shiftKey || e.target?.id !== 'send_textarea') return;
    } else if (!(e.target && e.target.closest && e.target.closest('#send_but'))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    toastr.info(t('enc_hold_send'));
    $('#rpg-encounter-modal').fadeIn();
}
document.addEventListener('click', blockSendWhilePending, true);
document.addEventListener('keydown', blockSendWhilePending, true);

function showEncounterLoading() {
    let modal = $('#rpg-encounter-modal');
    if (modal.length === 0) { $('body').append('<div id="rpg-encounter-modal"></div>'); modal = $('#rpg-encounter-modal'); }
    clearEncounterTimers();
    modal.html(`
        <div class="rpg-enc-card">
            <div class="rpg-enc-tag"><i class="fa-solid fa-bolt"></i> ${t('enc_tag')}</div>
            <div class="rpg-enc-situation"><i class="fa-solid fa-feather-pointed fa-beat-fade"></i> ${escapeHtml(t('enc_loading'))}</div>
        </div>
    `);
    modal.fadeIn();
}

let encounterTimers = [];
function clearEncounterTimers() {
    encounterTimers.forEach(id => clearTimeout(id));
    encounterTimers = [];
}

function showEncounterModal(sub, enc, arrival = '') {
    let modal = $('#rpg-encounter-modal');
    if (modal.length === 0) { $('body').append('<div id="rpg-encounter-modal"></div>'); modal = $('#rpg-encounter-modal'); }
    clearEncounterTimers();

    const items = getInventoryItems().slice(0, 4);
    const itemsHtml = items.length
        ? `<div class="rpg-enc-items-title">${t('enc_items_title')}</div><div class="rpg-enc-items">` +
          items.map(i => `<button class="rpg-enc-item" data-id="${escapeHtml(i.id)}" data-name="${escapeHtml(i.name)}">${escapeHtml(i.name)}</button>`).join('') + `</div>`
        : '';

    modal.html(`
        <div class="rpg-enc-card">
            <div class="rpg-enc-tag"><i class="fa-solid fa-bolt"></i> ${t('enc_tag')}</div>
            <div class="rpg-enc-situation">${escapeHtml(enc.situation)}</div>
            <div class="rpg-enc-game">
                <div class="rpg-enc-instructions">${t('enc_instructions')}</div>
                <button class="rpg-enc-react" id="rpg-enc-react">${t('enc_wait')}</button>
            </div>
            ${itemsHtml}
            <div class="rpg-enc-result" id="rpg-enc-result"></div>
            <div style="text-align:center; margin-top:8px;">
                <span id="rpg-enc-skip" style="font-size:0.75rem; color:#9a917e; cursor:pointer; text-decoration:underline;">${t('enc_skip')}</span>
            </div>
        </div>
    `);
    modal.fadeIn();

    const btn = $('#rpg-enc-react');
    let armed = false, done = false;

    // FIX: button stays clickable from the start so an early press can fail;
    // it only turns green (armed) after a random delay.
    const armDelay = 900 + Math.random() * 2200;
    const armTimer = setTimeout(() => {
        if (done) return;
        armed = true;
        btn.addClass('armed').text(t('enc_react'));
        const slowTimer = setTimeout(() => { if (!done) finish('fail'); }, 1400); // reaction window
        encounterTimers.push(slowTimer);
    }, armDelay);
    encounterTimers.push(armTimer);

    btn.off('click').on('click', () => {
        if (done) return;
        finish(armed ? 'success' : 'early'); // pressing before green = too early = fail
    });

    $('.rpg-enc-item').off('click').on('click', function () {
        if (done) return;
        removeInventoryItem($(this).data('id'));
        finish('item', $(this).data('name'));
    });

    $('#rpg-enc-skip').off('click').on('click', () => { clearEncounterTimers(); holdSendForEncounter(false); modal.fadeOut(); });

    function finish(kind, itemName) {
        if (done) return;
        done = true;
        clearEncounterTimers();
        btn.prop('disabled', true).removeClass('armed');
        let outcome, cls;
        if (kind === 'success') { outcome = enc.success; cls = 'ok'; }
        else if (kind === 'item') { outcome = t('enc_item_outcome', { item: itemName, success: enc.success }); cls = 'ok'; }
        else if (kind === 'early') { outcome = t('enc_early') + ' ' + enc.fail; cls = 'bad'; }
        else { outcome = enc.fail; cls = 'bad'; }

        $('.rpg-enc-item, .rpg-enc-react').prop('disabled', true).css('opacity', 0.5);
        $('#rpg-enc-result').attr('class', 'rpg-enc-result ' + cls)
            .html(`${escapeHtml(outcome)}<br><button id="rpg-enc-send" class="rpg-enc-send"><i class="fa-solid fa-paper-plane"></i> ${t(arrival ? 'enc_send_merged' : 'enc_send')}</button>`);
        $('#rpg-enc-send').off('click').on('click', () => {
            const msg = t('sys_encounter', { name: sub.name, situation: enc.situation, outcome });
            const cur = String($('#send_textarea').val() || '');
            // The arrival line is normally still in the box; the event joins it there.
            // If the person cleared or rewrote the box, the event is simply added.
            const text = (arrival && !cur.includes(arrival))
                ? (cur ? cur + '\n\n' : '') + arrival + '\n\n' + msg
                : (cur ? cur + '\n\n' : '') + msg;
            $('#send_textarea').val(text).trigger('input');
            holdSendForEncounter(false);
            modal.fadeOut();
        });
    }
}

function endSoloAdventure() {
    toastr.info(t('toast_return'));
    try { whereRejoin(); } catch (e) { }
    mapState.isSolo = false;
    saveMapState();
    updateSoloBar();
    updateContextInjection();
    decorateAllChoices();

    const name = mapState.activeSubloc ? mapState.activeSubloc.name : '';
    $('#send_textarea').val(t('sys_end_solo', { name })).trigger('input');
}

function updateSoloBar() {
    let bar = $('#rpg-solo-bar');
    if (bar.length === 0) {
        $('body').append(`<div id="rpg-solo-bar"></div>`);
        bar = $('#rpg-solo-bar');
    }

    if (!settings.enabled || !mapState.isSolo || !mapState.activeSubloc) {
        bar.fadeOut(); return;
    }

    bar.html(`
        <div class="rpg-solo-title"><i class="fa-solid fa-shoe-prints"></i> ${t('solo_title')}</div>
        <div class="rpg-solo-loc">${t('solo_at')} <b>${escapeHtml(mapState.activeSubloc.name)}</b></div>
        <button id="rpg-end-solo" class="rpg-solo-return"><i class="fa-solid fa-arrow-left-long"></i> ${t('btn_return_char')}</button>
    `);
    bar.fadeIn();

    $('#rpg-end-solo').off('click').on('click', endSoloAdventure);
}

// The original explore rule, word for word — only the place, description and language
// became {ROOM} {DESC} {LANG} so it can be edited in the settings.
const EXPLORE_RULE_DEFAULT = `[CRITICAL SYSTEM RULE: Active Location is "{ROOM}". Description: "{DESC}".
The main character is ABSENT from this scene. You are temporarily FORBIDDEN from acting, speaking, or generating thoughts as the character.
Instead, you must act as the WORLD STORYTELLER / GAME MASTER.
Describe the player's immediate surroundings in "{ROOM}".
Let them explore, search drawers, meet local NPCs, or encounter small RPG challenges.
{LANG} Provide choices or ask what the player does next.]`;

const CHOICES_PROMPT_DEFAULT = `You help the player of an interactive story choose their next move.
Read the latest messages and suggest {N} short, distinct actions the player could take right now — from the player's side, fitting the place, the moment and what just happened. Make them different in kind: careful, bold, social, curious. One sentence each, at most 15 words, no numbering.
{LANG}
Output strictly JSON: { "options": ["...", "..."] }`;

// where the map context goes: the top of the prompt (as always), or the chat at the map depth
function injPos() { return settings.inChat ? 1 : 2; }
function updateContextInjection() {
    try { updateOverheardInjection(); updateWhereaboutsInjection(); } catch (e) { }
    try { updateTrialInjection(); } catch (e) { }
    if (!settings.enabled || settings.injectDepth < 0) {
        try { setExtensionPrompt(SOLO_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); } catch (e) { }
        return;
    }

    let openRooms = [];
    let lockedRooms = [];

    const activeBlocks = getActiveBlocks();
    activeBlocks.forEach(b => {
        (b.locations || []).forEach(l => {
            (l.sublocs || []).forEach(s => {
                if (s.locked) lockedRooms.push(s.name); else openRooms.push(s.name);
            });
        });
    });

    let text = `\n[Map Context: Active Location: "${mapState.activeSubloc ? mapState.activeSubloc.name : 'None'}". Available places: ${openRooms.join(', ')}. Locked places: ${lockedRooms.join(', ')}]\n`;
    /* The Scene Card moved on and the map was not moved with it (the note was put off, or it is set to ask).
       The map must not tell the model an old room — "the water tower" while they ride a train, with
       "Felix's study" offered as a place to walk to. Code only:
       - the card's place is another room of this map: that room is named as the active one;
       - the card's place is on no map at all (a train, a road): only that, no rooms to walk to.
       Exploring alone and "Follow the Scene Card: off" keep the map's own word, as before. */
    const away = sceneAway();
    if (away && away.kind === 'room') text = `\n[Map Context: Active Location: "${away.name}". Available places: ${openRooms.join(', ')}. Locked places: ${lockedRooms.join(', ')}]\n`;
    else if (away && away.kind === 'off') text = `\n[Map Context: Right now the story is away from the mapped places: "${away.loc}". The rooms of the map are not here.]\n`;

    /* BUG FIX (1.7.0). The explore rule used to ride in the same injection as the map
       context, at position 2 — BEFORE_PROMPT, the very top of the prompt, ahead of the
       system prompt and the card. Depth is ignored there, so a long or stubborn card
       simply outweighed a rule the model read thousands of tokens earlier; pasting the
       same words into a message worked because there they sat at the very end.
       The rule now goes into the chat itself, at its own depth (Settings → Exploring
       alone), next to the latest messages. Its words are editable there; the default is
       the original rule. The map context stays exactly where it was. */
    let solo = '';
    if (mapState.isSolo && mapState.activeSubloc) {
        const ex = settings.explore || defaultSettings.explore;
        const tpl = String(ex.rule || '').trim() ? ex.rule : EXPLORE_RULE_DEFAULT;
        solo = '\n' + tpl.split('{ROOM}').join(mapState.activeSubloc.name)
            .split('{DESC}').join(mapState.activeSubloc.desc || 'A simple room.')
            .split('{LANG}').join(t('inject_solo_lang'));
        // only when the main model is asked to write the choices itself
        if (ex.choicesFrom === 'main') solo += `\n[End EVERY reply with ${ex.count || 4} choices for what the player can do next, each on its own line in exactly this form: [A] … [B] … — short actions, and nothing after them.]`;
        solo += '\n';
    }

    setExtensionPrompt(PROMPT_KEY, text, injPos(), settings.injectDepth, false, extension_prompt_roles.SYSTEM);
    setExtensionPrompt(SOLO_KEY, solo, 1, (settings.explore || defaultSettings.explore).depth, false, extension_prompt_roles.SYSTEM);
}

/* ============================================================
   CHOICES AS BUTTONS (1.7.0)
   While exploring alone, the storyteller ends each reply with [A]…[D]. Those lines
   are shown as buttons in the message itself — the message text in the chat is
   never changed, only how it is drawn — plus a field for a move of your own.
   A press sends "[B] …" as your message. Only replies written during exploration
   are touched, and only the newest one can be answered.
   ============================================================ */
const CHOICE_RE = /^\s*(?:[-*•–]\s*)?(?:\*\*|__|\*|_)?\s*[\[(]?\s*([A-FА-Е]|[1-6])\s*[\])\.:]\s*(?:\*\*|__|\*|_)?\s*(.+?)\s*(?:\*\*|__|\*|_)?\s*$/u;
function parseChoices(mes) {
    const lines = String(mes || '').replace(/\r/g, '').split('\n');
    let end = lines.length - 1;
    while (end >= 0 && !lines[end].trim()) end--;
    const found = [];
    let i = end;
    for (; i >= 0; i--) {
        const l = lines[i];
        if (!l.trim()) { if (found.length) continue; else break; }
        // a line can be wrapped in emphasis as a whole: "*- [A] …*", "_- [B] …_"
        const m = CHOICE_RE.exec(l) || CHOICE_RE.exec(l.replace(/^\s*(?:\*\*|__|\*|_)(?=\s*[-•–]\s*[\[(]?\s*(?:[A-FА-Е]|[1-6])\s*[\])\.:])/u, ''));
        if (!m) break;
        found.unshift({ key: m[1].toUpperCase(), text: m[2].replace(/^[*_]+|[*_]+$/g, '').trim() });
    }
    if (found.length < 2 || found.length > 6) return null;
    // the keys must run in order within one kind (A B C… / А Б В… / 1 2 3…) — a list in the story is not a menu
    const ORDERS = ['ABCDEF', 'АБВГДЕ', '123456'];
    const kind = ORDERS.find(o => o.includes(found[0].key));
    for (let k = 1; k < found.length; k++) {
        if (kind.indexOf(found[k].key) !== kind.indexOf(found[k - 1].key) + 1) return null;
    }
    let cut = i + 1;
    // an optional question just above the choices ("What do you do next?")
    let head = '';
    let j = i;
    while (j >= 0 && !lines[j].trim()) j--;
    if (j >= 0) {
        const h = lines[j].trim().replace(/^[*_]+|[*_]+$/g, '').trim();
        if (h.length <= 80 && /[?:？]$/.test(h)) { head = h; cut = j; }
    }
    return { before: lines.slice(0, cut).join('\n').replace(/\s+$/, ''), head, options: found };
}
function trialMsgSet() {
    if (!Array.isArray(mapState.trialMsgIds)) mapState.trialMsgIds = [];
    return mapState.trialMsgIds;
}
// choices under the replies of a running trial, as when exploring alone (the second model writes them)
function trialChoicesNow() {
    try { const ex = settings.explore || defaultSettings.explore; return ex.choicesFrom !== 'off' && !!activeTrial(); } catch (e) { return false; }
}
function soloMsgSet() {
    if (!Array.isArray(mapState.soloMsgIds)) mapState.soloMsgIds = [];
    return mapState.soloMsgIds;
}
function choiceGenerating() { try { return $('#mes_stop').is(':visible'); } catch (e) { return false; } }
// a short fingerprint of a reply: choices belong to THIS text, not to a later swipe of it
function mesHash(text) {
    let h = 2166136261 >>> 0;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36) + ':' + s.length;
}
const choiceLoading = new Set();   // message ids being asked about right now
const choiceFailed = new Set();
/* In a group, several characters answer one after another. Choices and the step check wait for the round
   to end and are made once, for its last reply: no sets that die a second later, no paid requests for them. */
async function groupRoundSettled(id) {
    if (!isGroupChat()) return true;
    const myChat = getContext().chatId;
    let calm = 0;
    for (let i = 0; i < 600 && calm < 3; i++) {
        await new Promise(r => setTimeout(r, 300));
        if (!ownsChat(myChat)) return false;
        calm = choiceGenerating() ? 0 : calm + 1;
    }
    const chat = getContext().chat || [];
    for (let i = chat.length - 1; i >= 0; i--) { const m = chat[i]; if (m && !m.is_system) return i === id && !m.is_user; }
    return false;
}
async function suggestChoicesAuto(id) {
    if (!(await groupRoundSettled(id))) return;
    return suggestChoices(id);
}
async function suggestChoices(id) {
    const ex = settings.explore || defaultSettings.explore;
    const ctx = getContext();
    const myChat = ctx.chatId;
    const m = ctx.chat && ctx.chat[id];
    if (!m || m.is_user || choiceLoading.has(id)) return;
    const hash = mesHash(m.mes);
    choiceLoading.add(id); choiceFailed.delete(id);
    decorateChoices(id);
    try {
        const from = Math.max(0, id + 1 - (ex.scan || 6));
        const lines = ctx.chat.slice(from, id + 1).filter(x => x && !x.is_system)
            .map(x => `${x.name}: ${String(x.mes || '').replace(/\s+/g, ' ').trim().slice(0, 1500)}`).join('\n\n');
        const sub = mapState.activeSubloc;
        const sys = (String(ex.prompt || '').trim() ? ex.prompt : CHOICES_PROMPT_DEFAULT)
            .split('{N}').join(String(ex.count || 4)).split('{LANG}').join(t('ai_lang_text'));
        // during a trial the choices know its step
        let stepLine = '';
        try {
            const a = (trialMsgSet().includes(id) || mapState.isSolo) ? activeTrial() : null;
            const st = a ? trialStepNow(a.tr) : null;
            if (st) stepLine = `Current trial step: ${st.goal}.${st.hint ? ` Hint: ${st.hint}.` : ''} Offer at least one action that moves this step forward.\n\n`;
        } catch (e) { stepLine = ''; }
        // your skills from the RPG Vitals tree, when they are awake: one choice may use one of them
        let skillLine = '';
        try {
            const v = window.RPG && window.RPG.vitals;
            const list = v && v.available && typeof v.skillsNow === 'function' ? v.skillsNow() : [];
            if (list.length) skillLine = `Skills ${ctx.name1 || 'the player'} can use now: ${list.map(x => `${x.name}${x.desc ? ' — ' + x.desc : ''}`).join('; ').slice(0, 1500)}. When one fits the moment and moves the story, one choice may use it: begin that choice with the skill's name in brackets, like "[Name] …".\n\n`;
        } catch (e) { skillLine = ''; }
        const user = `${sub ? `Place: "${sub.name}" — ${sub.desc || ''}\n\n` : ''}${stepLine}${skillLine}Latest messages:\n${lines}`;
        const opts = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.options || raw.choices || raw.actions));
            if (!Array.isArray(arr)) return null;
            const clean = arr.map(o => typeof o === 'string' ? o : (o && (o.text || o.action || o.option)))
                .filter(o => typeof o === 'string' && o.trim() && !isJunkText(o)).map(o => o.replace(/^\s*(?:\[?[A-FА-Е1-6][\])\.:]\s*)/u, '').trim().slice(0, 300));
            return clean.length >= 2 ? clean.slice(0, ex.count || 4) : null;
        }, 'choices', { model: String(ex.model || '').trim() || undefined });
        if (!ownsChat(myChat)) return;
        const live = getContext().chat[id];
        if (!opts || !live || mesHash(live.mes) !== hash) { if (!opts) choiceFailed.add(id); return; }
        if (!live.extra) live.extra = {};
        live.extra.rpg_map_choices = { h: hash, options: opts };
        saveChatDebounced();
    } catch (e) {
        console.warn('[RPG Map] choices failed', e);
        choiceFailed.add(id);
    } finally {
        choiceLoading.delete(id);
        decorateChoices(id);
    }
}
function decorateChoices(id) {
    try {
        if (!settings.enabled) return;
        id = Number(id);
        const inTrial = trialMsgSet().includes(id);
        if (!soloMsgSet().includes(id) && !inTrial) return;
        const ex = settings.explore || defaultSettings.explore;
        if (ex.choicesFrom === 'off') return;
        const fromModel2 = ex.choicesFrom === 'model2' || inTrial;
        const ctx = getContext();
        const m = ctx.chat && ctx.chat[id];
        if (!m || m.is_user || m.is_system) return;
        const el = document.querySelector(`#chat .mes[mesid="${id}"] .mes_text`);
        if (!el || el.querySelector('textarea')) return;           // being edited right now
        el.querySelectorAll(':scope > .rpg-choices').forEach(n => n.remove());
        const last = ctx.chat.length - 1;
        const live = id === last && (mapState.isSolo || (inTrial && !!activeTrial()));
        const next = ctx.chat[id + 1];
        const chosenText = next && next.is_user ? String(next.mes || '') : '';
        // 1) choices written in the reply itself — the list is drawn as buttons in its place
        const parsed = parseChoices(m.mes);
        let options = null, head = '', replaceText = false;
        if (parsed) { options = parsed.options; head = parsed.head; replaceText = true; }
        // 2) choices from the second model, stored with the reply they belong to
        else if (fromModel2) {
            const st = m.extra && m.extra.rpg_map_choices;
            if (st && st.h === mesHash(m.mes) && Array.isArray(st.options)) options = st.options.map((txt, i) => ({ key: 'ABCDEF'[i], text: txt }));
        }
        let panel;
        if (options) {
            const chosen = (/^\s*\[([A-FА-Г1-6])\]/u.exec(chosenText) || [])[1] || '';
            panel = `<div class="rpg-choices${live ? '' : ' done'}" data-mesid="${id}">
                <div class="rpg-choices-head"><i class="fa-solid fa-shoe-prints"></i> <span>${escapeHtml(head || t('choices_title'))}</span>
 ${live && !replaceText && fromModel2 ? `<i class="fa-solid fa-rotate rpg-choices-again" title="${escapeHtml(t('choices_again'))}"></i>` : ''}</div>
                ${options.map(o => { const sk = choiceSkill(o.text); const br = sk ? null : /^\s*\[([^\]]{1,60})\]\s*(.*)$/s.exec(o.text); return `<button class="rpg-choice${chosen === o.key ? ' chosen' : ''}${sk ? ' skill' : ''}" data-key="${escapeHtml(o.key)}"${sk ? ` data-skill="${escapeHtml(sk.id)}" title="${escapeHtml(t('choice_skill_t', { name: sk.name }))}"` : ''} ${live ? '' : 'disabled'}>
                    <span class="rpg-choice-key">${sk ? '✦' : escapeHtml(o.key)}</span><span class="rpg-choice-text">${sk ? `<b class="rpg-choice-sk">${escapeHtml(sk.name)}</b> ${escapeHtml(sk.rest)}` : br ? `<b class="rpg-choice-sk">${escapeHtml(br[1].trim())}</b> ${escapeHtml(br[2].trim())}` : escapeHtml(o.text)}</span></button>`; }).join('')}
            </div>`;
        } else if (live && fromModel2) {
            panel = choiceLoading.has(id)
                ? `<div class="rpg-choices wait" data-mesid="${id}"><i class="fa-solid fa-feather-pointed fa-beat-fade"></i> ${escapeHtml(t('choices_loading'))}</div>`
                : `<div class="rpg-choices wait" data-mesid="${id}"><button class="rpg-choices-ask"><i class="fa-solid fa-shoe-prints"></i> ${escapeHtml(t('choices_retry'))}</button></div>`;
        } else return;
        if (replaceText) {
            const fmt = typeof ctx.messageFormatting === 'function'
                ? ctx.messageFormatting(parsed.before, m.name, false, false, id)
                : escapeHtml(parsed.before).replace(/\n/g, '<br>');
            el.innerHTML = fmt + panel;
        } else {
            el.insertAdjacentHTML('beforeend', panel);
        }
    } catch (e) { console.warn('[RPG Map] choices', e); }
}
function decorateAllChoices() {
    const ids = [...new Set(soloMsgSet().concat(trialMsgSet()))];
    if (!ids.length) return;
    const len = (getContext().chat || []).length;
    ids.filter(id => id < len).forEach(decorateChoices);
}
// a choice that begins with "[Skill name]" is the use of that skill (only the skills awake now)
function choiceSkill(text) {
    const m = /^\s*\[([^\]]{1,60})\]\s*(.*)$/s.exec(String(text || ''));
    if (!m) return null;
    try {
        const v = window.RPG && window.RPG.vitals;
        const list = v && typeof v.skillsNow === 'function' ? v.skillsNow() : [];
        const want = m[1].trim().toLowerCase();
        const sk = list.find(x => String(x.name).trim().toLowerCase() === want);
        return sk ? { id: sk.id, name: sk.name, rest: m[2].trim() } : null;
    } catch (e) { return null; }
}
function sendChoice(text) {
    const msg = String(text || '').trim();
    if (!msg) return;
    if (choiceGenerating()) { toastr.info(t('choices_busy')); return; }
    $('#send_textarea').val(msg).trigger('input');
    $('#send_but').trigger('click');
}
$(document).off('click.rpgChoice').on('click.rpgChoice', '.rpg-choices .rpg-choice', function (e) {
    e.preventDefault();
    if (this.disabled) return;
    if (choiceGenerating()) { toastr.info(t('choices_busy')); return; }   // nothing is chosen until it can be sent
    const box = this.closest('.rpg-choices');
    const key = this.dataset.key;
    let text = this.querySelector('.rpg-choice-text')?.textContent || '';
    // a skill: its price is paid first; if it cannot be (cooling down, no mana) nothing is sent
    if (this.dataset.skill) {
        const v = window.RPG && window.RPG.vitals;
        if (!v || typeof v.useSkill !== 'function' || !v.useSkill(this.dataset.skill)) return;
        const name = this.querySelector('.rpg-choice-sk')?.textContent || '';
        text = name ? `«${name}»: ${text.slice(name.length).trim()}` : text;
    }
    box.querySelectorAll('.rpg-choice').forEach(b => { b.disabled = true; });
    this.classList.add('chosen');
    sendChoice(`[${key}] ${text}`);
});
$(document).off('click.rpgChoiceAsk').on('click.rpgChoiceAsk', '.rpg-choices .rpg-choices-ask, .rpg-choices .rpg-choices-again', function (e) {
    e.preventDefault();
    const id = Number(this.closest('.rpg-choices')?.dataset.mesid);
    if (Number.isFinite(id)) suggestChoices(id);
});

// === MAP IMPORT & EXPORT ===
function downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Light export: only structure + image references (small, same-device backup)
function exportMap() {
    downloadJson(mapState.maps, 'rpg_map_profile.json');
    toastr.success(t('toast_exported'));
}

// Full export: inline the actual image bytes (from IndexedDB) so the file is
// portable to another device / share. Larger file, but self-contained.
async function exportMapFull() {
    toastr.info(t('toast_bundling'));
    try {
        const maps = JSON.parse(JSON.stringify(mapState.maps));
        for (const map of maps) {
            for (const b of (map.blocks || [])) {
                for (const l of (b.locations || [])) {
                    for (const s of (l.sublocs || [])) {
                        if (s.image && String(s.image).startsWith('idb:')) {
                            const data = await idbGet(String(s.image).slice(4));
                            s.image = data || null;   // embed the data URL, or drop if missing
                            delete s.imageKey;
                        }
                        const inline = async obj => { if (!obj) return; for (const k of Object.keys(obj)) { const r = obj[k]; if (String(r).startsWith('idb:')) { const d = await idbGet(String(r).slice(4)); if (d) obj[k] = d; else delete obj[k]; } } };
                        await inline(s.timeImages);
                        await inline(s.seasonImages);
                        if (s.seasonTimes) for (const k of Object.keys(s.seasonTimes)) await inline(s.seasonTimes[k]);
                    }
                }
            }
        }
        downloadJson(maps, 'rpg_map_profile_full.json');
        toastr.success(t('toast_exported'));
    } catch (e) { console.error('Full export error:', e); toastr.error(t('toast_export_fail')); }
}

function importMap() {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json';
    fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            (async () => {
                try {
                    const importedMaps = JSON.parse(event.target.result);
                    if (!Array.isArray(importedMaps)) { toastr.error(t('toast_import_bad')); return; }

                    // If a file carries inlined images (data URLs), move them back
                    // into IndexedDB so the running map state stays lightweight.
                    for (const map of importedMaps) {
                        for (const b of (map.blocks || [])) {
                            for (const l of (b.locations || [])) {
                                for (const s of (l.sublocs || [])) {
                                    if (s.image && !/^(data:image\/|https?:\/\/|idb:)/i.test(String(s.image))) { delete s.image; delete s.imageKey; }
                                    if (s.image && String(s.image).startsWith('data:')) {
                                        const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                                        await idbSet(key, s.image);
                                        s.image = 'idb:' + key;
                                        s.imageKey = key;
                                    }
                                    const toIdb = async (obj, allowed) => {
                                        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
                                        for (const k of Object.keys(obj)) {
                                            const r = obj[k];
                                            if (!allowed.includes(k) || typeof r !== 'string' || !/^(data:image\/|https?:\/\/)/i.test(r)) { delete obj[k]; continue; }
                                            if (r.startsWith('data:')) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, r); obj[k] = 'idb:' + key; }
                                        }
                                        return true;
                                    };
                                    if (s.seasonImages && !(await toIdb(s.seasonImages, SEASONS))) delete s.seasonImages;
                                    if (s.seasonTimes && typeof s.seasonTimes === 'object' && !Array.isArray(s.seasonTimes)) { for (const k of Object.keys(s.seasonTimes)) { if (!SEASONS.includes(k) || !(await toIdb(s.seasonTimes[k], TOD_PARTS))) delete s.seasonTimes[k]; } } else delete s.seasonTimes;
                                    if (s.timeImages && typeof s.timeImages === 'object') for (const p of Object.keys(s.timeImages)) {
                                        const r = s.timeImages[p];
                                        if (!TOD_PARTS.includes(p) || typeof r !== 'string' || !/^(data:image\/|https?:\/\/)/i.test(r)) { delete s.timeImages[p]; continue; }
                                        if (r.startsWith('data:')) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, r); s.timeImages[p] = 'idb:' + key; }
                                    }
                                }
                            }
                        }
                    }

                    mapState.maps = importedMaps;
                    // an imported map is a built map: nothing may build over it on the next load
                    if (importedMaps.some(m => m && Array.isArray(m.blocks) && m.blocks.length)) mapState.mapGenerated = true;
                    mapState.activeMapIndex = 0;
                    mapState.activeBlockIndex = 0;
                    saveMapState();
                    renderMapTree();
                    toastr.success(t('toast_imported'));
                } catch (err) { console.error('Import error:', err); toastr.error(t('toast_import_err')); }
            })();
        };
        reader.readAsText(file);
    };
    fileInput.click();
}

// === MAP UI RENDER ===
function renderMapUI() {
    const context = getContext();
    const inChat = !!context.chatId; // hide the floating button on the ST welcome screen

    let container = $('#rpg-buttons-container');
    if (container.length === 0) {
        container = $('<div id="rpg-buttons-container" style="position:fixed; bottom:20px; right:20px; display:flex; gap:15px; z-index:3000;"></div>');
        $('body').append(container);
    }

    let btn = $('#rpg-map-btn');
    if (btn.length === 0) {
        btn = $(`<div class="rpg-floating-btn" id="rpg-map-btn" title="${t('modal_title')}" style="position:static; width:50px; height:50px; margin:0; display:flex;"><i class="fa-solid fa-map-location-dot"></i></div>`);
        container.prepend(btn);
    }
    btn.attr('title', t('modal_title'));

    // Clean up any old standalone ghosts
    $('#rpg-map-btn-standalone').remove();

    // Icon only appears inside a character chat, never on the home screen
    if (!settings.enabled || !inChat) {
        btn.hide();
        $('#rpg-map-modal').removeClass('visible');
        return;
    }
    btn.show();

    let modal = $('#rpg-map-modal');
    if (modal.length === 0) {
        $('body').append(`
            <div class="rpg-modal" id="rpg-map-modal">
                <div class="rpg-modal-header" id="rpg-map-drag">
                    <span><i class="fa-solid fa-map-location-dot"></i> ${t('modal_title')}</span>
                    <div style="display:flex; align-items:center;">
                        <span id="rpg-amb-brief" data-nodrag title="${t('amb_brief')}" style="display:none;cursor:pointer;font-size:13px;margin-right:4px;user-select:none;vertical-align:middle;">✎</span>
                        <span id="rpg-amb-badge" data-nodrag title="" style="display:none;cursor:pointer;font-size:16px;margin-right:6px;user-select:none;vertical-align:middle;"></span>
                        <select id="rpg-amb-pick" title="${t('amb_pick')}" style="display:none;font-size:11px;padding:1px 4px;margin-right:6px;vertical-align:middle;border-radius:6px;"></select>
                        <span id="rpg-mus-badge" data-nodrag title="" style="display:none;cursor:pointer;font-size:16px;margin-right:4px;user-select:none;vertical-align:middle;"></span>
                        <select id="rpg-mus-mood" title="${t('mus_mood')}" style="display:none;font-size:11px;padding:1px 4px;margin-right:4px;vertical-align:middle;border-radius:6px;"></select>
                        <span id="rpg-mus-reroll" data-nodrag title="${t('mus_reroll')}" style="display:none;cursor:pointer;font-size:14px;margin-right:4px;user-select:none;vertical-align:middle;">🎲</span>
                        <span id="rpg-mus-brief" data-nodrag title="${t('mus_brief')}" style="display:none;cursor:pointer;font-size:14px;margin-right:4px;user-select:none;vertical-align:middle;">✎</span>
                        <span id="rpg-mus-compose" data-nodrag title="${t('mus_compose')}" style="display:none;cursor:pointer;font-size:14px;margin-right:4px;user-select:none;vertical-align:middle;">🎼</span>
                        <span id="rpg-mus-save" data-nodrag title="${t('mus_save')}" style="display:none;cursor:pointer;font-size:14px;margin-right:8px;user-select:none;vertical-align:middle;">⭐</span>
                        <span id="rpg-mus-del" data-nodrag title="${t('mus_del')}" style="display:none;cursor:pointer;font-size:13px;margin-right:8px;user-select:none;vertical-align:middle;">🗑</span>
                        <button id="rpg-where-btn" type="button" data-nodrag title="${t('where_title')}">👥</button>
                        <button id="rpg-map-edit-toggle">${t('btn_editor')}</button>
                        <i class="fa-solid fa-xmark rpg-modal-close"></i>
                    </div>
                </div>
                <div class="rpg-map-pane-sw" role="tablist">
                    <button type="button" role="tab" data-pane="tree" class="on" aria-selected="true"><i class="fa-solid fa-list-ul"></i> ${t('pane_tree')}</button>
                    <button type="button" role="tab" data-pane="info" aria-selected="false"><i class="fa-solid fa-door-open"></i> ${t('pane_info')}</button>
                </div>
                <div class="rpg-map-body pane-tree">
                    <div class="rpg-map-left-panel">
                        <div id="rpg-map-tabs-holder"></div>
                        <div class="rpg-map-tree" id="rpg-map-tree-container"></div>
                    </div>
                    <div class="rpg-map-info-panel">
                        <div class="rpg-info-scroll" id="rpg-map-info-content">
                            <div class="rpg-quest-empty">${t('info_select_room')}</div>
                        </div>
                    </div>
                </div>
            </div>
        `);
        modal = $('#rpg-map-modal');
        makeModalDraggable(document.getElementById('rpg-map-modal'), document.getElementById('rpg-map-drag'));
    }

    btn.off('click').on('click', () => {
        renderMapTree();
        modal.toggleClass('visible');
    });
    $(document).off('click.rpgWhere').on('click.rpgWhere', '#rpg-where-btn', () => { renderWhereView(false); mapPane('info'); });
    $(document).off('click.rpgPane').on('click.rpgPane', '#rpg-map-modal .rpg-map-pane-sw button', function () { mapPane(this.dataset.pane); });
    // Delegated + namespaced, and scoped to OUR modal only: the previous blanket
    // $('.rpg-modal-close').off('click') stripped the Tavern engine's close
    // handlers from ITS modals too (they only kept working by luck).
    $(document).off('click.rpgMapClose').on('click.rpgMapClose', '#rpg-map-modal .rpg-modal-close', function () { $(this).closest('.rpg-modal').removeClass('visible'); });
}

// On a narrow screen the list of places and the room sheet take turns in one column;
// the switch only shows there (CSS), on a wide screen both stay side by side.
function mapPane(which) {
    const pane = which === 'info' ? 'info' : 'tree';
    $('#rpg-map-modal .rpg-map-body').removeClass('pane-tree pane-info').addClass('pane-' + pane);
    $('#rpg-map-modal .rpg-map-pane-sw button').each(function () {
        const on = this.dataset.pane === pane;
        this.classList.toggle('on', on);
        this.setAttribute('aria-selected', on ? 'true' : 'false');
    });
}

function makeModalDraggable(elmnt, handle) {
    if (!handle) return;
    handle.onmousedown = (e) => {
        if (e.target.closest('select, button, input, textarea, option, label, [data-nodrag]')) return;
        if (e.target.closest('.rpg-modal-close') || e.target.closest('#rpg-map-edit-toggle')) return;
        e.preventDefault();

        /* The canonical approach: remember how far the pointer is from the window's
           corner and keep that distance for the whole drag. Nothing is written to
           transform, which is what the opening animation and any scaling use — those
           overwrote each other and the window drifted the wrong way.

           Layout is measured once here and never during the drag; the writes are
           batched into a single animation frame. */
        const rect = elmnt.getBoundingClientRect();
        const shiftX = e.clientX - rect.left;
        const shiftY = e.clientY - rect.top;

        let x = rect.left, y = rect.top, queued = false;

        const paint = () => {
            queued = false;
            elmnt.style.left = x + 'px';
            elmnt.style.top = y + 'px';
        };

        elmnt.style.left = rect.left + 'px';
        elmnt.style.top = rect.top + 'px';

        const onMove = (ev) => {
            ev.preventDefault();
            x = ev.clientX - shiftX;
            y = ev.clientY - shiftY;
            if (!queued) { queued = true; requestAnimationFrame(paint); }
        };

        const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            paint();
        };

        document.addEventListener('mousemove', onMove, { passive: false });
        document.addEventListener('mouseup', onUp);
    };
}

// === SETTINGS MENU ===
/* ============================================================
   WHO IS WHERE — and listening at the door
   ------------------------------------------------------------
   A note per chat of where everyone is. Three sources, in this order:
     1. you      — a place you chose by hand is pinned: nothing overwrites it
     2. the map  — going together keeps companions with you; going alone
                   leaves them in the room you walked out of
     3. a model  — "Where is everyone?" reads the latest messages and moves
                   only those the text clearly places; silence changes nothing
   Someone in the same building can be overheard at the door; someone far
   away sends a letter from an informant. Whoever is with you cannot be
   eavesdropped on — they are standing next to you.
   ============================================================ */
const OVERHEARD_KEY = 'rpg_map_overheard';
const LETTERS_KEY = 'rpg_map_letters';   // letters go in on their own switch, at their own depth

// added to the "who is where" prompt only when someone lives their own life
const WHERE_FREE_RULE = `EXCEPTION — characters marked [FREE] live their own lives. If the messages do not place a FREE character, decide where they most plausibly are right now from who they are: their duties and work, habits and routine, the people they care about, the time of day and the weather if given. Their own room, their work, an errand, a walk, someone else's room — prefer the known rooms; otherwise a short place name. Do not put them with the player unless the messages show it. For every FREE character also add "doing": what they are doing there, in a few words. A character the story has locked up, tied, imprisoned, bedridden or otherwise kept in one place stays there until the messages show them leave: never move them by habit or routine.
Output for them: {"name":"","with_player":false,"room":"","elsewhere":"","doing":""}`;

const WHERE_PROMPT_DEFAULT = `You keep track of where the characters of a story are.
Read the latest messages. For each listed character, decide ONLY if the text clearly shows where they are right now:
- with the player (same room, or travelling together),
- in one of the known rooms (use the exact room name from the list),
- somewhere else, off the map (a short place name: a city, a building, a street).
If the messages do not show it clearly, leave that character out. Never guess, never invent.
Output strictly JSON: {"where":[{"name":"","with_player":false,"room":"","elsewhere":""}]}`;

const DOOR_PROMPT_DEFAULT = `You write a short scene the player overhears through a door. The player is NOT in the room, and the characters do not know anyone is listening.
Write what is happening in "{ROOM}" right now between the characters listed. Stay true to each character and to the story so far; if something was overheard here before, continue from it. Keep to small, private moments: plans, orders, worries, gossip, habits. Do not resolve the main plot, do not kill anyone, do not reveal major secrets outright — hints are welcome.
At most {N} lines. Each line is either speech ("say", with "who") or a short sound or action heard through the door ("act", third person).
{LANG}
Output strictly JSON: {"lines":[{"who":"Name","say":"..."},{"act":"..."}]}`;

const LETTER_PROMPT_DEFAULT = `You write a short report from a discreet informant about what a character has been doing far from the player, at "{PLACE}".
Past tense, 2–3 short paragraphs, plain and specific: where they went, whom they met, what they ordered or asked about. Stay true to the character and to the story so far; if there were earlier reports, continue from them. Small events only: do not resolve the main plot, do not kill anyone, do not reveal major secrets outright — hints are welcome.
{LANG}
Output strictly JSON: {"title":"","paragraphs":["",""],"sign":""}`;

// The same two, turned toward the character's OWN life. The door prompt is the author's
// own text, kept word for word.
const DOOR_PROMPT_OWN = `Write a short scene the player overhears through a door. The player is NOT in the room, and the characters don't know anyone is listening.

Write what is happening in "{ROOM}" right now — a glimpse into the characters' OWN lives: work, family, relationships, rivalries, routines, interests, worries, jokes, arguments, small victories, personal plans, and everyday problems.

Make it feel like a natural moment caught in progress, not a scripted quest hook. Characters can chat, tease, complain, disagree, gossip, get distracted, or continue an earlier conversation. Give them distinct personalities, relationships, and their own priorities. Mix mundane moments with occasional tension or meaningful developments. Not every scene needs a mystery, threat, debt, or dramatic revelation.

Maintain continuity with established events and previous overheard scenes when relevant. Let characters make their own decisions and deal with their own lives. The player may come up in passing, but must never become the focus. Don't force connections to the main plot or make every conversation foreshadow a quest.

Don't resolve the main plot, kill anyone, or reveal major secrets outright. Hints are fine; ordinary moments matter too.

At most {N} lines. Each line is either speech ("say", with "who") or a short sound/action heard through the door ("act", third person). Keep dialogue natural and varied; avoid exposition, repetitive dramatic pauses, and cryptic lines for their own sake.

{LANG}

Output strictly JSON: {"lines":[{"who":"Name","say":"..."},{"act":"..."}]}`;

const LETTER_PROMPT_OWN = `You write a short report from a discreet informant about a character's own life far from the player, at "{PLACE}".
The report is about the character and their affairs, not about the player: family and the people close to them, business and duties, quarrels and alliances, what they fear and what is coming for them soon. The player may be mentioned in passing at most. Past tense, 2–3 short paragraphs, plain and specific: where they went, whom they met, what they ordered, what weighed on them. Stay true to the character and to what the story has established; if there were earlier reports, continue from them. Do not resolve the main plot, do not kill anyone, do not reveal major secrets outright — hints are welcome.
{LANG}
Output strictly JSON: {"title":"","paragraphs":["",""],"sign":""}`;

/* A long card (4000 tokens is not rare) is condensed once, the way Character Lens
   keeps its analysis: stored per character with a stamp of the text it came from, so
   an edited card is condensed again and an unchanged one never twice. */
const BRIEF_PROMPT_DEFAULT = `Condense the character description below into a compact brief for a writer who will show this character in short, everyday scenes.
Keep only what the text states — never add, guess or embellish. Keep every name exactly as written.
Include, where the text gives them: who they are and what they do; their appearance; family and the people close to them, and their relationships with everyone the text mentions (names, and how they feel about each other); their present situation, goals and worries; habits, routine and interests; how they talk.
Aim for about {N} words, but never drop a relationship or the appearance to make it shorter.
Plain text, short lines, no headings. Write it in the same language as the description.
Output strictly JSON: {"brief":"..."}`;

const OH_PRESETS = { main: { door: DOOR_PROMPT_DEFAULT, letter: LETTER_PROMPT_DEFAULT }, own: { door: DOOR_PROMPT_OWN, letter: LETTER_PROMPT_OWN } };
// the prompt in use: a chosen template, or your own text ("custom"; an empty field falls back)
function ohPrompt(kind) {
    const oh = ohSettings();
    if (oh.preset === 'custom') {
        const v = kind === 'door' ? oh.doorPrompt : oh.letterPrompt;
        if (String(v || '').trim()) return v;
    }
    return (OH_PRESETS[oh.preset] || OH_PRESETS.main)[kind];
}

function ohSettings() {
    return settings.overhear || (settings.overhear = Object.assign({}, defaultSettings.overhear));
}
function whereState() {
    if (!mapState.where || typeof mapState.where !== 'object') mapState.where = {};
    if (!Array.isArray(mapState.whereExtra)) mapState.whereExtra = [];
    if (!Array.isArray(mapState.whereHidden)) mapState.whereHidden = [];
    if (!Array.isArray(mapState.ohNoInject)) mapState.ohNoInject = [];
    if (!Array.isArray(mapState.whereFree)) mapState.whereFree = [];
    if (!Array.isArray(mapState.overheard)) mapState.overheard = [];
    return mapState;
}
function nameKey(n) { return String(n || '').trim().toLowerCase().replace(/ё/g, 'е'); }
/* The same person written two ways — "Alex" on the card, "Alex (Lord
   Ashford)" in the diary, "Lord Victor" beside "Victor" — is one person. Brackets
   and titles are set aside; one name that is the first word of the other counts too. */
const NAME_TITLES = /^(?:lord|lady|sir|dame|mr|mrs|ms|miss|master|mistress|dr|doctor|prince|princess|king|queen|duke|duchess|earl|count|countess|baron|baroness|father|sister|brother|лорд|леди|сэр|мистер|миссис|мисс|мастер|доктор|принц|принцесса|король|королева|герцог|герцогиня|граф|графиня|барон|баронесса|отец|сестра|брат)\.?\s+/i;
function personBase(n) {
    let b = nameKey(n).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[«»"“”]/g, ' ').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < 2; i++) b = b.replace(NAME_TITLES, '');
    return b.trim();
}
function samePerson(a, b) {
    const x = personBase(a), y = personBase(b);
    if (!x || !y) return false;
    if (x === y) return true;
    const fx = x.split(' ')[0], fy = y.split(' ')[0];
    return (x === fy || y === fx) && Math.min(x.length, y.length) >= 3;
}

// NPC dossiers kept by the RPG Diary extension: {name, role, look, note}
// (read exactly the way Living Scene reads them)
function diaryNpcs() {
    try {
        const st = extension_settings['rpg_diary']?.chatStates?.[getContext().chatId];
        return Array.isArray(st?.npcs) ? st.npcs.filter(n => n && n.name) : [];
    } catch (e) { return []; }
}

/* Everyone who can be somewhere: the chat's characters, the diary's people, and the
   names you added. One card with several people in it: the diary or your own list
   supplies them. The player is never on it. */
function whereCast() {
    const ctx = getContext();
    const me = nameKey(ctx.name1);
    const out = [];
    const hidden = whereState().whereHidden.map(nameKey);
    const add = (name, src, desc, avatar) => {
        const n = String(name || '').trim();
        if (!n || (me && (nameKey(n) === me || samePerson(n, ctx.name1)))) return;
        const d = String(desc || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
        // a second spelling of someone already listed: kept as an alias, their notes joined
        const twin = out.find(c => samePerson(c.name, n));
        if (twin) {
            if (nameKey(twin.name) !== nameKey(n) && !twin.aliases.some(a => nameKey(a) === nameKey(n))) twin.aliases.push(n);
            if (d && !twin.desc.includes(d)) twin.desc = (twin.desc ? twin.desc + '\n' : '') + d;
            return;
        }
        out.push({ name: n, src, desc: d, aliases: [], avatar: avatar || '' });
    };
    // the whole card: a long one is condensed before it is sent (see ohPersonas)
    const card = ch => ch ? [ch.description, ch.personality].filter(Boolean).join('\n') : '';
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(x => x && x.id === selected_group);
        (g?.members || []).forEach(m => { const ch = characters.find(c => c.avatar === m || c.name === m); if (ch) add(ch.name, 'chat', card(ch), ch.avatar); });
    } else if (ctx.characterId !== undefined && characters[ctx.characterId]) {
        const ch = characters[ctx.characterId]; add(ch.name, 'chat', card(ch), ch.avatar);
    }
    diaryNpcs().forEach(n => add(n.name, 'diary', [n.role, n.note, n.look].filter(Boolean).join('; ')));
    whereState().whereExtra.forEach(n => add(n, 'you', ''));
    // hidden by you: off the list, wherever they came from (any of their spellings)
    return out.filter(c => ![c.name, ...c.aliases].some(n => hidden.includes(nameKey(n))));
}
function whereHiddenList() { return whereState().whereHidden.slice(); }

/* ---------- SEVERAL MAPS (1.10.5) ----------
   A room is a room ON A MAP. "Who is where" used to see only the map tab that was
   open: with the country house open, the Ashfords' city rooms did not exist — their list showed
   "with you" (a select with no matching room falls back to its first line), and the
   models were handed the country house's rooms only, so Leo carried tea from the city to Alex's
   bedroom. Every map now has an id; a place remembers its map; lists and prompts show
   all maps, each by name; the door is heard only on the same map, in the same building. */
function mapsList() { return Array.isArray(mapState && mapState.maps) ? mapState.maps : []; }
function ensureMapIds() {
    mapsList().forEach(m => { if (m && typeof m === 'object' && !m.id) m.id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); });
}
function activeMapId() { ensureMapIds(); const m = mapsList()[mapState.activeMapIndex]; return m ? m.id : ''; }
function mapById(id) { return id ? (mapsList().find(m => m && m.id === id) || null) : null; }
function mapNameOf(id) { const m = mapById(id); return m ? String(m.name || '') : ''; }
function multiMap() { return mapsList().filter(Boolean).length > 1; }
// the map you are on: where you last arrived, else the open tab
function hereMapId() { return (mapState.hereMap && mapById(mapState.hereMap)) ? mapState.hereMap : activeMapId(); }
// maps in the order a name is looked up: yours, the open one, the rest
function mapsByPreference(prefer) {
    ensureMapIds();
    const here = hereMapId(), act = activeMapId();
    const rank = m => (prefer && m.id === prefer ? 0 : m.id === here ? 1 : m.id === act ? 2 : 3);
    return mapsList().filter(Boolean).slice().sort((a, b) => rank(a) - rank(b));
}
// which map a stored place is on: its own mark, else the map holding that room (yours first)
const refMapSeen = new WeakMap();          // an unmarked place looked up once per draw, not per comparison
function refMap(ref) {
    if (!ref || !ref.room) return '';
    if (ref.map) return ref.map;
    const key = `${ref.room}|${ref.loc || ''}|${ref.block || ''}|${hereMapId()}|${mapsList().length}`;
    const seen = typeof ref === 'object' ? refMapSeen.get(ref) : null;
    if (seen && seen.key === key) return seen.id;
    let id = '';
    for (const m of mapsByPreference()) {
        for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || []))
            if (!id && s && s.name === ref.room && (l.name || '') === (ref.loc || '') && (b.name || '') === (ref.block || '')) id = m.id;
        if (id) break;
    }
    if (typeof ref === 'object') refMapSeen.set(ref, { key, id });
    return id;
}

// where a room sits: { room, loc, block, map } by the live tree
function roomRef(sub) {
    if (!sub) return null;
    const order = mapsByPreference();
    for (const m of order) for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || []))
        if (s === sub) return { room: s.name, loc: l.name || '', block: b.name || '', map: m.id };
    for (const m of order) for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || []))
        if (s && s.name === sub.name) return { room: s.name, loc: l.name || '', block: b.name || '', map: m.id };
    return { room: sub.name, loc: '', block: '', map: hereMapId() };
}
function findRoom(ref) {
    if (!ref || !ref.room) return null;
    const want = refMap(ref);
    let byName = null;
    for (const m of mapsByPreference(want)) for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || [])) {
        if (!s || s.name !== ref.room) continue;
        const hit = { sub: s, loc: l.name || '', block: b.name || '', map: m.id };
        if ((!want || m.id === want) && (l.name || '') === (ref.loc || '') && (b.name || '') === (ref.block || '')) return hit;
        if (!byName && (!want || m.id === want)) byName = hit;
    }
    return byName;
}
// every room of every map, each with its map
function allRooms() {
    const out = [];
    ensureMapIds();
    mapsList().forEach(m => m && (m.blocks || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
        if (s && s.name) out.push({ room: s.name, loc: l.name || '', block: b.name || '', sub: s, map: m.id, mapName: String(m.name || '') });
    }))));
    return out;
}
// the rooms as the models read them: grouped by building — and by map, when there are several
function roomsText(rooms, max = 3000) {
    const multi = multiMap();
    const g = {};
    rooms.forEach(r => {
        const place = r.loc ? `${r.loc}${r.block ? ` (${r.block})` : ''}` : (r.block || '—');
        const k = multi ? `«${r.mapName || mapNameOf(r.map) || '?'}» map — ${place}` : place;
        (g[k] = g[k] || []).push(r.room);
    });
    return Object.entries(g).map(([k, v]) => `${k}: ${v.join(', ')}`).join('\n').slice(0, max);
}
function playerRef() { return mapState.activeSubloc ? roomRef(mapState.activeSubloc) : null; }

// what the note says: the stored entry, or the default — the chat's own characters
// are with you until something says otherwise, everyone else is unknown
function whereOf(name, cast) {
    const w = whereState().where[name];
    if (w && w.kind) {
        if (w.kind === 'room' && !w.map) { const m = refMap(w); if (m) w.map = m; }   // an older entry learns its map
        return w;
    }
    const c = (cast || whereCast()).find(x => nameKey(x.name) === nameKey(name));
    return { kind: c && c.src === 'chat' ? 'you' : 'unknown', by: 'map' };
}
function setWhere(name, entry) {
    const prev = whereState().where[name];
    const next = Object.assign({ at: (getContext().chat || []).length }, entry);
    /* Someone held in one place (locked up, tied, bedridden) stays held while they stay there, and
       when you yourself move them (another cell). Moved by the story somewhere else: they got out. */
    if (prev && prev.held && entry.held === undefined) {
        const samePlace = prev.kind === next.kind && (next.kind === 'room' ? sameRoom(prev, next) : next.kind === 'away' ? String(prev.text || '') === String(next.text || '') : false);
        if (!(samePlace || (next.by === 'you' && (next.kind === 'room' || next.kind === 'away')))) delete next.held;
        else next.held = true;
    }
    if (next.kind !== 'room' && next.kind !== 'away') delete next.held;
    if (next.held !== true) delete next.held;
    whereState().where[name] = next;
}
function sameRoom(a, b) {
    if (!(a && b && a.room === b.room && (a.loc || '') === (b.loc || '') && (a.block || '') === (b.block || ''))) return false;
    const ma = refMap(a), mb = refMap(b);
    return !ma || !mb || ma === mb;        // the same name on two maps is two rooms
}
function sameBuilding(a, b) {
    if (!(a && b && (a.loc || '') === (b.loc || '') && (a.block || '') === (b.block || ''))) return false;
    const ma = refMap(a), mb = refMap(b);
    return !ma || !mb || ma === mb;
}

/* Door, letter, or nothing. Next to you: nothing. Same building: the door.
   Anywhere else — another house on the map, or off it — a letter. */
function overhearMode(w, meRef) {
    if (!w || w.kind === 'you' || w.kind === 'unknown') return null;
    if (w.kind === 'away') return 'letter';
    if (w.kind === 'room') {
        const me = meRef !== undefined ? meRef : playerRef();
        if (me && sameRoom(me, w)) return null;
        if (!me) {
            const blk = getActiveBlocks()[mapState.activeBlockIndex];
            const wm = refMap(w);
            return blk && blk.name === w.block && (!wm || wm === activeMapId()) ? 'door' : 'letter';
        }
        // another map is another city: a letter, even from a house of the same name
        return sameBuilding(me, w) ? 'door' : 'letter';
    }
    return null;
}
function whereLabel(w) {
    if (!w) return t('where_unknown');
    if (w.kind === 'you') return t('where_with_you');
    if (w.kind === 'room') {
        const base = w.loc ? `${w.room} · ${w.loc}` : w.room;
        // a room on another map than yours says which map
        const m = multiMap() ? refMap(w) : '';
        return m && m !== hereMapId() && mapNameOf(m) ? `${base} · ${mapNameOf(m)}` : base;
    }
    if (w.kind === 'away') return w.text || t('where_away');
    return t('where_unknown');
}
// everyone standing in that room (who you could hear through its door)
function whoIsIn(ref) {
    return whereCast().map(c => c.name).filter(n => { const w = whereOf(n); return w.kind === 'room' && sameRoom(w, ref); });
}

/* The place, by name — not only its description. Told only "an apartment with a
   balcony", a model put Mark in HIS apartment when he was at Cairo's. */
function placeBlock(place) {
    const name = place.room || place.text || '';
    const city = place.room && multiMap() ? mapNameOf(refMap(place)) : '';
    const where = [place.loc, place.block, city].filter(x => x && x !== name).join(', ');
    return `THE PLACE (where they are right now): «${name}»${where ? ` — ${where}` : ''}${place.desc ? `\n${place.desc}` : ''}`;
}
// the date, the time and the weather, from RPG Scene Card — only when you ask for it
function sceneClock() {
    if (!ohSettings().sceneTime) return '';
    try {
        const sc = window.RPG && window.RPG.scene;
        const d = sc && sc.available && typeof sc.get === 'function' ? sc.get() : null;
        if (!d) return '';
        const parts = [d.date, d.time, d.weather].map(x => String(x || '').trim()).filter(Boolean);
        return parts.length ? `NOW: ${parts.join(' · ')}` : '';
    } catch (e) { return ''; }
}
function isFree(name) { return whereState().whereFree.some(n => samePerson(n, name)); }

/* ---------- the map moves people along ---------- */
// called with the room you are leaving, before the move
function whereOnTravel(prev, goingAlone, wasSolo) {
    whereState();
    const cast = whereCast().map(c => c.name);
    if (goingAlone) {
        // whoever was with you stays where you left them
        if (!prev) return;
        cast.forEach(n => { if (whereOf(n).kind === 'you') setWhere(n, { kind: 'room', room: prev.room, loc: prev.loc, block: prev.block, by: 'map', left: true }); });
    } else if (wasSolo) {
        // "call the character here": the ones you left come to you
        whereRejoin();
    }
}
function whereRejoin() {
    whereCast().map(c => c.name).forEach(n => { const w = whereOf(n); if (w.left) setWhere(n, { kind: 'you', by: 'map' }); });
}

/* ---------- "Where is everyone?" ---------- */
let whereBusy = false;
let whereSince = 0;              // replies since the last automatic look
async function whereAsk(silent = false) {
    if (whereBusy) return false;
    if (apiProblem()) { if (!silent) toastr.warning(apiProblem()); return false; }
    const oh = ohSettings();
    const ctx = getContext();
    const myChat = ctx.chatId;
    const cast = whereCast();
    if (!cast.length) { if (!silent) toastr.info(t('where_nobody')); return false; }
    whereBusy = true; whereSince = 0;
    $('#rpg-where-ask').addClass('busy').prop('disabled', true);
    try {
        const chat = (ctx.chat || []).filter(m => m && !m.is_system);
        const tail = chat.slice(-Math.max(4, oh.scan || 30))
            .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 700)}`).join('\n\n');
        // a free one may cross to another map only when the chat names where they went
        const tailKey = nameKey(tail);
        const chatSaysTravel = (c, next) => [mapNameOf(next.map), next.loc, next.block].some(x => x && nameKey(x).length >= 3 && tailKey.includes(nameKey(x)));
        const roomsTxt = roomsText(allRooms());
        const me = playerRef();
        // the ones living their own lives may be placed even when the chat is silent about them —
        // unless their routine already says where they are at this part of the day
        // …and never someone who is with you: the model may only move them on the chat's word
        const freeNow = c => { const w = whereOf(c.name, cast); return isFree(c.name) && w.by !== 'you' && w.kind !== 'you' && !w.held && !routineCovers(c.name); };
        const known = cast.map(c => { const w = whereOf(c.name, cast); return `- ${c.name}${c.aliases.length ? ` (also: ${c.aliases.join(', ')})` : ''} — now noted: ${whereLabel(w)}${w.plan ? `; plans: ${w.plan.text}` : ''}${freeNow(c) ? ' [FREE]' : ''}`; }).join('\n');
        const free = cast.filter(freeNow).map(c => c.name);
        let sys = (String(oh.wherePrompt || '').trim() ? oh.wherePrompt : WHERE_PROMPT_DEFAULT);
        if (free.length) sys += `\n\n${WHERE_FREE_RULE}`;
        const clock = sceneClock();
        const personas = free.length ? await ohPersonas(free) : '';
        if (!ownsChat(myChat)) return false;
        const user = `CHARACTERS:\n${known}\n\n${free.length ? `WHO THE FREE ONES ARE:\n${personas}\n\n` : ''}KNOWN ROOMS:\n${roomsTxt || '(none)'}\n\nTHE PLAYER IS IN: ${me ? `${me.room}${me.loc ? ` (${me.loc})` : ''}${multiMap() && mapNameOf(me.map) ? ` — «${mapNameOf(me.map)}» map` : ''}` : 'unknown'}${clock ? `\n${clock}` : ''}\n\nLATEST MESSAGES:\n${tail}`;
        const list = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.where || raw.characters || raw.positions));
            return Array.isArray(arr) ? arr : null;
        }, 'where', { model: String(oh.model || '').trim() || undefined, maxTokens: 2000 });
        if (!ownsChat(myChat) || !list) return false;
        let moved = 0;
        const roomsAll = allRooms();
        // Living Scene's "Meanwhile": a cutaway reply shows others ELSEWHERE. Whoever was last seen in one
        // is not "with the player" on its word — the place it names wins, when the map knows that room.
        const cutSeen = {};      // nameKey -> place ('' when the cutaway gave none)
        for (const m of chat.slice(-Math.max(4, oh.scan || 30))) {
            const cut = m && m.extra && m.extra.rls_cutaway;
            const txt = nameKey(String(m && m.mes || ''));
            cast.forEach(c => {
                const keys = [c.name, ...c.aliases].map(nameKey).filter(k => k.length >= 2);
                const named = cut && Array.isArray(cut.names) && cut.names.some(n => keys.includes(nameKey(n)));
                if (named) cutSeen[nameKey(c.name)] = String(cut.place || '');
                else if (!cut && keys.some(k => txt.includes(k))) delete cutSeen[nameKey(c.name)];   // seen again in the player's scene
            });
        }
        list.forEach(e => {
            if (!e || typeof e !== 'object') return;
            const c = cast.find(x => nameKey(x.name) === nameKey(e.name)) || cast.find(x => x.aliases.some(a => nameKey(a) === nameKey(e.name)))
                || cast.find(x => e.name && samePerson(x.name, e.name)) || cast.find(x => nameKey(e.name) && nameKey(x.name).startsWith(nameKey(e.name)));
            if (!c) return;
            const cur = whereOf(c.name);
            if (cur.by === 'you') return;                       // your choice is pinned
            let next = null;
            const cutAt = cutSeen[nameKey(c.name)];
            if (cutAt !== undefined && (e.with_player === true || e.with_player === 'true')) {
                const r = cutAt ? roomByName(cutAt, roomsAll, refMap(cur) || '') : null;
                if (!r) return;                                 // a cutaway is not the player's room: leave them where they were
                e = { ...e, with_player: false, room: r.room };
            }
            if (e.with_player === true || e.with_player === 'true') next = { kind: 'you', by: 'model' };
            else if (e.room && String(e.room).trim()) {
                const r = roomByName(e.room, roomsAll, refMap(cur) || '');
                if (r) next = { kind: 'room', room: r.room, loc: r.loc, block: r.block, map: r.map, by: 'model' };
                else next = { kind: 'away', text: String(e.room).trim().slice(0, 80), by: 'model' };
            } else if (e.elsewhere && String(e.elsewhere).trim()) next = { kind: 'away', text: String(e.elsewhere).trim().slice(0, 80), by: 'model' };
            if (!next) return;
            // what they are doing there — kept for the free ones, shown in the list and sent to the door
            const doing = typeof e.doing === 'string' && !isJunkText(e.doing) ? e.doing.trim().slice(0, 200) : '';
            if (free.includes(c.name)) {
                next.by = 'life'; if (doing) next.doing = doing;
                // living their own life keeps them on their own map; crossing to another city
                // takes the story saying so (then they are not moved as "free" but by the chat)
                if (next.kind === 'room' && cur.kind === 'room' && refMap(cur) && next.map && next.map !== refMap(cur) && !chatSaysTravel(c, next)) return;
            }
            if (whereLabel(next) === whereLabel(cur) && next.kind === cur.kind && (next.doing || '') === (cur.doing || '')) return;
            setWhere(c.name, next); moved++;
        });
        saveMapState();
        if (!silent) toastr.info(moved ? t('where_updated', { n: moved }) : t('where_same'));
        refreshWorld();
        return true;
    } catch (e) {
        console.warn('[RPG Map] where failed', e);
        if (!silent) toastr.error(describeAiError(e));
        return false;
    } finally {
        whereBusy = false;
        $('#rpg-where-ask').removeClass('busy').prop('disabled', false);
    }
}
let whereTickKey = '';
function whereTick(id) {
    const oh = ohSettings();
    if (!settings.enabled || !oh.auto) return;
    // one reply counts once: a swipe or a regeneration of the same reply fires this again
    if (Number.isFinite(id)) { const k = `${getContext().chatId}#${id}`; if (k === whereTickKey) return; whereTickKey = k; }
    whereSince++;
    if (whereSince >= Math.max(2, oh.every || 10)) whereAsk(true);
}

/* ---------- the scene behind the door / the letter ---------- */
const ohBusy = new Set();
function estTokens(txt) { return Math.round(String(txt || '').length / 4); }
function briefKey(c) { return c.avatar ? `card:${c.avatar}` : `name:${personBase(c.name)}`; }
function briefStamp(c) { return mesHash(c.desc) + ':v2'; }   // v2: looks and relationships always in
// the condensed card, if one exists for exactly this text
function briefOf(c) {
    const b = (ohSettings().briefs || {})[briefKey(c)];
    return b && b.stamp === briefStamp(c) ? b.text : '';
}
async function makeBrief(c) {
    const oh = ohSettings();
    const myChat = getContext().chatId;
    const sys = (String(oh.briefPrompt || '').trim() ? oh.briefPrompt : BRIEF_PROMPT_DEFAULT)
        .split('{LOOKS}').join('').split('{N}').join('250');
    const text = await callAIShaped(sys, `CHARACTER: ${c.name}\n\n${c.desc}`, raw => {
        const v = raw && typeof raw === 'object' ? (raw.brief || raw.text || raw.summary) : raw;
        return typeof v === 'string' && v.trim() && !isJunkText(v) ? v.trim() : null;
    }, 'brief', { model: String(oh.model || '').trim() || undefined, maxTokens: 2000 });
    if (!text) return '';
    if (!oh.briefs || typeof oh.briefs !== 'object') oh.briefs = {};
    oh.briefs[briefKey(c)] = { text, stamp: briefStamp(c), name: c.name, date: new Date().toISOString() };
    saveSettings();
    if (ownsChat(myChat) && $('#rpg-oh-briefs-n').length) $('#rpg-oh-briefs-n').text(Object.keys(oh.briefs).length);
    return text;
}
// appearance from Character Lens, when it has one and you want it
function lensLooks(c) {
    try { return c.avatar ? String(extension_settings.character_lens?.cgProfiles?.[c.avatar]?.desc || '').trim() : ''; } catch (e) { return ''; }
}
async function ohPersonas(names) {
    const oh = ohSettings();
    const cast = whereCast();
    const out = [];
    for (const n of names) {
        const c = cast.find(x => nameKey(x.name) === nameKey(n));
        if (!c || !c.desc) { out.push(`- ${n}`); continue; }
        let text = c.desc;
        if (oh.compress !== false && estTokens(c.desc) > (oh.compressOver || 400)) {
            text = briefOf(c);
            if (!text) {
                try { text = await makeBrief(c); } catch (e) { console.warn('[RPG Map] brief failed', e); }
                if (!text) text = c.desc;                         // condensing failed: the whole card, not a cut-off half
            }
        }
        const looks = lensLooks(c);                           // appearance from Character Lens, always when it has one
        out.push(`- ${n}: ${text.replace(/\s*\n\s*/g, ' ')}${looks && !text.includes(looks) ? ` Looks: ${looks}` : ''}`);
    }
    return out.join('\n');
}
function ohPrevious(names, n = 2) {
    const keys = new Set(names.map(nameKey));
    return keepEnd(whereState().overheard.filter(o => (o.names || []).some(x => keys.has(nameKey(x)))).slice(-n)
        .map(o => o.kind === 'door'
            ? `[${o.place}] ` + (o.lines || []).map(l => l.who ? `${l.who}: ${l.say}` : `(${l.act})`).join(' / ')
            : `[${o.place}] ` + (o.paragraphs || []).join(' ')).join('\n'), 2500);
}
function ohStoryTail() {
    const oh = ohSettings();
    return (getContext().chat || []).filter(m => m && !m.is_system).slice(-Math.max(4, oh.scan || 30))
        .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 600)}`).join('\n\n').slice(-9000);
}
// one or two longer lines lose their end: you did not quite catch it
function ohMuffle(lines) {
    if (!ohSettings().muffle) return lines;
    const says = lines.map((l, i) => ({ l, i })).filter(x => x.l.say && x.l.say.length > 40 && x.i > 0);
    const pickN = Math.min(says.length, says.length > 3 ? 2 : 1);
    for (let k = 0; k < pickN; k++) {
        const j = Math.floor(Math.random() * says.length);
        const { l } = says.splice(j, 1)[0];
        const words = l.say.split(' ');
        const keep = Math.max(3, Math.round(words.length * (0.55 + Math.random() * 0.15)));
        if (keep < words.length) l.cut = words.slice(0, keep).join(' ').length;
    }
    return lines;
}
async function overhear(names, place, mode) {
    const key = `${mode}:${place.room || place.text}`;
    if (ohBusy.has(key)) return null;
    if (apiProblem()) { toastr.warning(apiProblem()); return null; }
    const oh = ohSettings();
    const myChat = getContext().chatId;
    ohBusy.add(key);
    showOverheard({ kind: mode, place: place.room || place.text, names, loading: true });
    try {
        let entry = null;
        const personas = await ohPersonas(names);
        if (!ownsChat(myChat)) return null;
        const clock = sceneClock();
        const doing = names.map(n => { const w = whereOf(n); return w.doing ? `- ${n}: ${w.doing}` : ''; }).filter(Boolean).join('\n');
        const ctxTxt = `CHARACTERS THERE:\n${personas}\n\n` +
            `${placeBlock(place)}\n\n` +
            (clock ? `${clock}\n\n` : '') +
            (doing ? `WHAT THEY WERE DOING WHEN LAST SEEN:\n${doing}\n\n` : '') +
            (() => { const ch = names.map(n => { const l = chronicleOf(n).slice(-3).map(x => x.text).join(' '); return l ? `- ${n}: ${l}` : ''; }).filter(Boolean).join('\n'); return ch ? `OFF-SCREEN LATELY:\n${ch}\n\n` : ''; })() +
            (() => { const bt = ohSettings().bonds !== false ? bondsText(names) : ''; return bt ? `${bt}\n\n` : ''; })() +
            `${ohPrevious(names) ? `OVERHEARD / REPORTED BEFORE:\n${ohPrevious(names)}\n\n` : ''}` +
            `THE STORY SO FAR (latest last, the player is elsewhere):\n${ohStoryTail()}`;
        if (mode === 'door') {
            const sys = ohPrompt('door')
                .split('{ROOM}').join(place.room).split('{N}').join(String(oh.lines || 6)).split('{LANG}').join(t('ai_lang_text'));
            const allowed = names.map(nameKey);
            const lines = await callAIShaped(sys, ctxTxt, raw => {
                const arr = Array.isArray(raw) ? raw : (raw && (raw.lines || raw.scene));
                if (!Array.isArray(arr)) return null;
                const out = [];
                arr.forEach(x => {
                    if (!x || typeof x !== 'object') return;
                    const say = typeof x.say === 'string' ? x.say.trim() : (typeof x.text === 'string' && x.who ? x.text.trim() : '');
                    const act = typeof x.act === 'string' ? x.act.trim() : '';
                    if (say && !isJunkText(say)) {
                        const who = String(x.who || '').trim();
                        const known = names.find(n => nameKey(n) === nameKey(who)) || names.find(n => nameKey(who) && (nameKey(n).startsWith(nameKey(who)) || allowed.some(a => a === nameKey(who))));
                        // a safety cap far above any real line, so nothing ends mid-word
                        out.push({ who: known || who || '…', say: say.slice(0, 3000) });
                    } else if (act && !isJunkText(act)) out.push({ act: act.replace(/^\*+|\*+$/g, '').slice(0, 1200) });
                });
                return out.length >= 2 ? out.slice(0, Math.max(2, Math.min(12, oh.lines || 6))) : null;
            }, 'overhear', { model: String(oh.model || '').trim() || undefined, maxTokens: 3000 });
            if (lines) entry = { kind: 'door', place: place.room, loc: place.loc || '', names, lines: ohMuffle(lines) };
        } else {
            const sys = ohPrompt('letter')
                .split('{PLACE}').join(place.room || place.text).split('{LANG}').join(t('ai_lang_text'));
            const letter = await callAIShaped(sys, ctxTxt, raw => {
                if (!raw || typeof raw !== 'object') return null;
                let ps = Array.isArray(raw.paragraphs) ? raw.paragraphs : (typeof raw.text === 'string' ? raw.text.split(/\n{2,}/) : null);
                if (!ps) return null;
                // whole paragraphs, as written: a cap at 900 characters cut letters off mid-sentence
                ps = ps.filter(p => typeof p === 'string' && p.trim() && !isJunkText(p)).map(p => p.trim().slice(0, 6000)).slice(0, 8);
                if (!ps.length) return null;
                return { title: String(raw.title || '').trim().slice(0, 120), paragraphs: ps, sign: String(raw.sign || '').trim().slice(0, 80) };
            }, 'letter', { model: String(oh.model || '').trim() || undefined, maxTokens: 4000 });
            if (letter) entry = Object.assign({ kind: 'letter', place: place.room || place.text, loc: place.loc || '', fromRoom: !!place.room, names }, letter);
        }
        if (!ownsChat(myChat)) return null;
        if (!entry) { toastr.warning(t('oh_failed')); closeOverheard(); return null; }
        entry.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        entry.at = (getContext().chat || []).length;
        whereState().overheard.push(entry);
        // every save copies the whole state into the chat as a backup: the list stays short
        if (mapState.overheard.length > 10) mapState.overheard.splice(0, mapState.overheard.length - 10);
        saveMapState();
        updateOverheardInjection();
        showOverheard(entry);
        if ($('#rpg-where-view').length) renderWhereView(true);
        applyAftermath(entry);                         // what it changes: in the background, after the panel is up
        return entry;
    } catch (e) {
        console.warn('[RPG Map] overhear failed', e);
        toastr.error(describeAiError(e));
        closeOverheard();
        return null;
    } finally { ohBusy.delete(key); }
}
// listen at this character's door / ask for news of them
function overhearName(name) {
    const w = whereOf(name);
    const mode = overhearMode(w);
    if (!mode) { toastr.info(w.kind === 'unknown' ? t('oh_unknown', { name }) : t('oh_with_you', { name })); return; }
    if (w.kind === 'room') {
        const r = findRoom(w);
        const names = whoIsIn(w);
        return overhear(names.length ? names : [name], { room: w.room, loc: w.loc, block: w.block, map: refMap(w), desc: r && r.sub ? r.sub.desc : '' }, mode);
    }
    const names = whereCast().map(c => c.name).filter(n => { const x = whereOf(n); return x.kind === 'away' && nameKey(x.text) === nameKey(w.text); });
    return overhear(names.length ? names : [name], { text: w.text }, 'letter');
}

/* ---------- what you know goes into the prompt, if you want it to ---------- */
function ohHeardText(o) {
    if (o.kind === 'door') return (o.lines || []).map(l => l.who ? `${l.who}: «${l.cut ? l.say.slice(0, l.cut) + '…' : l.say}»` : `(${l.act})`).join(' ');
    return (o.paragraphs || []).join(' ');
}
/* Two blocks, two switches: what was heard at a door, and what the letters
   reported. Each has its own depth and its own "how many". Forgotten ones stay
   out, and so does anyone you keep out with 📜 (a scene still goes in if someone
   else in it is allowed). */
function updateOverheardInjection() {
    const oh = ohSettings();
    const muted = (mapState && Array.isArray(mapState.ohNoInject)) ? mapState.ohNoInject : [];
    const allowed = o => !(o.names || []).length || (o.names || []).some(n => !muted.some(m => samePerson(m, n)));
    const all = (mapState && Array.isArray(mapState.overheard)) ? mapState.overheard.filter(o => !o.forgotten && allowed(o)) : [];
    const user = getContext().name1 || 'the player';
    const put = (key, on, list, keep, depth) => {
        try {
            if (!settings.enabled || !on || !list.length) { setExtensionPrompt(key, '', 1, 0, false, extension_prompt_roles.SYSTEM); return; }
            const items = list.slice(-Math.max(1, keep || 3)).map(o =>
                `- ${o.kind === 'door' ? t('inj_oh_door', { place: o.place }) : t('inj_oh_letter', { place: o.place })} ${ohHeardText(o)}`).join('\n');
            setExtensionPrompt(key, `\n[${t('inj_oh_head', { user })}\n${items}]\n`, 1, Math.max(0, depth ?? 4), false, extension_prompt_roles.SYSTEM);
        } catch (e) { }
    };
    put(OVERHEARD_KEY, oh.inject, all.filter(o => o.kind === 'door'), oh.keep, oh.depth);
    put(LETTERS_KEY, oh.injectLetters, all.filter(o => o.kind !== 'door'), oh.letterKeep, oh.letterDepth);
}

/* ---------- the panel: a crack of light, or a sealed letter ---------- */
function closeOverheard() { $('#rpg-oh').removeClass('show'); setTimeout(() => { const el = document.getElementById('rpg-oh'); if (el && !el.classList.contains('show')) el.remove(); }, 260); }
// the wax seal on its ribbon — the same one the RPG Engine's dispatch letters wear
function ohSealSvg(cls) {
    return `<svg class="${cls}" viewBox="0 0 70 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M26 52 L20 92 L30 80 L35 92 L40 80 L50 92 L44 52 Z" fill="#8a1f15"/>
        <circle cx="35" cy="34" r="30" fill="none" stroke="#7a1a12" stroke-width="7" stroke-dasharray="2.5 4.5"/>
        <circle cx="35" cy="34" r="27" fill="#a82a1e"/>
        <circle cx="35" cy="34" r="27" fill="none" stroke="#6f160d" stroke-width="2"/>
        <circle cx="35" cy="34" r="19" fill="none" stroke="#cf5142" stroke-width="1.5" opacity=".7"/>
        <path d="M35 18 l4.6 9.6 10.4 1.3 -7.7 7.2 2 10.3 -9.3-5.1 -9.3 5.1 2-10.3 -7.7-7.2 10.4-1.3Z" fill="#f0d9a0"/>
    </svg>`;
}
/* quiet = the same scene redrawn after an action on it (forget / remember): the
   entrance does not play again, only the ever-running sway and glow stay. */
function showOverheard(o, quiet = false) {
    let el = document.getElementById('rpg-oh');
    const pos = el ? { left: el.style.left, top: el.style.top } : null;
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'rpg-oh';
    if (o.id) el.dataset.id = o.id;
    el.className = `rpg-oh ${o.kind === 'door' ? 'door' : 'letter'}${o.loading ? ' loading' : ''}${quiet ? ' quiet' : ''}`;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', o.kind === 'door' ? t('oh_title_door') : t('oh_title_letter'));
    const close = `<button class="rpg-oh-x" type="button" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">✕</button>`;
    let body = '';
    if (o.kind === 'door') {
        body = `<div class="rpg-oh-crack" aria-hidden="true"></div><div class="rpg-oh-glow" aria-hidden="true"></div>
            <div class="rpg-oh-hd" data-drag><span>${escapeHtml(o.place || '')}</span>${close}</div>
            <div class="rpg-oh-ear">👂 ${escapeHtml(t('oh_ajar'))}</div>
            <div class="rpg-oh-lines">${o.loading ? `<div class="rpg-oh-wait"><i class="fa-solid fa-ear-listen fa-beat-fade"></i> ${escapeHtml(t('oh_listening'))}</div>` :
                (o.lines || []).map((l, i) => l.who
                    ? `<div class="rpg-oh-ln${i % 2 ? ' r' : ''}" style="--i:${i}"><b>${escapeHtml(l.who)}</b>${l.cut ? `${escapeHtml(l.say.slice(0, l.cut))} <span class="rpg-oh-muf" aria-label="${escapeHtml(t('oh_muffled'))}">${escapeHtml(l.say.slice(l.cut))}</span>…` : escapeHtml(l.say)}</div>`
                    : `<div class="rpg-oh-ln act" style="--i:${i}">*${escapeHtml(l.act)}*</div>`).join('')}</div>`;
    } else if (o.loading) {
        // still sealed: the informant is writing
        body = `<div class="ohd-wait" data-drag>${close}
            <div class="ohd-env-closed">${ohSealSvg('ohd-seal-c')}</div>
            <div class="ohd-wait-t">${escapeHtml(o.place || '')} · ${escapeHtml(t('oh_meanwhile'))}</div>
            <div class="ohd-wait-p">${escapeHtml(t('oh_writing'))}</div></div>`;
    } else {
        // the dispatch: a letter sliding out of its envelope, the seal swinging on its ribbon
        body = `<div class="ohd-stack">
            <div class="ohd-envelope" aria-hidden="true"></div>
            ${ohSealSvg('ohd-seal')}
            <div class="ohd-letter" data-drag>
                ${close}
                <div class="ohd-badge">✉ ${escapeHtml(o.place || '')} · ${escapeHtml(t('oh_meanwhile'))}</div>
                <div class="ohd-title-wrap"><span class="ohd-title">${escapeHtml(o.title || t('oh_letter_title'))}<span class="ohd-hl"></span></span></div>
                <div class="ohd-body">${(o.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')}</div>
                <div class="ohd-sig">— ${escapeHtml(o.sign || t('oh_sign'))}</div>
            </div></div>`;
    }
    const foot = o.loading ? '' : `<div class="rpg-oh-ft">
        ${o.kind !== 'door' ? `<button type="button" class="rpg-oh-edit" title="${escapeHtml(t('oh_edit_hint'))}">✎ ${escapeHtml(t('oh_edit'))}</button>` : ''}
        <button type="button" class="rpg-oh-more">${o.kind === 'door' ? '👂 ' + escapeHtml(t('oh_more')) : '✉ ' + escapeHtml(t('oh_more_letter'))}</button>
        <button type="button" class="rpg-oh-forget" title="${escapeHtml(t('oh_forget_hint'))}">${o.forgotten ? '📖 ' + escapeHtml(t('oh_remember')) : '🚫 ' + escapeHtml(t('oh_forget'))}</button></div>`;
    el.innerHTML = body;
    // the letter's buttons are on the paper itself; the door's sit under the crack
    if (foot) (o.kind === 'door' ? el : el.querySelector('.ohd-letter')).insertAdjacentHTML('beforeend', foot);
    document.body.appendChild(el);
    if (pos && pos.left) { el.style.left = pos.left; el.style.top = pos.top; el.style.right = 'auto'; }
    requestAnimationFrame(() => el.classList.add('show'));
    el.querySelector('.rpg-oh-x').addEventListener('click', closeOverheard);
    if (!o.loading) {
        // "more" asks again with the same room and its description — for the letter too
        el.querySelector('.rpg-oh-more').addEventListener('click', () => {
            const r = (o.kind === 'door' || o.fromRoom) ? findRoom({ room: o.place, loc: o.loc }) : null;
            overhear(o.names || [], r ? { room: o.place, loc: r.loc, block: r.block, desc: r.sub.desc || '' } : { text: o.place }, o.kind);
        });
        el.querySelector('.rpg-oh-forget').addEventListener('click', () => {
            const live = whereState().overheard.find(x => x.id === o.id);
            if (live) { live.forgotten = !live.forgotten; saveMapState(); updateOverheardInjection(); showOverheard(live, true); if ($('#rpg-where-view').length) renderWhereView(true); }
        });
        const editBtn = el.querySelector('.rpg-oh-edit');
        if (editBtn) editBtn.addEventListener('click', () => ohEditLetter(el, o));
    }
    ohDraggable(el);
}
/* Fixing what the model got wrong, on the paper itself: title, text and signature
   become editable in place. Saved, the corrected letter is what the prompt gets. */
function ohEditLetter(el, o) {
    const letter = el.querySelector('.ohd-letter');
    if (!letter || letter.classList.contains('editing')) return;
    const live = whereState().overheard.find(x => x.id === o.id) || o;
    const title = letter.querySelector('.ohd-title');
    const hl = title && title.querySelector('.ohd-hl');
    const body = letter.querySelector('.ohd-body');
    const sig = letter.querySelector('.ohd-sig');
    if (!title || !body || !sig) return;
    letter.classList.add('editing');
    // plain text in the fields while editing: the highlighter and the dash come back on save
    if (hl) hl.remove();
    sig.textContent = live.sign || t('oh_sign');
    for (const n of [title, body, sig]) {
        n.setAttribute('contenteditable', 'plaintext-only');
        if (n.contentEditable !== 'plaintext-only') n.setAttribute('contenteditable', 'true');   // older engines
        n.setAttribute('spellcheck', 'true');
        n.addEventListener('keydown', e => {
            e.stopPropagation();                                 // Tavern's hotkeys stay out of the letter
            if (e.key === 'Escape') { e.preventDefault(); showOverheard(live, true); }
        });
    }
    const ft = letter.querySelector('.rpg-oh-ft');
    ft.innerHTML = `<button type="button" class="rpg-oh-save">✓ ${escapeHtml(t('oh_save'))}</button><button type="button" class="rpg-oh-cancel">${escapeHtml(t('oh_cancel'))}</button>`;
    ft.querySelector('.rpg-oh-cancel').addEventListener('click', () => showOverheard(live, true));
    ft.querySelector('.rpg-oh-save').addEventListener('click', () => {
        const paras = String(body.innerText || '').replace(/\r/g, '').split(/\n\s*\n+/).map(x => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
        if (!paras.length) { body.focus(); return; }               // an empty letter is not a correction
        live.title = String(title.innerText || '').replace(/\s+/g, ' ').trim() || live.title;
        live.paragraphs = paras;
        live.sign = String(sig.innerText || '').replace(/^\s*[—–-]\s*/, '').replace(/\s+/g, ' ').trim();
        live.edited = true;
        saveMapState(); updateOverheardInjection();
        showOverheard(live, true);
    });
    body.focus();
}
// moved by its header or the paper itself; writes left/top in one frame, measures once
function ohDraggable(el) {
    const handle = el.querySelector('[data-drag]');
    if (!handle) return;
    handle.addEventListener('pointerdown', e => {
        // buttons, the text (to select or scroll it) and anything being edited never start a drag
        if (e.button !== 0 || e.target.closest('button, input, textarea, [contenteditable], .ohd-body')) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - r.left, dy = e.clientY - r.top;
        const vw = window.innerWidth, vh = window.innerHeight;
        let x = r.left, y = r.top, queued = false;
        handle.setPointerCapture(e.pointerId);
        const move = ev => {
            x = Math.max(0, Math.min(vw - r.width, ev.clientX - dx));
            y = Math.max(0, Math.min(vh - 40, ev.clientY - dy));
            if (queued) return; queued = true;
            requestAnimationFrame(() => { queued = false; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = 'auto'; });
        };
        const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
    });
}

/* ---------- "Who is where" in the map window ---------- */
function whereOptionsHtml(w, rooms) {
    const opts = [`<option value="@you"${w.kind === 'you' ? ' selected' : ''}>${escapeHtml(t('where_with_you'))}</option>`,
        `<option value="@unknown"${w.kind === 'unknown' ? ' selected' : ''}>${escapeHtml(t('where_unknown'))}</option>`];
    const groupsMap = {};
    const list = rooms || allRooms();
    const multi = multiMap();
    list.forEach(r => { const k = (multi ? `${r.mapName || mapNameOf(r.map)} › ` : '') + (r.loc || r.block || '—'); (groupsMap[k] = groupsMap[k] || []).push(r); });
    let found = false;
    Object.entries(groupsMap).forEach(([k, rs]) => {
        opts.push(`<optgroup label="${escapeHtml(k)}">${rs.map(r => {
            const v = JSON.stringify({ room: r.room, loc: r.loc, block: r.block, map: r.map });
            const sel = !found && w.kind === 'room' && sameRoom(w, r);
            if (sel) found = true;
            return `<option value="${escapeHtml(v)}"${sel ? ' selected' : ''}>${escapeHtml(r.room)}</option>`;
        }).join('')}</optgroup>`);
    });
    // a room the list does not hold (a deleted map, a renamed room) stays what it is — the
    // select used to fall back to its first line and showed everyone "with you"
    if (w.kind === 'room' && !found) opts.push(`<option value="${escapeHtml(JSON.stringify({ room: w.room, loc: w.loc, block: w.block, map: w.map }))}" selected>${escapeHtml(whereLabel(w))}</option>`);
    if (w.kind === 'away') opts.push(`<option value="@away" selected>${escapeHtml(w.text || t('where_away'))}</option>`);
    opts.push(`<option value="@other">${escapeHtml(t('where_other'))}</option>`);
    return opts.join('');
}
const routineOpen = new Set();                  // rows whose routine editor is unfolded
/* quiet = redrawn after something done INSIDE the view (a place chosen, a pin,
   a name added). Only opening the view is a transition and plays its entrance;
   replaying it on every click made the whole list blink. The scroll stays put. */
/* (1.10.20) the bonds between the people of the house: read, change, delete, add */
function bondsHtml(cast) {
    if (ohSettings().bonds === false) return '';
    const list = bondsAll();
    const opts = sel => cast.map(c => `<option value="${escapeHtml(c.name)}"${sel === c.name ? ' selected' : ''}>${escapeHtml(c.name)}</option>`).join('');
    const rows = list.map((x, i) => {
        const age = bondAge(x), cool = age > BOND_FRESH_DAYS;
        return `<div class="rpg-bond-row${cool ? ' cool' : ''}" data-i="${i}"><span class="rpg-bond-pair">${escapeHtml(x.a)} ↔ ${escapeHtml(x.b)}</span>`
            + `<span class="rpg-bond-state">${escapeHtml(x.state)}</span><small class="rpg-bond-age" title="${cool ? escapeHtml(t('bond_cool')) : ''}">${escapeHtml(age === 0 ? t('bond_today') : t('bond_days', { n: age }))}${cool ? ' · ' + escapeHtml(t('bond_cool')) : ''}</small>`
            + `<span class="rpg-bond-acts"><button type="button" class="rpg-bond-edit" title="${escapeHtml(t('bond_edit'))}" aria-label="${escapeHtml(t('bond_edit') + ': ' + x.a + ' ↔ ' + x.b)}"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>`
            + `<button type="button" class="rpg-bond-del" title="${escapeHtml(t('bond_del'))}" aria-label="${escapeHtml(t('bond_del') + ': ' + x.a + ' ↔ ' + x.b)}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></span></div>`;
    }).join('');
    const add = cast.length >= 2 ? `<div class="rpg-bond-add"><select class="text_pole rpg-bond-a" aria-label="${escapeHtml(t('bond_add'))}">${opts(cast[0].name)}</select><span aria-hidden="true">↔</span><select class="text_pole rpg-bond-b" aria-label="${escapeHtml(t('bond_add'))}">${opts(cast[1].name)}</select>`
        + `<input type="text" class="text_pole rpg-bond-new" maxlength="120" placeholder="${escapeHtml(t('bond_state_ph'))}" aria-label="${escapeHtml(t('bond_state_ph'))}"><button type="button" class="rpg-bond-go" title="${escapeHtml(t('bond_add'))}" aria-label="${escapeHtml(t('bond_add'))}"><i class="fa-solid fa-plus" aria-hidden="true"></i></button></div>` : '';
    return `<div class="rpg-bonds"><div class="rpg-where-h">${escapeHtml(t('bonds_title'))}</div>${rows || `<div class="rpg-bond-none">${escapeHtml(t('bonds_none'))}</div>`}${add}</div>`;
}
function bindBonds(view) {
    view.on('click', '.rpg-bond-del', function () {
        const x = bondsAll()[Number($(this).closest('.rpg-bond-row').data('i'))];
        if (!x) return;
        mapState.bonds = bondsAll().filter(y => y !== x); saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-bond-edit', function () {
        const row = $(this).closest('.rpg-bond-row');
        const x = bondsAll()[Number(row.data('i'))];
        if (!x || row.find('.rpg-bond-input').length) return;
        const inp = $(`<input type="text" class="text_pole rpg-bond-input" maxlength="120">`).val(x.state);
        row.find('.rpg-bond-state').replaceWith(inp);
        inp.trigger('focus');
        let done = false;
        const commit = keep => {
            if (done) return; done = true;
            const v = String(inp.val() || '').trim();
            if (keep && v && v !== x.state) { x.state = v.slice(0, 120); x.day = storyDay(); x.at = Date.now(); saveMapState(); }
            renderWhereView(true);
        };
        inp.on('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') commit(true); else if (e.key === 'Escape') { e.preventDefault(); commit(false); } });
        inp.on('blur', () => commit(true));
    });
    const addBond = () => {
        const a = String(view.find('.rpg-bond-a').val() || ''), b = String(view.find('.rpg-bond-b').val() || ''), st = String(view.find('.rpg-bond-new').val() || '');
        if (setBond(a, b, st)) { saveMapState(); renderWhereView(true); }
    };
    view.on('click', '.rpg-bond-go', addBond);
    view.on('keydown', '.rpg-bond-new', e => { e.stopPropagation(); if (e.key === 'Enter') addBond(); });
}

function renderWhereView(quiet = false) {
    const panel = $('#rpg-map-info-content');
    if (!panel.length) return;
    whereState();
    const keepTop = quiet ? panel[0].scrollTop : 0;
    // measured once per draw: the list, the rooms, where you are
    const me = playerRef();
    const cast = whereCast();
    const rooms = allRooms();
    const rows = cast.map(c => {
        const w = whereOf(c.name, cast);
        const mode = overhearMode(w, me);
        const act = mode === 'door' ? `<button type="button" class="rpg-where-oh" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('oh_title_door'))}">👂</button>`
            : mode === 'letter' ? `<button type="button" class="rpg-where-oh" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('oh_title_letter'))}">✉</button>`
            : `<span class="rpg-where-oh off" title="${escapeHtml(w.kind === 'unknown' ? t('oh_unknown', { name: c.name }) : t('oh_with_you', { name: c.name }))}">·</span>`;
        const src = c.src === 'diary' ? ' <span class="rpg-where-src" title="' + escapeHtml(t('where_src_diary')) + '">📔</span>' : '';
        // anyone can leave the list: your own names are deleted, the card's and the diary's are hidden
        const del = `<button type="button" class="rpg-where-del" data-name="${escapeHtml(c.name)}" title="${escapeHtml(c.src === 'you' ? t('where_remove') : t('where_hide'))}">✕</button>`;
        const injOff = mapState.ohNoInject.some(m => samePerson(m, c.name));
        const inj = (ohSettings().inject || ohSettings().injectLetters) ? `<button type="button" class="rpg-where-inj${injOff ? '' : ' on'}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(injOff ? t('where_inj_off') : t('where_inj_on'))}">📜</button>` : '';
        const free = isFree(c.name);
        const freeBtn = `<button type="button" class="rpg-where-free${free ? ' on' : ''}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(free ? t('where_free_on') : t('where_free_off'))}">🚶</button>`;
        const pin = `<button type="button" class="rpg-where-pin${w.by === 'you' ? ' on' : ''}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(w.by === 'you' ? t('where_pinned') : t('where_unpinned'))}" aria-label="${escapeHtml(w.by === 'you' ? t('where_pinned') : t('where_unpinned'))}"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i></button>`;
        const held = (w.kind === 'room' || w.kind === 'away') ? `<button type="button" class="rpg-where-held${w.held ? ' on' : ''}" data-name="${escapeHtml(c.name)}" aria-pressed="${w.held ? 'true' : 'false'}" title="${escapeHtml(w.held ? t('where_held_on') : t('where_held_off'))}">🔒</button>` : '';
        const rtOpen = free && routineOpen.has(nameKey(c.name));
        const rtSum = free ? routineSummary(c.name) : '';
        const rtBtn = free ? `<button type="button" class="rpg-where-rt${rtSum ? ' on' : ''}${rtOpen ? ' open' : ''}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('routine_title'))}">⏰</button>` : '';
        // two lines: who (and their switches), then where (and what can be done about it)
        return `<div class="rpg-where-row" data-name="${escapeHtml(c.name)}">
            <div class="rpg-where-top">
                <div class="rpg-where-name" title="${escapeHtml([c.name, ...c.aliases].join(' · '))}">${escapeHtml(c.name)}${src}</div>
                <div class="rpg-where-chips">${pin}${held}${freeBtn}${rtBtn}${inj}</div>
            </div>
            <div class="rpg-where-bottom">
                <select class="rpg-where-sel text_pole" data-name="${escapeHtml(c.name)}" aria-label="${escapeHtml(t('where_place_of', { name: c.name }))}">${whereOptionsHtml(w, rooms)}</select>
                ${act}${del}
            </div>
            ${w.doing ? `<div class="rpg-where-doing">${w.by === 'life' ? '🚶 ' : ''}${escapeHtml(w.doing)}</div>` : ''}
            ${w.plan ? `<div class="rpg-where-plan">🧳 ${escapeHtml(w.plan.text)}${w.plan.to ? ` → ${escapeHtml(w.plan.to.kind === 'room' ? w.plan.to.room : w.plan.to.text)}` : ''}</div>` : ''}
            ${(() => { const last = chronicleOf(c.name).slice(-1)[0]; return last ? `<div class="rpg-where-chron" title="${escapeHtml(chronicleOf(c.name).map(x => (x.when ? x.when + ': ' : '') + x.text).join('\n'))}">📖 ${escapeHtml(last.text)}</div>` : ''; })()}
            ${rtOpen ? routineEditorHtml(c.name, rooms) : (rtSum ? `<div class="rpg-where-rtsum">⏰ ${escapeHtml(rtSum)}</div>` : '')}</div>`;
    }).join('');
    const heard = whereState().overheard.slice().reverse().map(o =>
        `<div class="rpg-heard-row"><button type="button" class="rpg-heard${o.forgotten ? ' forgotten' : ''}" data-id="${escapeHtml(o.id)}">
            <span>${o.kind === 'door' ? '👂' : '✉'} ${escapeHtml(o.place || '')}</span>
            <small>${escapeHtml((o.names || []).join(', '))}</small></button>
            <button type="button" class="rpg-heard-del" data-id="${escapeHtml(o.id)}" title="${escapeHtml(t('oh_delete'))}">✕</button></div>`).join('');
    const nForgot = whereState().overheard.filter(o => o.forgotten).length;
    panel.html(`<div id="rpg-where-view"${quiet ? ' class="quiet"' : ''}>
        <div class="rpg-info-title">👥 ${escapeHtml(t('where_title'))}</div>
        <div class="rpg-where-me">${escapeHtml(t('where_you_are'))}: <b>${me ? escapeHtml(me.room) : escapeHtml(t('where_unknown'))}</b></div>
        <div class="rpg-where-list">${rows || `<div class="rpg-quest-empty">${escapeHtml(t('where_nobody'))}</div>`}</div>
        ${whereHiddenList().length ? `<details class="rpg-where-hidden"><summary>${escapeHtml(t('where_hidden', { n: whereHiddenList().length }))}</summary>${whereHiddenList().map(n => `<button type="button" class="rpg-where-unhide" data-name="${escapeHtml(n)}" title="${escapeHtml(t('where_unhide'))}">↺ ${escapeHtml(n)}</button>`).join('')}</details>` : ''}
        <div class="rpg-where-add"><input type="text" id="rpg-where-new" class="text_pole" maxlength="60" placeholder="${escapeHtml(t('where_add_ph'))}"><button type="button" id="rpg-where-add-btn" title="${escapeHtml(t('where_add'))}">＋</button></div>
        ${bondsHtml(cast)}
        <button type="button" class="rpg-travel-btn rpg-btn-ai-gen" id="rpg-where-ask"><i class="fa-solid fa-magnifying-glass-location"></i> ${escapeHtml(t('where_ask'))}</button>
        ${heard ? `<div class="rpg-where-h">${escapeHtml(t('oh_history'))}${nForgot ? `<button type="button" id="rpg-heard-purge">🗑 ${escapeHtml(t('oh_purge', { n: nForgot }))}</button>` : ''}</div><div class="rpg-heard-list">${heard}</div>` : ''}
    </div>`);
    if (quiet && keepTop) panel[0].scrollTop = keepTop;
    refreshFaces(); updateWhereaboutsInjection();
    const view = $('#rpg-where-view');
    view.on('keydown', 'input, select', e => e.stopPropagation());
    bindBonds(view);
    view.on('change', '.rpg-where-sel', function () {
        const name = String($(this).data('name'));
        const v = String(this.value);
        if (v === '@you') setWhere(name, { kind: 'you', by: 'you' });   // a fresh entry: what they were doing is gone too
        else if (v === '@unknown') setWhere(name, { kind: 'unknown', by: 'you' });
        else if (v === '@away') return;
        else if (v === '@other') {
            // typed in place, not in a browser dialog
            const row = $(this).closest('.rpg-where-row');
            row.find('.rpg-where-other').remove();
            const inp = $(`<input type="text" class="rpg-where-other text_pole" maxlength="80" placeholder="${escapeHtml(t('where_other_ph'))}">`);
            $(this).after(inp);
            inp.trigger('focus');
            let done = false;
            const commit = () => {
                if (done) return; done = true;
                const txt = String(inp.val() || '').trim();
                if (txt) { setWhere(name, { kind: 'away', text: txt.slice(0, 80), by: 'you' }); saveMapState(); }
                renderWhereView(true);
            };
            inp.on('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { done = true; renderWhereView(true); } });
            inp.on('blur', commit);
            return;
        } else {
            try { const r = JSON.parse(v); setWhere(name, Object.assign({ kind: 'room', room: r.room, loc: r.loc, block: r.block, by: 'you' }, r.map ? { map: r.map } : {})); } catch (e) { return; }
        }
        saveMapState(); renderWhereView(true); checkVoices();
    });
    view.on('click', '.rpg-where-pin', function () {
        const name = String($(this).data('name'));
        const w = Object.assign({}, whereOf(name));
        w.by = w.by === 'you' ? 'map' : 'you';
        setWhere(name, w); saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-held', function () {
        const name = String($(this).data('name'));
        const w = Object.assign({}, whereOf(name));
        if (w.kind !== 'room' && w.kind !== 'away') return;
        w.held = !w.held;
        setWhere(name, w); saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-oh', function () { overhearName(String($(this).data('name'))); });
    view.on('click', '.rpg-where-del', function () {
        const name = String($(this).data('name'));
        const c = whereCast().find(x => nameKey(x.name) === nameKey(name));
        if (c && c.src === 'you') {
            mapState.whereExtra = mapState.whereExtra.filter(n => nameKey(n) !== nameKey(name));
            delete mapState.where[name];
        } else if (!mapState.whereHidden.some(n => nameKey(n) === nameKey(name))) mapState.whereHidden.push(name);
        saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-unhide', function () {
        const name = String($(this).data('name'));
        mapState.whereHidden = mapState.whereHidden.filter(n => nameKey(n) !== nameKey(name));
        saveMapState(); renderWhereView(true);
    });
    const addName = () => {
        const v = String($('#rpg-where-new').val() || '').trim().slice(0, 60);
        if (!v) return;
        const wasHidden = mapState.whereHidden.some(n => samePerson(n, v));
        if (wasHidden) mapState.whereHidden = mapState.whereHidden.filter(n => !samePerson(n, v));
        else if (!whereCast().some(c => samePerson(c.name, v))) mapState.whereExtra.push(v);
        saveMapState(); renderWhereView(true);
    };
    view.on('click', '#rpg-where-add-btn', addName);
    view.on('keydown', '#rpg-where-new', e => { if (e.key === 'Enter') { e.preventDefault(); addName(); } });
    view.on('click', '#rpg-where-ask', () => whereAsk(false));
    view.on('click', '.rpg-where-rt', function () {
        const k = nameKey(String($(this).data('name')));
        if (routineOpen.has(k)) routineOpen.delete(k); else routineOpen.add(k);
        renderWhereView(true);
    });
    view.on('click', '.rpg-routine-tab', function () {
        const name = String($(this).closest('.rpg-routine').data('name'));
        routineTab.set(nameKey(name), String($(this).data('set')) === 'weekend' ? 'weekend' : 'week');
        renderWhereView(true);
    });
    view.on('click', '.rpg-routine-gen', async function () {
        const name = String($(this).closest('.rpg-routine').data('name'));
        const btn = $(this);
        if (btn.hasClass('busy')) return;
        btn.addClass('busy').prop('disabled', true).html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('routine_gen_busy'))}`);
        let ok = false;
        try { ok = await makeRoutine(name); } catch (e) { console.warn('[RPG Map] routine', e); toastr.error(describeAiError(e)); }
        if (ok) toastr.success(t('routine_gen_done', { name }));
        if ($('#rpg-where-view').length) { renderWhereView(true); checkVoices(); }
    });
    // the whole routine for this map, both halves, at once
    view.on('click', '.rpg-routine-clear', function () {
        const name = String($(this).closest('.rpg-routine').data('name'));
        const st = routineState();
        Object.keys(st).filter(k => samePerson(k, name)).forEach(k => delete st[k]);
        saveMapState(); renderWhereView(true);
    });
    view.on('change', '.rpg-routine-sel', function () {
        const set = String($(this).closest('.rpg-routine').data('set')) === 'weekend' ? 'weekend' : 'week';
        const name = String($(this).closest('.rpg-routine').data('name'));
        const part = String($(this).data('part'));
        const v = String(this.value);
        if (v === '@other') {
            const inp = $(`<input type="text" class="rpg-where-other text_pole" maxlength="80" placeholder="${escapeHtml(t('where_other_ph'))}">`);
            $(this).after(inp); inp.trigger('focus');
            let done = false;
            const commit = () => {
                if (done) return; done = true;
                const txt = String(inp.val() || '').trim();
                if (txt) { setRoutine(name, part, { kind: 'away', text: txt.slice(0, 80) }, set); saveMapState(); }
                renderWhereView(true);
            };
            inp.on('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { done = true; renderWhereView(true); } });
            inp.on('blur', commit);
            return;
        }
        let slot = null;
        if (v) { try { slot = JSON.parse(v); } catch (e) { slot = null; } }
        setRoutine(name, part, slot, set);
        // the part of the day we are in takes effect at once
        if (part === mapState.lastPart) applyRoutines(part);
        saveMapState(); renderWhereView(true); checkVoices();
    });
    view.on('click', '.rpg-where-free', function () {
        const name = String($(this).data('name'));
        mapState.whereFree = isFree(name) ? mapState.whereFree.filter(m => !samePerson(m, name)) : mapState.whereFree.concat([name]);
        saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-inj', function () {
        const name = String($(this).data('name'));
        const off = mapState.ohNoInject.some(m => samePerson(m, name));
        mapState.ohNoInject = off ? mapState.ohNoInject.filter(m => !samePerson(m, name)) : mapState.ohNoInject.concat([name]);
        saveMapState(); updateOverheardInjection(); renderWhereView(true);
    });
    const dropHeard = ids => {
        mapState.overheard = mapState.overheard.filter(o => !ids.includes(o.id));
        const open = document.getElementById('rpg-oh');
        if (open && ids.includes(open.dataset.id)) closeOverheard();
        saveMapState(); updateOverheardInjection(); renderWhereView(true);
    };
    view.on('click', '.rpg-heard-del', function () { dropHeard([String($(this).data('id'))]); });
    view.on('click', '#rpg-heard-purge', () => dropHeard(mapState.overheard.filter(o => o.forgotten).map(o => o.id)));
    view.on('click', '.rpg-heard', function () {
        const o = whereState().overheard.find(x => x.id === String($(this).data('id')));
        if (o) showOverheard(o);
    });
}
// a line in a room's card: who is in there, and the door
function roomPeopleHtml(sub, blockName, locName) {
    if (!sub) return '';
    const ref = { room: sub.name, loc: locName || '', block: blockName || '' };
    const here = whoIsIn(ref);
    if (!here.length) return '';
    const mode = overhearMode(Object.assign({ kind: 'room' }, ref));
    return `<div class="rpg-room-people"><span>👥 ${escapeHtml(t('where_here'))}: ${escapeHtml(here.join(', '))}</span>${mode ? `<button type="button" class="rpg-room-oh" data-name="${escapeHtml(here[0])}">${mode === 'door' ? '👂 ' + escapeHtml(t('oh_listen')) : '✉ ' + escapeHtml(t('oh_news'))}</button>` : ''}</div>`;
}

/* ============================================================
   A DAY IN THE HOUSE — routines, the clock, the Scene Card's cast,
   and voices behind a wall
   ------------------------------------------------------------
   • A routine is written by you: morning — kitchen, night — own room. It moves
     a character who lives their own life by the Scene Card's clock, for free:
     no model is asked. A part of the day left empty is still the model's to fill.
   • When the Scene Card's part of the day (or day) changes, routines apply and
     — if you want — "Where is everyone?" runs once, instead of every N replies.
   • The Scene Card already names who is present in the scene: those are with you.
   • Two or more people in one room of the building you are in: a small note says
     voices are coming from there. Nothing is written until you choose to listen.
   ============================================================ */
const DAY_PARTS = ['morning', 'day', 'evening', 'night'];

// "late evening", "14:30", "утро", "полночь" → one of the four parts, or '' when unsure
function partOfDay(timeText) {
    const s = String(timeText || '').toLowerCase().replace(/ё/g, 'е');
    if (!s.trim()) return '';
    const hm = s.match(/(\d{1,2})[:.](\d{2})/) || s.match(/\b(\d{1,2})\s*(?=a\.?m\b|p\.?m\b)/);
    if (hm) {
        let h = parseInt(hm[1], 10);
        if (/\bp\.?m\b/.test(s) && h < 12) h += 12;
        if (/\ba\.?m\b/.test(s) && h === 12) h = 0;
        if (h >= 5 && h < 12) return 'morning';
        if (h >= 12 && h < 17) return 'day';
        if (h >= 17 && h < 22) return 'evening';
        return 'night';
    }
    // the more specific words first: "afternoon" is not "noon", "полночь" is not "ночь" only by accident
    if (/midnight|полноч|night|ноч|ночн/.test(s)) return 'night';
    if (/evening|dusk|sunset|twilight|вечер|закат|сумерк/.test(s)) return 'evening';
    if (/morning|dawn|sunrise|breakfast|утр|рассвет|завтрак/.test(s)) return 'morning';
    if (/afternoon|noon|midday|\bday\b|lunch|день|днем|полдень|обед/.test(s)) return 'day';
    return '';
}
// "Saturday, 3 May" → true, "Monday…" → false, a date without a weekday → null
function weekendOf(dateText) {
    const s = String(dateText || '').toLowerCase().replace(/ё/g, 'е');
    if (/\b(saturday|sunday|sat|sun)\b|суббот|воскресен/.test(s)) return true;
    if (/\b(monday|tuesday|wednesday|thursday|friday|mon|tue|wed|thu|fri)\b|понедельн|вторник|(?:^|[^а-я])сред[аыу](?![а-я])|четверг|пятниц/.test(s)) return false;
    return null;
}
// the slot for now: the weekend's, if it is a day off and the weekend has one — else the weekdays'
function slotFor(r, part, weekend) {
    if (!r || !part) return null;
    if (weekend && r.weekend && r.weekend[part] && r.weekend[part].kind) return r.weekend[part];
    return r[part] && r[part].kind ? r[part] : null;
}
function sceneNow() {
    try {
        const sc = window.RPG && window.RPG.scene;
        return sc && sc.available && typeof sc.get === 'function' ? sc.get() : null;
    } catch (e) { return null; }
}
/* A routine belongs to a map: in another town (another tab of the map) the same person has
   other rooms and other days. Routines are kept per map; the editor shows the one for the tab
   that is open, and the clock moves people by the one for the map you are on.
   Routines written before this were one for all: they go to the map their rooms are on. */
function routineState(mid = activeMapId()) {
    whereState();
    if (!mapState.routineByMap || typeof mapState.routineByMap !== 'object' || Array.isArray(mapState.routineByMap)) mapState.routineByMap = {};
    const all = mapState.routineByMap;
    if (mapState.routine && typeof mapState.routine === 'object') {
        Object.entries(mapState.routine).forEach(([who, r]) => {
            if (!r || typeof r !== 'object' || who === '__proto__' || who === 'constructor' || who === 'prototype') return;
            const slots = [...DAY_PARTS.map(p => r[p]), ...(r.weekend ? DAY_PARTS.map(p => r.weekend[p]) : [])].filter(x => x && x.kind === 'room');
            const count = {};
            slots.forEach(sl => { const m = refMap(sl) || ''; if (m) count[m] = (count[m] || 0) + 1; });
            const home = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || hereMapId() || 'main';
            if (!all[home] || typeof all[home] !== 'object') all[home] = {};
            if (!all[home][who]) all[home][who] = r;
        });
        delete mapState.routine;
    }
    const key = String(mid || 'main');
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return {};
    if (!all[key] || typeof all[key] !== 'object') all[key] = {};
    return all[key];
}
function routineOf(name, mid) {
    const r = routineState(mid);
    const key = Object.keys(r).find(k => samePerson(k, name));
    return key ? r[key] : null;
}
// free characters whose routine says where they are in this part of the day
function applyRoutines(part) {
    if (!part) return 0;
    let moved = 0;
    whereCast().forEach(c => {
        if (!isFree(c.name)) return;
        const cur = whereOf(c.name);
        if (cur.by === 'you') return;                           // pinned stays
        // someone who is with you stays with you: the clock does not pull them out of
        // a scene — only the story (or you) does
        if (cur.kind === 'you') return;
        if (cur.held) return;                                   // locked up, tied, bedridden: the clock does not move them
        const r = routineOf(c.name, routineMapFor(c.name, cur));   // the routine of the map they live on now
        const slot = slotFor(r, part, !!mapState.lastWeekend);
        if (!slot) return;
        const next = slot.kind === 'room' ? Object.assign({ kind: 'room', room: slot.room, loc: slot.loc, block: slot.block }, refMap(slot) ? { map: refMap(slot) } : {}) : { kind: 'away', text: slot.text };
        if (whereLabel(next) === whereLabel(cur) && cur.kind === next.kind) return;
        setWhere(c.name, Object.assign(next, { by: 'routine', part }));
        moved++;
    });
    return moved;
}
// "Where is everyone?" leaves to the model only the free ones with nothing in their routine for now
function routineCovers(name) {
    const part = mapState.lastPart || '';
    return !!slotFor(routineOf(name, routineMapFor(name)), part, !!mapState.lastWeekend);
}
/* Whose routine moves someone. Every map tab has its own routines; a character's life goes on on the
   map they are on now, also while you are on another one. Away or unknown: the map you are on; no
   routine there: the one map that has a routine for them. The editor always shows the open tab's. */
function routineMapFor(name, cur) {
    const w = cur || whereOf(name);
    const all = (mapState.routineByMap && typeof mapState.routineByMap === 'object') ? mapState.routineByMap : {};
    const has = mid => { const r = all[mid]; return !!(r && typeof r === 'object' && Object.keys(r).some(k => samePerson(k, name))); };
    routineState();                                           // the old single routine moves to its map first
    const on = w && w.kind === 'room' ? refMap(w) : '';
    if (on && has(on)) return on;
    const you = hereMapId();
    if (has(you)) return you;
    const other = Object.keys(all).find(mid => mapById(mid) && has(mid));
    return other || you;
}

/* the Scene Card's cast: present in the scene = with you. Someone put "with you"
   only because the card listed them leaves again when the card stops listing them;
   the card is not trusted to place anyone ELSE, so they become "unknown". */
function applySceneCast(list) {
    if (!Array.isArray(list) || !list.length) return 0;      // an empty list may just mean the field is off
    const names = list.map(c => (c && typeof c === 'object') ? c.name : c).map(n => String(n || '').trim()).filter(Boolean);
    if (!names.length) return 0;
    let moved = 0;
    whereCast().forEach(c => {
        const cur = whereOf(c.name);
        if (cur.by === 'you') return;
        const here = names.some(n => samePerson(n, c.name) || c.aliases.some(a => samePerson(a, n)));
        if (here && cur.kind !== 'you') {
            // exploring alone: the one you left behind stays behind, even if the card
            // still lists them for a turn or two — they come back when you return or call
            if (mapState.isSolo && cur.left) return;
            setWhere(c.name, { kind: 'you', by: 'scene' }); moved++;
        }
        else if (!here && cur.kind === 'you' && cur.by === 'scene') { setWhere(c.name, { kind: 'unknown', by: 'scene' }); moved++; }
    });
    return moved;
}

function onSceneForWhere(ev) {
    try {
        if (!settings.enabled || !mapState || !getContext().chatId) return;
        const oh = ohSettings();
        const data = (ev && ev.detail && ev.detail.data) || {};
        let moved = 0;
        // a cutaway (Living Scene's "Meanwhile") lists who is ELSEWHERE — not who is with you
        const sceneMsg = (getContext().chat || [])[Number(ev && ev.detail && ev.detail.messageId)];
        const cutaway = !!(sceneMsg && sceneMsg.extra && sceneMsg.extra.rls_cutaway);
        if (oh.sceneCast !== false && !cutaway) moved += applySceneCast(data.characters);
        // the clock: from the card's own reading (real mode included)
        const now = sceneNow() || data;
        const part = partOfDay(now.time || data.time);
        const day = String(now.day ?? now.date ?? data.date ?? '');
        const weekend = weekendOf(now.date || data.date);
        if (weekend !== null) mapState.lastWeekend = weekend;
        let clockTurned = false, newDay = false;
        /* The date is compared as the card writes it, not by the day number: that number is just
           the first figure in the date, and "1888, March 15" gives 1888 every day of the year. */
        const dateKey = String(now.date || data.date || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        const dateMoved = !!dateKey && !!mapState.lastDate && dateKey !== mapState.lastDate;
        if (dateKey && part) mapState.lastDate = dateKey;
        if (part && (part !== mapState.lastPart || day !== String(mapState.lastDay ?? '') || dateMoved)) {
            const first = !mapState.lastPart;
            /* A new day: the Scene Card's date moved on — at whatever hour the story picks up
               (a story often skips the morning: evening, then noon the next day) — or, with no
               date on the card, the clock came round to morning. The chronicle writes on every
               turn of the clock; the summary is what it wrote since the last one. */
            newDay = dateMoved || (part === 'morning' && mapState.lastPart !== 'morning');
            mapState.lastPart = part; mapState.lastDay = day;
            if (newDay) mapState.dayN = storyDay() + 1;    // (1.10.20) a story-day count, for bonds cooling and one guest a day
            moved += applyRoutines(part);
            clockTurned = !first;                               // the first reading only sets the clock
        }
        if (clockTurned) moved += advancePlans();              // plans whose time has come
        if (clockTurned) refreshTimeOfDayBg();                 // the room's picture for the new time of day
        if (moved || clockTurned) saveMapState();
        if (moved) refreshWorld();
        if (clockTurned) {
            // the chronicle moves the free ones itself; without it, the plain look does
            let done = null;
            if (oh.chronicle && whereCast().some(c => isFree(c.name))) done = runChronicle();
            else if (oh.onClock && whereCast().some(c => isFree(c.name) && !routineCovers(c.name))) whereAsk(true);
            if (newDay && oh.digest !== false) {
                const myChat = getContext().chatId;
                Promise.resolve(done).then(() => { if (ownsChat(myChat)) showDigest(); }).catch(() => { });
            }
            // (1.10.19) «while you were away» belongs to the morning: by the evening of the same day it is put away
            else if (!newDay && (part === 'evening' || part === 'night')) hideDigest();
        }
    } catch (e) { console.warn('[RPG Map] scene → who is where', e); }
}

/* ---------- the morning summary: the chronicle's lines since the last one ---------- */
function hideDigest() { const el = document.getElementById('rpg-digest'); if (el) el.remove(); notesTidy(); }
// the taped notes share one corner: stacked, never on top of each other
function notesBox() {
    let box = document.getElementById('rpg-notes');
    if (!box) {
        box = document.createElement('div'); box.id = 'rpg-notes'; document.body.appendChild(box);
        notesPlace(box);
        notesDraggable(box);
    }
    return box;
}
/* The corner of notes can be moved by its title: it may sit over buttons on a small screen.
   Where it was put is kept as a share of the window, so a turned phone keeps it in view. */
// below SillyTavern's top bar: the notes never hide under it
function notesTop() {
    try { const b = document.getElementById('top-settings-holder') || document.getElementById('top-bar'); const r = b && b.getBoundingClientRect(); return r && r.bottom > 0 && r.bottom < window.innerHeight / 2 ? Math.round(r.bottom) + 6 : 4; } catch (e) { return 4; }
}
function notesPlace(box) {
    // Placed by top and left in pixels of the window. SillyTavern's own page CSS gives <html> a
    // transform, so "fixed" is measured from <html>, and on a narrow layout <html> can be 0 px
    // tall: anything pinned by "bottom" then lands above the screen.
    const W = window.innerWidth, H = window.innerHeight;
    const w = box.offsetWidth || 236, h = box.offsetHeight || 0;
    const top0 = notesTop();
    const p = settings.notesPos;
    let x, y;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        x = Math.max(4, Math.min(W - w - 4, p.x * W));
        y = Math.max(top0, Math.min(H - Math.min(h, 80) - 4, p.y * H));
    } else {
        x = W <= 600 ? 10 : W - w - 22;              // a phone: the left side, clear of the buttons on the right
        y = Math.max(top0, H - 86 - h);               // the corner above the bottom buttons, growing upwards
    }
    box.style.right = 'auto'; box.style.bottom = 'auto';
    box.style.left = x + 'px'; box.style.top = y + 'px';
}
function notesDraggable(box) {
    box.addEventListener('pointerdown', e => {
        if (e.button !== undefined && e.button !== 0) return;
        const grip = e.target.closest('.rpg-voices-t, .rpg-digest-when');
        if (!grip || e.target.closest('button, a, input, select, textarea, [data-nodrag]')) return;
        e.preventDefault();
        const rect = box.getBoundingClientRect();   // once, not on every move
        const top0 = notesTop();
        const shiftX = e.clientX - rect.left, shiftY = e.clientY - rect.top;
        let x = rect.left, y = rect.top, queued = false;
        const paint = () => { queued = false; box.style.left = x + 'px'; box.style.top = y + 'px'; };
        box.style.right = 'auto'; box.style.bottom = 'auto';
        paint();
        box.classList.add('dragging');
        const onMove = ev => {
            ev.preventDefault();
            // the same bounds the notes are put back with, so they reopen exactly here
            x = Math.max(4, Math.min(window.innerWidth - rect.width - 4, ev.clientX - shiftX));
            y = Math.max(top0, Math.min(window.innerHeight - Math.min(rect.height, 80) - 4, ev.clientY - shiftY));
            if (!queued) { queued = true; requestAnimationFrame(paint); }
        };
        const onUp = () => {
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerup', onUp);
            document.removeEventListener('pointercancel', onUp);
            paint();
            box.classList.remove('dragging');
            settings.notesPos = { x: x / window.innerWidth, y: y / window.innerHeight };
            saveSettings();
        };
        document.addEventListener('pointermove', onMove, { passive: false });
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onUp);
    });
    // a double click on the title puts it back in its corner
    box.addEventListener('dblclick', e => {
        if (!e.target.closest('.rpg-voices-t')) return;
        delete settings.notesPos; saveSettings(); notesPlace(box);
    });
}
window.addEventListener('resize', () => { const box = document.getElementById('rpg-notes'); if (box) notesPlace(box); });
function notesTidy() { const box = document.getElementById('rpg-notes'); if (box && !box.children.length) box.remove(); else if (box) notesPlace(box); }
function digestItems() {
    const since = Number(mapState.digestAt) || 0;
    const cast = whereCast();
    const groups = new Map();                                   // one line spent together shows once, with both names
    Object.entries(mapState.chronicle || {}).forEach(([key, list]) => {
        const c = matchCast(key, cast);
        if (!c || !Array.isArray(list)) return;                 // hidden or removed ones stay out
        list.forEach(x => {
            if (!x || !(Number(x.at) > since)) return;
            const k = x.at + '|' + x.text;
            if (!groups.has(k)) groups.set(k, { at: x.at, text: x.text, names: [] });
            const g = groups.get(k);
            if (!g.names.some(n => samePerson(n, c.name))) g.names.push(c.name);
        });
    });
    return [...groups.values()].sort((a, b) => a.at - b.at);
}
function showDigest() {
    try {
        if (!settings.enabled || ohSettings().digest === false || !mapState) return;
        const items = digestItems();
        mapState.digestAt = Date.now();
        saveMapState();
        if (!items.length) return;
        hideDigest();
        const el = document.createElement('div');
        el.id = 'rpg-digest';
        el.className = 'rpg-note';
        el.setAttribute('role', 'status');
        const when = clockLabel();
        el.innerHTML = `<button type="button" class="rpg-voices-x" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">×</button>
            <div class="rpg-voices-t">☀ ${escapeHtml(t('digest_title'))}</div>
            ${when ? `<div class="rpg-digest-when">${escapeHtml(when)}</div>` : ''}
            <ul class="rpg-digest-list">${items.map(g => `<li><b>${escapeHtml(g.names.join(', '))}</b> — ${escapeHtml(g.text)}</li>`).join('')}</ul>`;
        notesBox().appendChild(el);
        notesPlace(notesBox());
        el.querySelector('.rpg-voices-x').addEventListener('click', hideDigest);
    } catch (e) { console.warn('[RPG Map] morning summary', e); }
}

/* ---------- voices behind a wall ---------- */
function hideVoices() { const el = document.getElementById('rpg-voices'); if (el) el.remove(); clearTimeout(hideVoices.timer); notesTidy(); }
function checkVoices() {
    try {
        if (!settings.enabled || ohSettings().voices === false) return;
        const me = playerRef();
        const cast = whereCast();
        const rooms = new Map();
        cast.forEach(c => {
            const w = whereOf(c.name, cast);
            if (w.kind !== 'room') return;
            const k = `${refMap(w)}|${w.block}|${w.loc}|${w.room}`;
            if (!rooms.has(k)) rooms.set(k, { ref: w, names: [] });
            rooms.get(k).names.push(c.name);
        });
        const seen = Array.isArray(mapState.voicesSeen) ? mapState.voicesSeen : (mapState.voicesSeen = []);
        // forget gatherings that broke up, so the same two meeting again later count again
        const live = new Set();
        let pick = null;
        for (const [k, g] of rooms) {
            if (g.names.length < 2) continue;
            if (overhearMode(Object.assign({ kind: 'room' }, g.ref), me) !== 'door') continue;
            const key = k + '|' + g.names.map(personBase).sort().join('+');
            live.add(key);
            if (!seen.includes(key) && !pick) pick = { key, g };
        }
        mapState.voicesSeen = seen.filter(s => live.has(s));
        if (!pick) return;
        mapState.voicesSeen.push(pick.key);
        saveMapState();
        showVoices(pick.g);
    } catch (e) { console.warn('[RPG Map] voices', e); }
}
function showVoices(g) {
    hideVoices();
    const el = document.createElement('div');
    el.id = 'rpg-voices';
    el.className = 'rpg-note';
    el.setAttribute('role', 'status');
    el.innerHTML = `<button type="button" class="rpg-voices-x" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">×</button>
        <div class="rpg-voices-t">🗨 ${escapeHtml(t('voices_from', { room: g.ref.room }))}</div>
        <div class="rpg-voices-n">${escapeHtml(g.names.join(', '))}</div>
        <button type="button" class="rpg-voices-go">👂 ${escapeHtml(t('oh_listen'))}</button>`;
    notesBox().appendChild(el);
    notesPlace(notesBox());
    el.querySelector('.rpg-voices-x').addEventListener('click', hideVoices);
    el.querySelector('.rpg-voices-go').addEventListener('click', () => { hideVoices(); overhearName(g.names[0]); });
    hideVoices.timer = setTimeout(hideVoices, 30000);
}

/* ---------- the routine editor, under a row ---------- */
function routineSlotHtml(slot, rooms) {
    const opts = [`<option value="">—</option>`];
    const groups = {};
    const multi = multiMap();
    rooms.forEach(r => { const k = (multi ? `${r.mapName || mapNameOf(r.map)} › ` : '') + (r.loc || r.block || '—'); (groups[k] = groups[k] || []).push(r); });
    let found = false;
    Object.entries(groups).forEach(([k, rs]) => {
        opts.push(`<optgroup label="${escapeHtml(k)}">${rs.map(r => {
            const v = JSON.stringify({ kind: 'room', room: r.room, loc: r.loc, block: r.block, map: r.map });
            const sel = !found && slot && slot.kind === 'room' && sameRoom(slot, r);
            if (sel) found = true;
            return `<option value="${escapeHtml(v)}"${sel ? ' selected' : ''}>${escapeHtml(r.room)}</option>`;
        }).join('')}</optgroup>`);
    });
    if (slot && slot.kind === 'room' && !found) opts.push(`<option value="${escapeHtml(JSON.stringify(slot))}" selected>${escapeHtml(whereLabel(slot))}</option>`);
    if (slot && slot.kind === 'away') opts.push(`<option value="${escapeHtml(JSON.stringify(slot))}" selected>${escapeHtml(slot.text)}</option>`);
    opts.push(`<option value="@other">${escapeHtml(t('where_other'))}</option>`);
    return opts.join('');
}
const routineTab = new Map();              // name → 'week' | 'weekend', which half of the routine is open
function routineEditorHtml(name, rooms) {
    const r = routineOf(name) || {};
    const tab = routineTab.get(nameKey(name)) === 'weekend' ? 'weekend' : 'week';
    const src = tab === 'weekend' ? (r.weekend || {}) : r;
    return `<div class="rpg-routine" data-name="${escapeHtml(name)}" data-set="${tab}">
        <div class="rpg-routine-tabs" role="tablist">
            <button type="button" role="tab" class="rpg-routine-tab${tab === 'week' ? ' on' : ''}" data-set="week" aria-selected="${tab === 'week'}">${escapeHtml(t('routine_week'))}</button>
            <button type="button" role="tab" class="rpg-routine-tab${tab === 'weekend' ? ' on' : ''}" data-set="weekend" aria-selected="${tab === 'weekend'}">${escapeHtml(t('routine_weekend'))}</button>
        </div>${DAY_PARTS.map(p => `
        <label class="rpg-routine-row"><span>${escapeHtml(t('part_' + p))}</span>
        <select class="rpg-routine-sel text_pole" data-part="${p}">${routineSlotHtml(src[p], rooms)}</select></label>`).join('')}
        <small>${escapeHtml(tab === 'weekend' ? t('routine_weekend_hint') : t('routine_hint'))}${multiMap() ? ' ' + escapeHtml(t('routine_for_map', { map: mapNameOf(activeMapId()) || '—' })) : ''}</small>
        <div class="rpg-routine-btns">
            <button type="button" class="rpg-routine-gen"><i class="fa-solid fa-wand-magic-sparkles"></i> ${escapeHtml(t('routine_gen'))}</button>
            <button type="button" class="rpg-routine-clear"${routineOf(name) ? '' : ' disabled'} title="${escapeHtml(t('routine_clear_t'))}"><i class="fa-solid fa-eraser"></i> ${escapeHtml(t('routine_clear'))}</button>
        </div></div>`;
}
function routineSummary(name) {
    const r = routineOf(name);
    if (!r) return '';
    const line = src => DAY_PARTS.filter(p => src[p] && src[p].kind).map(p => `${t('part_' + p)}: ${src[p].kind === 'room' ? src[p].room : src[p].text}`).join(' · ');
    const wk = line(r);
    const we = r.weekend ? line(r.weekend) : '';
    return [wk, we ? `${t('routine_weekend')}: ${we}` : ''].filter(Boolean).join(' — ');
}
function setRoutine(name, part, slot, set = 'week') {
    const r = routineState();
    let key = Object.keys(r).find(k => samePerson(k, name));
    if (!key) { key = name; r[key] = {}; }
    const target = set === 'weekend' ? (r[key].weekend || (r[key].weekend = {})) : r[key];
    if (slot) target[part] = slot; else delete target[part];
    if (r[key].weekend && !Object.keys(r[key].weekend).length) delete r[key].weekend;
    if (!Object.keys(r[key]).length) delete r[key];
}

/* "Make a routine": the second model reads who they are and the rooms, and fills both
   halves. Every slot is still yours to change afterwards. */
const ROUTINE_PROMPT_DEFAULT = `You plan a believable daily routine for a character of a story.
From who they are — their duties and work, habits and interests, the people close to them — say where they usually are in the morning, during the day, in the evening and at night, on weekdays and on days off.
Use the known rooms (exact names from the list) wherever they fit; otherwise a short place name. Leave a part empty ("") when nothing fits. Keep it plain and true to the character; do not invent new duties or relationships.
Output strictly JSON: {"weekdays":{"morning":"","day":"","evening":"","night":""},"weekend":{"morning":"","day":"","evening":"","night":""}}`;
async function makeRoutine(name) {
    const oh = ohSettings();
    if (apiProblem()) { toastr.warning(apiProblem()); return false; }
    const myChat = getContext().chatId;
    const rooms = allRooms();
    const roomsTxt = roomsText(rooms);
    const persona = await ohPersonas([name]);
    if (!ownsChat(myChat)) return false;
    const sys = String(oh.routinePrompt || '').trim() ? oh.routinePrompt : ROUTINE_PROMPT_DEFAULT;
    const user = `CHARACTER:\n${persona}\n\nNOW NOTED AT: ${whereLabel(whereOf(name))}\n\nKNOWN ROOMS:\n${roomsTxt || '(none)'}`;
    const res = await callAIShaped(sys, user, raw => {
        if (!raw || typeof raw !== 'object') return null;
        const wk = raw.weekdays || raw.weekday || raw.week;
        return wk && typeof wk === 'object' ? { wk, we: (raw.weekend && typeof raw.weekend === 'object') ? raw.weekend : {} } : null;
    }, 'routine', { model: String(oh.model || '').trim() || undefined, maxTokens: 1500 });
    if (!ownsChat(myChat) || !res) return false;
    const toSlot = v => {
        const txt = typeof v === 'string' ? v.trim() : '';
        if (!txt || isJunkText(txt)) return null;
        const r = roomByName(txt, rooms, refMap(whereOf(name)) || '');
        return r ? { kind: 'room', room: r.room, loc: r.loc, block: r.block, map: r.map } : { kind: 'away', text: txt.slice(0, 80) };
    };
    // a fresh routine replaces the old one, both halves
    const st = routineState();
    const old = Object.keys(st).find(k => samePerson(k, name));
    if (old) delete st[old];
    DAY_PARTS.forEach(p => {
        const wk = toSlot(res.wk[p]);
        const we = toSlot(res.we[p]);
        if (wk) setRoutine(name, p, wk, 'week');
        // the weekend keeps only what differs: an empty weekend part means "as on weekdays"
        if (we && !(wk && whereLabel(we) === whereLabel(wk))) setRoutine(name, p, we, 'weekend');
    });
    if (mapState.lastPart) applyRoutines(mapState.lastPart);
    saveMapState();
    return true;
}

/* ============================================================
   THE WORLD MOVES ON — consequences, plans, an off-screen chronicle,
   a summary for the story model, and faces on the map
   ------------------------------------------------------------
   One rule above all: the chat's own story is never contradicted. Nothing here
   writes into the chat; nobody who is with you and nobody you pinned is moved;
   the story model hears of any of it only through switches you turn on.
   ============================================================ */
const AFTER_PROMPT_DEFAULT = `You read a short scene or report about characters of a story and note only its CONSEQUENCES for where they are and what they will do.
For each character it names: did they move somewhere (a known room — exact name — or another place)? What are they doing now? Did they make a plan to go somewhere (where, and when: "later_today", "tonight", "tomorrow" or "in_days")?
Only what the text states or makes plain. If nothing changes for someone, leave them out. Never invent.
Output strictly JSON: {"changes":[{"name":"","room":"","elsewhere":"","doing":"","plan":"","plan_to":"","plan_when":""}]}`;

const CHRONICLE_PROMPT_DEFAULT = `Time has passed in a story. For each character listed, write what they did off-screen since they were last noted — ONE plain sentence, true to who they are, their duties, habits and plans, and to what the story has established. Small, everyday developments; now and then something that matters to them. Do not resolve the main plot, do not kill anyone, do not reveal major secrets, and never contradict the latest messages of the story. {VISITS}
"lately" is what was already noted for them: write something NEW — another task, another place, another person, another mood. Never the same activity again in other words.
Also say where they are now and what they are doing — a known room (exact name) or another place. If their routine fixes where they are, keep that place.
If they spent this time with someone else — another listed character or one of OTHER PEOPLE — name them in "with": the same sentence will be noted for them too, so write it true for both. Only where it fits; most of the time people keep to themselves.
BONDS says how some of them stand with each other. If this time changed how two of them stand — a quarrel, making up, growing closer, growing apart — write it in "bond": {"with": "", "state": ""}, the state in a few words (e.g. "angry about the window", "made up"). Only real changes; most of the time leave it out.
{LANG}
Output strictly JSON: {"chronicle":[{"name":"","text":"","room":"","elsewhere":"","doing":"","with":[],"visit":false,"visit_why":"","bond":{"with":"","state":""}}]}`;
const CHRONICLE_NO_VISITS = 'Do not bring anyone to the player.';
const CHRONICLE_VISITS = 'Now and then — rarely, only when it truly fits who they are and what is going on — one of them may come to see the player: then set "visit": true for them, with the reason in one short line in "visit_why". At most one visitor at a time.';

// may this entry be moved by the world? Not pinned, not with you.
function worldMayMove(w) { return !!w && w.by !== 'you' && w.kind !== 'you'; }
// a name the model wrote → a room; with several maps, the one on `prefer` first ("Kitchen" is on both)
function roomByName(text, rooms, prefer) {
    const want = nameKey(text);
    if (!want) return null;
    const exact = x => nameKey(x.room) === want, near = x => nameKey(x.room).includes(want) || want.includes(nameKey(x.room));
    const mine = prefer ? rooms.filter(x => x.map === prefer) : [];
    return mine.find(exact) || rooms.find(exact) || mine.find(near) || rooms.find(near) || null;
}
function slotFromAnswer(room, elsewhere, rooms, prefer) {
    if (room && String(room).trim()) {
        const r = roomByName(room, rooms, prefer);
        return r ? Object.assign({ kind: 'room', room: r.room, loc: r.loc, block: r.block }, r.map ? { map: r.map } : {}) : { kind: 'away', text: String(room).trim().slice(0, 80) };
    }
    if (elsewhere && String(elsewhere).trim()) return { kind: 'away', text: String(elsewhere).trim().slice(0, 80) };
    return null;
}
// how many turns of the clock until it happens
function planTurns(when) {
    const idx = Math.max(0, DAY_PARTS.indexOf(mapState.lastPart || 'morning'));
    const w = String(when || '').toLowerCase();
    if (/tonight|evening|вечер|ноч/.test(w)) return Math.max(1, DAY_PARTS.indexOf('night') - idx) || 1;
    if (/tomorrow|завтра/.test(w)) return (4 - idx) || 4;
    if (/days|дн/.test(w)) return 8;
    return 1;                                                  // later today, soon
}
function matchCast(name, cast) {
    if (!name) return null;
    return cast.find(x => nameKey(x.name) === nameKey(name)) || cast.find(x => x.aliases.some(a => samePerson(a, name))) || cast.find(x => samePerson(x.name, name)) || null;
}

/* ---------- 1. what a scene or a letter changes ---------- */
async function applyAftermath(entry) {
    const oh = ohSettings();
    if (oh.aftermath === false || !entry) return 0;
    const myChat = getContext().chatId;
    const cast = whereCast();
    const rooms = allRooms();
    const notes = (entry.names || []).map(n => { const w = whereOf(n, cast); return `- ${n} — now noted: ${whereLabel(w)}${w.doing ? `; doing: ${w.doing}` : ''}${w.plan ? `; plan: ${w.plan.text}` : ''}`; }).join('\n');
    const roomsTxt = multiMap() ? '\n' + roomsText(rooms, 2000) : rooms.map(r => r.room).join(', ').slice(0, 2000);
    const body = entry.kind === 'door' ? `A SCENE OVERHEARD IN «${entry.place}»:\n${ohHeardText(entry)}` : `A REPORT FROM «${entry.place}»:\n${(entry.paragraphs || []).join('\n')}`;
    const sys = String(oh.afterPrompt || '').trim() ? oh.afterPrompt : AFTER_PROMPT_DEFAULT;
    let res;
    try {
        res = await callAIShaped(sys, `${body}\n\nCHARACTERS:\n${notes}\n\nKNOWN ROOMS: ${roomsTxt || '(none)'}`, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.changes || raw.consequences));
            return Array.isArray(arr) ? arr : null;
        }, 'aftermath', { model: String(oh.model || '').trim() || undefined, maxTokens: 1500 });
    } catch (e) { console.warn('[RPG Map] aftermath', e); return 0; }
    if (!ownsChat(myChat) || !res) return 0;
    let changed = 0;
    res.forEach(e => {
        if (!e || typeof e !== 'object') return;
        const c = matchCast(e.name, cast);
        if (!c) return;
        const cur = whereOf(c.name, cast);
        if (!worldMayMove(cur)) return;                        // with you, or pinned: the story decides
        const next = Object.assign({}, cur);
        let touched = false;
        const slot = slotFromAnswer(e.room, e.elsewhere, rooms, refMap(cur));
        if (slot && !cur.held) { Object.assign(next, slot); if (slot.kind === 'away') { delete next.room; delete next.loc; delete next.block; delete next.map; } else delete next.text; next.by = 'heard'; touched = true; }
        if (typeof e.doing === 'string' && e.doing.trim() && !isJunkText(e.doing)) { next.doing = e.doing.trim().slice(0, 200); touched = true; }
        const to = slotFromAnswer(e.plan_to, '', rooms, refMap(cur));
        if (typeof e.plan === 'string' && e.plan.trim() && !isJunkText(e.plan)) {
            next.plan = { text: e.plan.trim().slice(0, 200), to: to || null, turns: planTurns(e.plan_when) };
            touched = true;
        }
        if (touched) { setWhere(c.name, next); changed++; }
    });
    if (changed) { saveMapState(); refreshWorld(); }
    return changed;
}

/* ---------- 2. plans come true as the clock turns ---------- */
function advancePlans() {
    let moved = 0;
    whereCast().forEach(c => {
        const w = whereOf(c.name);
        if (!w.plan) return;
        if (!worldMayMove(w)) return;                          // they joined you meanwhile: the plan waits
        if (w.held) return;                                    // held where they are: the plan waits too
        const left = (w.plan.turns || 1) - 1;
        if (left > 0) { setWhere(c.name, Object.assign({}, w, { plan: Object.assign({}, w.plan, { turns: left }) })); return; }
        const next = Object.assign({}, w);
        delete next.plan;
        if (w.plan.to && w.plan.to.kind) {
            Object.assign(next, w.plan.to);
            if (w.plan.to.kind === 'away') { delete next.room; delete next.loc; delete next.block; delete next.map; } else delete next.text;
            next.by = 'plan';
            next.doing = w.plan.text;
        }
        setWhere(c.name, next);
        moved++;
    });
    return moved;
}

/* ---------- 3. the off-screen chronicle ---------- */
function chronicleOf(name) {
    if (!mapState.chronicle || typeof mapState.chronicle !== 'object') mapState.chronicle = {};
    const key = Object.keys(mapState.chronicle).find(k => samePerson(k, name));
    return key ? mapState.chronicle[key] : [];
}
// a new line that mostly says what one of their last five already said
function chronicleRepeats(name, text) {
    const stems = t0 => new Set(syncStems(t0).map(w => w.slice(0, 5)));   // "читала / читает" are one word
    const a = stems(text);
    if (a.size < 4) return false;
    return chronicleOf(name).slice(-5).some(x => {
        const b = stems(x.text); if (!b.size) return false;
        let i = 0; for (const w of a) if (b.has(w)) i++;
        return i / (a.size + b.size - i) >= 0.55;
    });
}
function addChronicle(name, text, when, at) {
    if (!mapState.chronicle || typeof mapState.chronicle !== 'object') mapState.chronicle = {};
    const key = Object.keys(mapState.chronicle).find(k => samePerson(k, name)) || name;
    const list = mapState.chronicle[key] || (mapState.chronicle[key] = []);
    const entry = { when: when || '', text: String(text).trim().slice(0, 300), day: storyDay() };
    if (at) entry.at = at;                                      // for the morning summary
    if (list.some(x => x.at && x.at === entry.at && x.text === entry.text)) return;
    list.push(entry);
    // the list is copied into the chat with every save — kept short
    if (list.length > 8) list.splice(0, list.length - 8);
}
function clockLabel() {
    const now = sceneNow();
    return [now && now.date, mapState.lastPart ? t('part_' + mapState.lastPart) : ''].filter(Boolean).join(' · ');
}
/* (1.10.20) BONDS between the people of the house — a quarrel, making up, growing closer — written by the
   chronicle, kept a few words per pair, cooling after five story days (no longer told to the model, still
   shown and editable); and GUESTS — now and then one of them comes to you (off unless switched on). */
const BOND_FRESH_DAYS = 5;
function storyDay() { return Number(mapState.dayN) || 0; }
function bondsAll() { if (!Array.isArray(mapState.bonds)) mapState.bonds = []; return mapState.bonds; }
function bondOf(a, b) { return bondsAll().find(x => (samePerson(x.a, a) && samePerson(x.b, b)) || (samePerson(x.a, b) && samePerson(x.b, a))) || null; }
function setBond(a, b, state) {
    a = String(a || '').trim().slice(0, 60); b = String(b || '').trim().slice(0, 60); state = String(state || '').trim().slice(0, 120);
    if (!a || !b || samePerson(a, b) || !state || isJunkText(state)) return false;
    const ex = bondOf(a, b);
    if (ex) { ex.state = state; ex.day = storyDay(); ex.at = Date.now(); }
    else { bondsAll().push({ a, b, state, day: storyDay(), at: Date.now() }); if (bondsAll().length > 40) bondsAll().splice(0, bondsAll().length - 40); }
    return true;
}
function dropBond(a, b) { const ex = bondOf(a, b); if (ex) mapState.bonds = bondsAll().filter(x => x !== ex); }
function bondAge(x) { return Math.max(0, storyDay() - (Number(x.day) || 0)); }
function bondAgeText(x) { const d = bondAge(x); return d === 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`; }
// the fresh ones among these people, for the model
function bondsText(names) {
    const list = bondsAll().filter(x => bondAge(x) <= BOND_FRESH_DAYS && names.some(n => samePerson(n, x.a)) && names.some(n => samePerson(n, x.b)));
    return list.length ? 'BONDS:\n' + list.map(x => `- ${x.a} ↔ ${x.b}: ${x.state} (${bondAgeText(x)})`).join('\n') : '';
}
const VISIT_KEY = 'rpg_map_visit';
function hideVisit() { const el = document.getElementById('rpg-visit'); if (el) el.remove(); notesTidy(); }
function showVisit(name, why) {
    try {
        hideVisit();
        const el = document.createElement('div');
        el.id = 'rpg-visit';
        el.className = 'rpg-note';
        el.setAttribute('role', 'status');
        el.innerHTML = `<button type="button" class="rpg-voices-x" data-v="later" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">×</button>
            <div class="rpg-voices-t"><i class="fa-solid fa-door-open" aria-hidden="true"></i> ${escapeHtml(t('visit_title', { name }))}</div>
            ${why ? `<div class="rpg-visit-why">${escapeHtml(why)}</div>` : ''}
            <div class="rpg-visit-acts"><button type="button" class="rpg-visit-btn main" data-v="in">${escapeHtml(t('visit_in'))}</button><button type="button" class="rpg-visit-btn" data-v="later">${escapeHtml(t('visit_later'))}</button></div>`;
        notesBox().appendChild(el);
        notesPlace(notesBox());
        const myChat = getContext().chatId;
        el.addEventListener('click', e => {
            const b0 = e.target.closest('[data-v]');
            if (!b0) return;
            hideVisit();
            if (!ownsChat(myChat)) return;
            const user = getContext().name1 || 'the player';
            if (b0.dataset.v === 'in') {
                const cur = whereOf(name);
                setWhere(name, Object.assign({}, cur, { kind: 'you', by: 'visit' }));
                // the story model hears it once, with the next reply
                setExtensionPrompt(VISIT_KEY, `\n[${name} has just come in to see ${user}: ${why || ''}]\n`.replace(': ]', ']'), 1, 0, false, extension_prompt_roles.SYSTEM);
                mapState.visitPending = true;
            } else addChronicle(name, t('visit_turned', { name, user }), clockLabel(), Date.now());
            saveMapState(); refreshWorld();
        });
    } catch (e) { console.warn('[RPG Map] guest', e); }
}
// a guest, at most one a story day
function maybeVisit(name, why) {
    const oh = ohSettings();
    if (!oh.visits || document.getElementById('rpg-visit')) return false;
    if (mapState.visitDay === storyDay() && mapState.visitDay !== undefined) return false;
    mapState.visitDay = storyDay();
    showVisit(name, String(why || '').trim().slice(0, 200));
    return true;
}
// the chronicle into the Diary's events, when asked for
function chronicleToDiary(name, text, where, withNames) {
    try {
        if (!ohSettings().toDiary) return;
        const d = window.RPG && window.RPG.diary;
        if (!d || !d.available || (d.isEnabled && !d.isEnabled()) || typeof d.addEvent !== 'function') return;
        d.addEvent({ title: String(text).slice(0, 40), what: String(text), who: [name].concat(withNames || []).join(', '), where: where || '', when: clockLabel() });
    } catch (e) { console.warn('[RPG Map] chronicle → diary', e); }
}

let chronicleBusy = false;
async function runChronicle() {
    const oh = ohSettings();
    if (!oh.chronicle || chronicleBusy || apiProblem()) return 0;
    const cast = whereCast();
    const who = cast.filter(c => isFree(c.name) && worldMayMove(whereOf(c.name, cast)));
    if (!who.length) return 0;
    const myChat = getContext().chatId;
    chronicleBusy = true;
    try {
        const rooms = allRooms();
        const personas = await ohPersonas(who.map(c => c.name));
        if (!ownsChat(myChat)) return 0;
        const lines = who.map(c => {
            const w = whereOf(c.name, cast);
            const fixed = (routineCovers(c.name) || w.held) ? ' (their routine fixes this place for now)' : '';
            const past = chronicleOf(c.name).slice(-5).map(x => `${x.when ? x.when + ': ' : ''}${x.text}`).join(' / ');
            return `- ${c.name} — noted at: ${whereLabel(w)}${fixed}${w.doing ? `; doing: ${w.doing}` : ''}${w.plan ? `; plan: ${w.plan.text}` : ''}${past ? `\n  lately: ${past}` : ''}`;
        }).join('\n');
        const tail = (getContext().chat || []).filter(m => m && !m.is_system).slice(-8)
            .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 500)}`).join('\n\n');
        // the rest of the house: met where they are, never moved; whoever is with the player is not off-screen
        const others = cast.filter(c => !who.includes(c) && worldMayMove(whereOf(c.name, cast)));
        const otherLines = others.map(c => `- ${c.name} — ${whereLabel(whereOf(c.name, cast))}`).join('\n');
        const clock = sceneClock() || (clockLabel() ? `NOW: ${clockLabel()}` : '');
        const sys = (String(oh.chroniclePrompt || '').trim() ? oh.chroniclePrompt : CHRONICLE_PROMPT_DEFAULT).split('{LANG}').join(t('ai_lang_text')).split('{VISITS}').join(oh.visits ? CHRONICLE_VISITS : CHRONICLE_NO_VISITS);
        const bondsTxt = oh.bonds !== false ? bondsText(who.concat(others).map(c => c.name)) : '';
        const user = `CHARACTERS:\n${lines}${otherLines ? `\n\nOTHER PEOPLE (not moved; can be met where they are):\n${otherLines}` : ''}${bondsTxt ? `\n\n${bondsTxt}` : ''}\n\nWHO THEY ARE:\n${personas}\n\nKNOWN ROOMS: ${(multiMap() ? '\n' + roomsText(rooms, 2000) : rooms.map(r => r.room).join(', ').slice(0, 2000)) || '(none)'}${clock ? `\n\n${clock}` : ''}\n\nTHE STORY'S LATEST MESSAGES (do not contradict them):\n${tail}`;
        const res = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.chronicle || raw.entries));
            return Array.isArray(arr) ? arr : null;
        }, 'chronicle', { model: String(oh.model || '').trim() || undefined, maxTokens: 2000 });
        if (!ownsChat(myChat) || !res) return 0;
        const when = clockLabel();
        const at = Date.now();
        const mates = who.concat(others);
        let n = 0, visitDone = false;
        res.forEach(e => {
            if (!e || typeof e !== 'object') return;
            const c = matchCast(e.name, who);
            if (!c) return;
            const cur = whereOf(c.name, cast);
            if (!worldMayMove(cur)) return;
            // the same day again in other words: the line is not noted (where they are and what they do still moves)
            const again = typeof e.text === 'string' && chronicleRepeats(c.name, e.text);
            const withNames = (Array.isArray(e.with) ? e.with : (typeof e.with === 'string' ? e.with.split(/[,;]/) : [])).map(x => { const o = matchCast(String(x || '').trim(), mates); return o ? o.name : ''; }).filter(Boolean);
            if (typeof e.text === 'string' && e.text.trim() && !isJunkText(e.text) && !again) {
                addChronicle(c.name, e.text, when, at);
                chronicleToDiary(c.name, e.text.trim(), e.room || e.elsewhere || '', withNames);
                // spent with someone: the same line is theirs too — scenes and letters with them see it
                const withList = Array.isArray(e.with) ? e.with : (typeof e.with === 'string' ? e.with.split(/[,;]/) : []);
                withList.forEach(x => {
                    const o = matchCast(String(x || '').trim(), mates);
                    // two people in rooms on different maps did not spend the evening together
                    const a = whereOf(c.name, cast), b2 = o ? whereOf(o.name, cast) : null;
                    const apart = b2 && a.kind === 'room' && b2.kind === 'room' && refMap(a) && refMap(b2) && refMap(a) !== refMap(b2);
                    if (o && o !== c && !samePerson(o.name, c.name) && !apart) addChronicle(o.name, e.text, when, at);
                });
            }
            const next = Object.assign({}, cur);
            if (!routineCovers(c.name) && !cur.held) {            // the routine keeps its place; so does being held
                let slot = slotFromAnswer(e.room, e.elsewhere, rooms, refMap(cur));
                // off-screen life stays on their own map: a chronicle line does not carry
                // Leo from the city to a bedroom in the country house (a plan or the chat can)
                if (slot && slot.kind === 'room' && cur.kind === 'room' && refMap(cur) && slot.map && slot.map !== refMap(cur)) slot = null;
                if (slot) { Object.assign(next, slot); if (slot.kind === 'away') { delete next.room; delete next.loc; delete next.block; delete next.map; } else delete next.text; next.by = 'life'; }
            }
            if (typeof e.doing === 'string' && e.doing.trim() && !isJunkText(e.doing)) next.doing = e.doing.trim().slice(0, 200);
            setWhere(c.name, next);
            // how two of them stand now
            if (oh.bonds !== false && e.bond && typeof e.bond === 'object') {
                const o = matchCast(String(e.bond.with || '').trim(), mates);
                if (o && !samePerson(o.name, c.name)) setBond(c.name, o.name, e.bond.state);
            }
            // a guest
            if (oh.visits && e.visit === true && !visitDone) visitDone = maybeVisit(c.name, e.visit_why);
            n++;
        });
        if (n) { saveMapState(); refreshWorld(); }
        return n;
    } catch (e) {
        console.warn('[RPG Map] chronicle', e);
        return 0;
    } finally { chronicleBusy = false; }
}

/* ---------- 4. a short "who is where" for the story model (off by default) ---------- */
const WHEREABOUTS_KEY = 'rpg_map_whereabouts';
function updateWhereaboutsInjection() {
    try {
        const oh = ohSettings();
        if (!settings.enabled || !oh.injectWhere || !mapState) { setExtensionPrompt(WHEREABOUTS_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); return; }
        const cast = whereCast();
        const items = cast.map(c => {
            const w = whereOf(c.name, cast);
            if (w.kind === 'unknown') return '';
            return `${c.name} — ${w.kind === 'you' ? t('inj_where_with', { user: getContext().name1 || 'the player' }) : whereLabel(w)}${w.doing ? ` (${w.doing})` : ''}`;
        }).filter(Boolean);
        if (!items.length) { setExtensionPrompt(WHEREABOUTS_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); return; }
        setExtensionPrompt(WHEREABOUTS_KEY, `\n[${t('inj_where_head')} ${items.join('; ')}.]\n`, 1, Math.max(0, oh.whereDepth ?? 6), false, extension_prompt_roles.SYSTEM);
    } catch (e) { }
}

/* ---------- 5. faces on the map ---------- */
function faceHtml(c) {
    const title = escapeHtml(c.name);
    if (c.avatar) return `<img class="rpg-face" src="/thumbnail?type=avatar&file=${encodeURIComponent(c.avatar)}" alt="" title="${title}" loading="lazy" draggable="false">`;
    const initials = escapeHtml(String(c.name).trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase());
    let hue = 0; for (const ch of c.name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
    return `<span class="rpg-face rpg-face-npc" style="background:hsl(${hue},40%,40%)" title="${title}">${initials}</span>`;
}
// room key → people in it; those with you stand in your room
function facesByRoom() {
    const out = new Map();
    if (ohSettings().faces === false) return out;
    const cast = whereCast();
    const me = playerRef();
    cast.forEach(c => {
        const w = whereOf(c.name, cast);
        const ref = w.kind === 'room' ? w : (w.kind === 'you' ? me : null);
        if (!ref) return;
        const k = `${refMap(ref)}|${ref.block || ''}|${ref.loc || ''}|${ref.room}`;
        if (!out.has(k)) out.set(k, []);
        out.get(k).push(c);
    });
    return out;
}
function facesRowHtml(list) {
    if (!list || !list.length) return '';
    const shown = list.slice(0, 3).map(faceHtml).join('');
    const more = list.length > 3 ? `<span class="rpg-face rpg-face-more" title="${escapeHtml(list.slice(3).map(c => c.name).join(', '))}">+${list.length - 3}</span>` : '';
    return `<span class="rpg-room-faces">${shown}${more}</span>`;
}
// updates only the faces in the tree, without redrawing it
function refreshFaces() {
    try {
        const tree = document.getElementById('rpg-map-tree-container');
        if (!tree) return;
        const map = facesByRoom();
        const blocks = getActiveBlocks();
        const shown = activeMapId();            // only this tab's people stand in this tab's rooms
        tree.querySelectorAll('.rpg-map-subloc').forEach(row => {
            const b = blocks[+row.dataset.rowb], l = b && b.locations && b.locations[+row.dataset.rowl], s = l && l.sublocs && l.sublocs[+row.dataset.rows];
            if (!s) return;
            const html = facesRowHtml(map.get(`${shown}|${b.name || ''}|${l.name || ''}|${s.name}`));
            const old = row.querySelector('.rpg-room-faces');
            if (old) old.remove();
            // right after the name: the lock and the editor's buttons keep the far right
            const name = row.firstElementChild;
            if (html) (name ? name.insertAdjacentHTML('afterend', html) : row.insertAdjacentHTML('beforeend', html));
        });
    } catch (e) { }
}
// after anything moved: the faces, the prompt summary, the open list, the voices
function refreshWorld() {
    refreshFaces();
    updateWhereaboutsInjection();
    if ($('#rpg-where-view').length) renderWhereView(true);
    checkVoices();
}

function buildSettingsHtml() {
    const sub = (title, body, extra = '') => `
            <div class="inline-drawer rpg-sub${extra}">
                <div class="inline-drawer-toggle inline-drawer-header rpg-subtoggle">
                    <b>${title}</b>
                    <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                </div>
                <div class="inline-drawer-content" style="display:none;">${body}
                </div>
            </div>`;
    return `
<div class="extension_settings rpg-map-settings">
    <div class="inline-drawer">
        <div class="rpg-map-toggle inline-drawer-header" style="cursor: pointer;">
            <b><i class="fa-solid fa-map-location-dot"></i> ${t('set_header')}</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" id="rpg-map-drawer-content" style="display: none;">
            <label class="checkbox_label"><input type="checkbox" id="rpg-map-enabled"> ${t('set_enable')}</label>
            <label for="rpg-map-language">${t('set_language')}</label>
            <select id="rpg-map-language" class="text_pole">
                <option value="en">English</option>
                <option value="ru">Русский</option>
            </select>

            <hr class="sysHR">
            <h4>${t('set_api')}</h4>
            <label for="rpg-map-base">${t('set_url')}</label>
            <input type="text" id="rpg-map-base" class="text_pole" placeholder="https://openrouter.ai/api/v1">
            <div class="rpg-row">
                <div><label for="rpg-map-key">${t('set_key')}</label>
                    <input type="password" id="rpg-map-key" class="text_pole" placeholder="sk-…" autocomplete="off"></div>
                <div><label for="rpg-map-model">${t('set_model')}</label>
                    <input type="text" id="rpg-map-model" class="text_pole" placeholder="provider/model"></div>
            </div>
            <small id="rpg-map-route"></small>
            <div class="rpg-row">
                <div><label for="rpg-map-depth">${t('set_depth')}</label>
                    <input type="number" id="rpg-map-depth" class="text_pole" min="0"></div>
                <div><label for="rpg-map-event-chance">${t('set_event_chance')}</label>
                    <input type="number" id="rpg-map-event-chance" class="text_pole" min="0" max="1" step="0.05"></div>
            </div>
            <label class="checkbox_label"><input type="checkbox" id="rpg-map-inchat"> ${t('set_inchat')}</label>
            <small>${t('set_gen_counts')}</small>
            <div class="rpg-row rpg-gen-counts">
                <div><label for="rpg-map-gen-blocks">${t('set_gen_blocks')}</label>
                    <input type="number" id="rpg-map-gen-blocks" class="text_pole" min="1" max="8" step="1"></div>
                <div><label for="rpg-map-gen-locs">${t('set_gen_locs')}</label>
                    <input type="number" id="rpg-map-gen-locs" class="text_pole" min="1" max="8" step="1"></div>
                <div><label for="rpg-map-gen-rooms">${t('set_gen_rooms')}</label>
                    <input type="number" id="rpg-map-gen-rooms" class="text_pole" min="1" max="10" step="1"></div>
            </div>
            <label class="checkbox_label"><input type="checkbox" id="rpg-map-autobuild"> ${t('set_autobuild')}</label>
            <label for="rpg-map-scene-sync">${t('set_sync')}</label>
            <select id="rpg-map-scene-sync" class="text_pole">
                <option value="ask">${t('set_sync_ask')}</option>
                <option value="auto">${t('set_sync_auto')}</option>
                <option value="off">${t('set_sync_off')}</option>
            </select>
            ${sub('📝 ' + t('desc_sub'), `
                <label for="rpg-map-dstyle-set">${t('ds_lbl')}</label>
                <select id="rpg-map-dstyle-set" class="text_pole rpg-map-dstyle"></select>
                <small>${t('ds_card')}</small>
                <label for="rpg-map-desc-prompt">${t('desc_prompt')}</label>
                <textarea id="rpg-map-desc-prompt" class="text_pole" rows="6"></textarea>
                <small>${t('desc_prompt_hint')}</small>
                <div class="rpg-btnrow"><div class="menu_button" id="rpg-map-desc-reset">${t('ex_reset')}</div></div>`)}

            <hr class="sysHR">
            <div class="rpg-ex">
                <h4>${t('ex_h')}</h4>
                <div class="rpg-row">
                    <div><label for="rpg-ex-from">${t('ex_from')}</label>
                        <select id="rpg-ex-from" class="text_pole">
                            <option value="model2">${t('ex_from_model2')}</option>
                            <option value="main">${t('ex_from_main')}</option>
                            <option value="off">${t('ex_from_off')}</option>
                        </select></div>
                    <div class="rpg-num"><label for="rpg-ex-depth">${t('ex_depth')}</label>
                        <input type="number" id="rpg-ex-depth" class="text_pole" min="0" max="50"></div>
                </div>
                <div class="rpg-ex-m2">
                    <label for="rpg-ex-model">${t('ex_model')}</label>
                    <input type="text" id="rpg-ex-model" class="text_pole" placeholder="${t('ex_model_ph')}">
                    <div class="rpg-row">
                        <div><label for="rpg-ex-scan">${t('ex_scan')}</label><input type="number" id="rpg-ex-scan" class="text_pole" min="1" max="30"></div>
                        <div><label for="rpg-ex-count">${t('ex_count')}</label><input type="number" id="rpg-ex-count" class="text_pole" min="2" max="6"></div>
                    </div>
                </div>${sub('📝 ' + t('sub_prompts'), `
                    <div class="rpg-ex-m2">
                        <label for="rpg-ex-prompt">${t('ex_prompt')}</label>
                        <textarea id="rpg-ex-prompt" class="text_pole" rows="5"></textarea>
                        <div class="rpg-btnrow"><div class="menu_button" id="rpg-ex-prompt-reset">${t('ex_reset')}</div></div>
                    </div>
                    <label for="rpg-ex-rule">${t('ex_rule')}</label>
                    <textarea id="rpg-ex-rule" class="text_pole" rows="7"></textarea>
                    <div class="rpg-btnrow"><div class="menu_button" id="rpg-ex-rule-reset">${t('ex_reset')}</div></div>`)}
            </div>

            <hr class="sysHR">
            <div class="rpg-tr">
                <h4>${t('tr_h')}</h4>
                <label class="checkbox_label"><input type="checkbox" id="rpg-tr-enabled"> ${t('tr_set_enabled')}</label>
                <label class="checkbox_label"><input type="checkbox" id="rpg-tr-oncreate"> ${t('tr_set_oncreate')}</label>
                <label class="checkbox_label"><input type="checkbox" id="rpg-tr-combat"> ${t('tr_set_combat')}</label>
                <label class="checkbox_label"><input type="checkbox" id="rpg-tr-scancard"> ${t('tr_set_scancard')}</label>
                <label class="checkbox_label"><input type="checkbox" id="rpg-tr-scanlore"> ${t('tr_set_scanlore')}</label>
                <div class="rpg-row">
                    <div class="rpg-num"><label for="rpg-tr-depth">${t('tr_set_depth')}</label><input type="number" id="rpg-tr-depth" class="text_pole" min="0" max="50"></div>
                    <div class="rpg-num"><label for="rpg-tr-every">${t('tr_set_every')}</label><input type="number" id="rpg-tr-every" class="text_pole" min="1" max="5"></div>
                </div>
                <div class="rpg-row">
                    <div class="rpg-num"><label for="rpg-tr-long">${t('tr_set_long')}</label><input type="number" id="rpg-tr-long" class="text_pole" min="2" max="50"></div>
                    <div class="rpg-num"><label for="rpg-tr-steps">${t('tr_set_steps')}</label><input type="number" id="rpg-tr-steps" class="text_pole" min="3" max="6"></div>
                </div>
                <div class="rpg-row">
                    <div class="rpg-num"><label for="rpg-tr-bosses">${t('tr_set_bosses')}</label><input type="number" id="rpg-tr-bosses" class="text_pole" min="1" max="5"></div>
                    <div class="rpg-num"><label for="rpg-tr-max">${t('tr_set_max')}</label><input type="number" id="rpg-tr-max" class="text_pole" min="1" max="6"></div>
                </div>
                <label for="rpg-tr-model">${t('tr_set_model')}</label>
                <input type="text" id="rpg-tr-model" class="text_pole" placeholder="${t('ex_model_ph')}" maxlength="200">
                <div class="rpg-btnrow"><div class="menu_button" id="rpg-tr-pick"><i class="fa-solid fa-id-card"></i> ${t('tr_pick_btn')}</div></div>
                <small>${t('tr_pick_note')}</small>
                <div id="rpg-tr-list" class="rpg-tr-list"></div>${sub('📝 ' + t('sub_prompts'), `
                    <label for="rpg-tr-p-build">${t('tr_p_build')}</label>
                    <textarea id="rpg-tr-p-build" class="text_pole" rows="8"></textarea>
                    <div class="rpg-btnrow"><div class="menu_button rpg-tr-reset" data-for="buildPrompt">${t('ex_reset')}</div></div>
                    <label for="rpg-tr-p-judge">${t('tr_p_judge')}</label>
                    <textarea id="rpg-tr-p-judge" class="text_pole" rows="6"></textarea>
                    <div class="rpg-btnrow"><div class="menu_button rpg-tr-reset" data-for="judgePrompt">${t('ex_reset')}</div></div>
                    <label for="rpg-tr-p-pick">${t('tr_p_pick')}</label>
                    <textarea id="rpg-tr-p-pick" class="text_pole" rows="5"></textarea>
                    <div class="rpg-btnrow"><div class="menu_button rpg-tr-reset" data-for="pickPrompt">${t('ex_reset')}</div></div>
                    <label for="rpg-tr-p-rule">${t('tr_p_rule')}</label>
                    <textarea id="rpg-tr-p-rule" class="text_pole" rows="4"></textarea>
                    <div class="rpg-btnrow"><div class="menu_button rpg-tr-reset" data-for="rule">${t('ex_reset')}</div></div>`)}
            </div>

            <hr class="sysHR">
            <h4>${t('set_scan')}</h4>
            <label class="checkbox_label"><input type="checkbox" id="rpg-map-scan-card"> ${t('set_use_card')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-map-scan-lore"> ${t('set_use_lore')}</label>

            <hr class="sysHR">
            <h4>🎵 ${t('amb_h')}</h4>
            <label class="checkbox_label"><input type="checkbox" id="rpg-amb-toggle"> ${t('amb_on')}</label>
            <small>${t('amb_hint')}</small>
            <div class="rpg-slider">
                <label for="rpg-amb-vol">${t('amb_vol')}</label>
                <input type="range" id="rpg-amb-vol" min="0" max="100" step="5">
                <span id="rpg-amb-vol-val"></span>
            </div>
            <label class="checkbox_label"><input type="checkbox" id="rpg-amb-room"> ${t('amb_room')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-amb-pad"> ${t('amb_pad')}</label>
            <small>${t('amb_pad_hint')}</small>
            <label class="checkbox_label"><input type="checkbox" id="rpg-amb-music"> ${t('mus_on')}</label>
            <div class="rpg-slider">
                <label for="rpg-amb-musvol">${t('mus_vol')}</label>
                <input type="range" id="rpg-amb-musvol" min="0" max="100" step="5">
                <span id="rpg-amb-musvol-val"></span>
            </div>
            <small>${t('mus_hint')}</small>${sub('🎼 ' + t('sub_composer'), `
                <div class="rpg-inline">
                    <label for="rpg-mus-lines">${t('mus_lines')}</label>
                    <input type="number" id="rpg-mus-lines" class="text_pole" min="0" max="12">
                </div>
                <label for="rpg-mus-prompt">${t('mus_prompt')}</label>
                <textarea id="rpg-mus-prompt" class="text_pole rpg-mono" rows="8"></textarea>
                <small>${t('mus_prompt_hint')}</small>
                <div class="rpg-btnrow"><button type="button" class="menu_button" id="rpg-mus-prompt-reset">${t('mus_reset')}</button></div>`)}
            <div class="rpg-btnrow"><div class="menu_button" id="rpg-amb-test">${t('amb_test')}</div></div>

            <hr class="sysHR">
            <h4>${t('img_section')}</h4>
            <label class="checkbox_label"><input type="checkbox" id="rpg-img-enabled"> ${t('img_enable')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-img-syncbg"> ${t('set_sync_bg')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-img-savebg"> ${t('set_save_bg')}</label>${sub('🔌 ' + t('sub_img_api'), `
                <small id="rpg-img-hubnote" style="display:none; margin: 4px 0 8px; font-size: .8rem; opacity: .85;"></small>
                <label for="rpg-img-mode">${t('img_mode')}</label>
                <select id="rpg-img-mode" class="text_pole">
                    <option value="auto">${t('img_mode_auto')}</option>
                    <option value="openrouter">${t('img_mode_openrouter')}</option>
                    <option value="openai">${t('img_mode_openai')}</option>
                </select>
                <label for="rpg-img-url">${t('img_api_url')}</label>
                <input type="text" id="rpg-img-url" class="text_pole" placeholder="https://…/v1">
                <div class="rpg-row">
                    <div><label for="rpg-img-key">${t('img_api_key')}</label>
                        <input type="password" id="rpg-img-key" class="text_pole" placeholder="sk-…" autocomplete="off"></div>
                    <div><label for="rpg-img-model">${t('img_model')}</label>
                        <input type="text" id="rpg-img-model" class="text_pole" placeholder="provider/model"></div>
                </div>`)}${sub('🎨 ' + t('sub_img_look'), `
                <div class="rpg-row">
                    <div><label for="rpg-img-size-preset">${t('img_size_lbl')}</label>
                        <select id="rpg-img-size-preset" class="text_pole" title="${t('img_size')}">
                            <option value="">${t('img_size_custom')}</option>
                            <option value="1024x576">1024×576 (16:9)</option>
                            <option value="1280x720">1280×720 (16:9)</option>
                            <option value="1700x900">1700×900 (17:9)</option>
                            <option value="1920x1080">1920×1080 (16:9 Full HD)</option>
                        </select></div>
                    <div class="rpg-num2"><label for="rpg-img-size">&nbsp;</label>
                        <input type="text" id="rpg-img-size" class="text_pole" placeholder="1024x576"></div>
                </div>
                <label for="rpg-img-style">${t('img_style')}</label>
                <input type="text" id="rpg-img-style" class="text_pole" placeholder="${t('img_style')}">${styleSettingsHtml()}
                <div class="rpg-row">
                    <div><label for="rpg-img-time">${t('img_time')}</label>
                        <input type="text" id="rpg-img-time" class="text_pole"></div>
                    <div><label for="rpg-img-weather">${t('img_weather')}</label>
                        <input type="text" id="rpg-img-weather" class="text_pole"></div>
                </div>
                <label for="rpg-img-frame">${t('img_frame')}</label>
                <select id="rpg-img-frame" class="text_pole">
                    <option value="plain">${t('img_frame_plain')}</option>
                    <option value="worn">${t('img_frame_worn')}</option>
                </select>
                <label for="rpg-img-template">${t('img_template')}</label>
                <textarea id="rpg-img-template" class="text_pole" rows="6"></textarea>
                <label for="rpg-img-todprompt">${t('tod_prompt')}</label>
                <textarea id="rpg-img-todprompt" class="text_pole" rows="4"></textarea>
                <div class="menu_button menu_button_icon" id="rpg-img-todreset"><i class="fa-solid fa-rotate-left"></i> ${t('tod_reset')}</div>
                <label for="rpg-img-seasons">${t('sea_mode')}</label>
                <select id="rpg-img-seasons" class="text_pole"><option value="off">${t('sea_off')}</option><option value="season">${t('sea_season')}</option><option value="full">${t('sea_full')}</option></select>
                <div id="rpg-img-sea-box">
                    <label class="checkbox_label"><input type="checkbox" id="rpg-img-south"> ${t('sea_south')}</label>
                    <label for="rpg-img-seaprompt">${t('sea_prompt')}</label>
                    <textarea id="rpg-img-seaprompt" class="text_pole" rows="4"></textarea>
                    <div class="menu_button menu_button_icon" id="rpg-img-seareset"><i class="fa-solid fa-rotate-left"></i> ${t('tod_reset')}</div>
                </div>`)}

            <hr class="sysHR">
            <h4>${t('scene_h')}</h4>
            <label for="rpg-scene-style">${t('scene_style')}</label>
            <select id="rpg-scene-style" class="text_pole">
                <option value="fade">${t('scene_fade')}</option>
                <option value="dark">${t('scene_dark')}</option>
                <option value="drift">${t('scene_drift')}</option>
            </select>
            <small>${t('scene_hint')}</small>
            <label class="checkbox_label"><input type="checkbox" id="rpg-scene-title"> ${t('scene_title')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-scene-life"> ${t('scene_life')}</label>

            <hr class="sysHR">
            <h4>${t('oh_h')}</h4>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-auto"> ${t('oh_auto')}</label>
            <div class="rpg-row">
                <div><label for="rpg-oh-every">${t('oh_every')}</label><input type="number" id="rpg-oh-every" class="text_pole" min="2" max="100"></div>
                <div><label for="rpg-oh-scan">${t('oh_scan')}</label><input type="number" id="rpg-oh-scan" class="text_pole" min="4" max="80"></div>
            </div>
            <label for="rpg-oh-model">${t('oh_model')}</label>
            <input type="text" id="rpg-oh-model" class="text_pole" placeholder="${t('ex_model_ph')}">
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-compress"> ${t('oh_compress')}</label>
            <div class="rpg-inline rpg-oh-comprow"><label for="rpg-oh-over">${t('oh_compress_over')}</label><input type="number" id="rpg-oh-over" class="text_pole" min="100" max="4000" step="50"></div>
            <div class="rpg-btnrow"><div class="menu_button" id="rpg-oh-briefs-reset">${t('oh_briefs_reset')} (<span id="rpg-oh-briefs-n">0</span>)</div></div>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-announce"> ${t('oh_announce')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-scenecast"> ${t('oh_scenecast')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-onclock"> ${t('oh_onclock')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-voices"> ${t('oh_voices')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-after"> ${t('oh_after')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-chron"> ${t('oh_chron')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-digest"> ${t('oh_digest')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-bonds"> ${t('oh_bonds')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-visits"> ${t('oh_visits')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-todiary"> ${t('oh_todiary')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-faces"> ${t('oh_faces')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-injwhere"> ${t('oh_injwhere')}</label>
            <div class="rpg-inline rpg-oh-wrow"><label for="rpg-oh-wdepth">${t('oh_depth')}</label><input type="number" id="rpg-oh-wdepth" class="text_pole" min="0" max="50"></div>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-scenetime"> ${t('oh_scenetime')}</label>
            <small id="rpg-oh-scenetime-note"></small>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-muffle"> ${t('oh_muffle_set')}</label>
            <div class="rpg-inline"><label for="rpg-oh-lines">${t('oh_lines')}</label><input type="number" id="rpg-oh-lines" class="text_pole" min="2" max="12"></div>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-inject"> ${t('oh_inject')}</label>
            <div class="rpg-row rpg-oh-injrow">
                <div><label for="rpg-oh-depth">${t('oh_depth')}</label><input type="number" id="rpg-oh-depth" class="text_pole" min="0" max="50"></div>
                <div><label for="rpg-oh-keep">${t('oh_keep')}</label><input type="number" id="rpg-oh-keep" class="text_pole" min="1" max="10"></div>
            </div>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-inject-letters"> ${t('oh_inject_letters')}</label>
            <div class="rpg-row rpg-oh-letrow">
                <div><label for="rpg-oh-ldepth">${t('oh_depth')}</label><input type="number" id="rpg-oh-ldepth" class="text_pole" min="0" max="50"></div>
                <div><label for="rpg-oh-lkeep">${t('oh_keep_letters')}</label><input type="number" id="rpg-oh-lkeep" class="text_pole" min="1" max="10"></div>
            </div>
            <small>${t('oh_inject_hint')}</small>${sub('📝 ' + t('sub_prompts'), `
                <label for="rpg-oh-preset">${t('oh_preset')}</label>
                <select id="rpg-oh-preset" class="text_pole">
                    <option value="main">${t('oh_preset_main')}</option>
                    <option value="own">${t('oh_preset_own')}</option>
                    <option value="custom">${t('oh_preset_custom')}</option>
                </select>
                <label for="rpg-oh-bp">${t('oh_p_brief')}</label>
                <textarea id="rpg-oh-bp" class="text_pole" rows="6"></textarea>
                <div class="rpg-btnrow"><div class="menu_button rpg-oh-reset" data-for="briefPrompt">${t('ex_reset')}</div></div>
                <label for="rpg-oh-ap">${t('oh_p_after')}</label>
                <textarea id="rpg-oh-ap" class="text_pole" rows="6"></textarea>
                <div class="rpg-btnrow"><div class="menu_button rpg-oh-reset" data-for="afterPrompt">${t('ex_reset')}</div></div>
                <label for="rpg-oh-cp">${t('oh_p_chron')}</label>
                <textarea id="rpg-oh-cp" class="text_pole" rows="6"></textarea>
                <div class="rpg-btnrow"><div class="menu_button rpg-oh-reset" data-for="chroniclePrompt">${t('ex_reset')}</div></div>
                <label for="rpg-oh-rp">${t('oh_p_routine')}</label>
                <textarea id="rpg-oh-rp" class="text_pole" rows="6"></textarea>
                <div class="rpg-btnrow"><div class="menu_button rpg-oh-reset" data-for="routinePrompt">${t('ex_reset')}</div></div>
                <label for="rpg-oh-wp">${t('oh_p_where')}</label>
                <textarea id="rpg-oh-wp" class="text_pole" rows="6"></textarea>
                <div class="rpg-btnrow"><div class="menu_button rpg-oh-reset" data-for="wherePrompt">${t('ex_reset')}</div></div>
                <label for="rpg-oh-dp">${t('oh_p_door')}</label>
                <textarea id="rpg-oh-dp" class="text_pole" rows="7"></textarea>
                <div class="rpg-btnrow"><div class="menu_button rpg-oh-reset" data-for="doorPrompt">${t('ex_reset')}</div></div>
                <label for="rpg-oh-lp">${t('oh_p_letter')}</label>
                <textarea id="rpg-oh-lp" class="text_pole" rows="6"></textarea>
                <div class="rpg-btnrow"><div class="menu_button rpg-oh-reset" data-for="letterPrompt">${t('ex_reset')}</div></div>`)}

            <hr class="sysHR">
            <h4>${t('set_saves')}</h4>
            <div class="rpg-btnrow">
                <button type="button" id="rpg-map-export-btn" class="menu_button"><i class="fa-solid fa-file-export"></i> ${t('set_export')}</button>
                <button type="button" id="rpg-map-export-full-btn" class="menu_button"><i class="fa-solid fa-file-zipper"></i> ${t('set_export_full')}</button>
                <button type="button" id="rpg-map-import-btn" class="menu_button"><i class="fa-solid fa-file-import"></i> ${t('set_import')}</button>
            </div>

            <hr class="sysHR">
            <button type="button" id="rpg-map-force-regen-btn" class="menu_button rpg-regen"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('set_force_regen')}</button>
        </div>
    </div>
</div>
`;
}


/* The settings in framed groups, the way RPG Vitals has them: each <h4> heading and what follows it,
   up to the next heading, go into one frame. Nothing is rebuilt — the same elements are moved, so every
   id and every handler stays as it was. A nested drawer stands on its own; the old rulers go. */
function frameSettings(root) {
    if (!root) return;
    root.querySelectorAll('.inline-drawer-content').forEach(content => {
        if (content.dataset.framed) return;
        content.dataset.framed = '1';
        let box = null;
        [...content.children].forEach(el => {
            if (el.tagName === 'H4') {
                box = document.createElement('div');
                box.className = 'tsx-frame';
                content.insertBefore(box, el);
                el.classList.add('tsx-framehead');
                box.appendChild(el);
                return;
            }
            if (el.tagName === 'HR' && el.classList.contains('sysHR')) { el.remove(); return; }
            // a drawer inside the settings: framed like the rest, still opening and closing
            if (el.classList.contains('inline-drawer')) { el.classList.add('tsx-subframe'); box = null; return; }
            // what follows a drawer, before the next heading, is not left loose between frames
            if (!box && content.querySelector(':scope > .tsx-frame, :scope > .tsx-subframe')) {
                box = document.createElement('div');
                box.className = 'tsx-frame tsx-loose';
                content.insertBefore(box, el);
            }
            if (box) box.appendChild(el);
        });
    });
}

function mountSettings() {
    $('.rpg-map-settings').remove();
    $('#extensions_settings').append(buildSettingsHtml());
    frameSettings(document.querySelector('.rpg-map-settings'));

    $('.rpg-map-settings .rpg-map-toggle').on('click', function () {
        $('#rpg-map-drawer-content').slideToggle();
        $(this).find('.inline-drawer-icon').toggleClass('down up');
    });
    // the inner drawers are SillyTavern's own (.inline-drawer-toggle): its handler opens them

    $('#rpg-map-enabled').prop('checked', settings.enabled).on('change', function () {
        settings.enabled = this.checked; saveSettings();
        renderMapUI(); loadMapState();
    });

    // Built from the defaults rather than from a hand-written copy that stopped being
    // accurate the moment music, the pad switch and the library were added.
    const ambS = () => (settings.ambience || (settings.ambience = Object.assign({}, defaultSettings.ambience)));
    $('#rpg-amb-toggle').prop('checked', !!ambS().enabled).on('change', function () {
        ambS().enabled = this.checked; saveSettings();
        if (this.checked) { const sub = mapState.activeSubloc; if (sub) { ambPlayFor(sub); musStart(sub); } }
        else { ambStop(); ambUpdateBadge(null); }
    });
    $('#rpg-amb-vol').val(ambS().volume ?? 40).on('input', function () {
        ambS().volume = Math.max(0, Math.min(100, parseInt(this.value, 10) || 0)); $('#rpg-amb-vol-val').text(ambS().volume + '%');
        saveSettings(); ambSetVolumes();
    });
    $('#rpg-amb-vol-val').text((ambS().volume ?? 40) + '%');
    $('#rpg-amb-room').prop('checked', ambS().room !== false).on('change', function () {
        ambS().room = this.checked; saveSettings(); ambSetVolumes();
    });
    $('#rpg-amb-pad').prop('checked', ambS().padAlt === true).on('change', function () {
        ambS().padAlt = this.checked; saveSettings();
        // the pad is built, not faded: switching it on has to start it playing
        const sub = mapState.activeSubloc;
        if (ambS().enabled && sub) { ambStop(); ambPlayFor(sub); } else ambSetVolumes();
    });
    $('#rpg-amb-music').prop('checked', ambS().music !== false).on('change', function () {
        ambS().music = this.checked; saveSettings();
        const sub = mapState.activeSubloc;
        if (this.checked && ambS().enabled && sub) musStart(sub); else musStop();
        musUpdateBadge();
    });
    $('#rpg-amb-musvol').val(ambS().musicVol ?? 55).on('input', function () {
        ambS().musicVol = Math.max(0, Math.min(100, parseInt(this.value, 10) || 0));
        $('#rpg-amb-musvol-val').text(ambS().musicVol + '%');
        saveSettings();
        if (MUS.gain && MUS.ctx) MUS.gain.gain.setTargetAtTime(ambS().musicVol / 100, MUS.ctx.currentTime, 0.3);
    });
    $('#rpg-amb-musvol-val').text((ambS().musicVol ?? 55) + '%');

    $('#rpg-mus-lines').val(ambS().sceneLines ?? 1).on('change', function () {
        ambS().sceneLines = Math.max(0, Math.min(12, parseInt(this.value, 10) || 0));
        $(this).val(ambS().sceneLines); saveSettings();
    });
    $('#rpg-mus-prompt').val(ambS().prompt || MUS_DEFAULT_PROMPT).on('change', function () {
        ambS().prompt = $(this).val(); saveSettings();
    });
    $('#rpg-mus-prompt-reset').on('click', function (e) {
        e.preventDefault();
        ambS().prompt = MUS_DEFAULT_PROMPT;
        $('#rpg-mus-prompt').val(MUS_DEFAULT_PROMPT); saveSettings();
    });

    $('#rpg-amb-test').on('click', function () {
        ambS().enabled = true; saveSettings(); $('#rpg-amb-toggle').prop('checked', true);
        const sub = mapState.activeSubloc || { name: 'test', desc: 'rain on the window' };
        ambStop(); ambPlayFor(sub); musStop(true); musStart(sub);
    });
    $(document).off('click', '#rpg-amb-badge').on('click', '#rpg-amb-badge', ambToggleFromBadge);
    $(document).off('click', '#rpg-mus-reroll').on('click', '#rpg-mus-reroll', musReroll);
    $(document).off('change', '#rpg-mus-mood').on('change', '#rpg-mus-mood', function () {
        const v = this.value;
        if (v.startsWith('pin:')) musUsePiece(v.slice(4)); else musSetMood(v);
    });
    $(document).off('click', '#rpg-mus-compose').on('click', '#rpg-mus-compose', async function () {
        const sub = mapState.activeSubloc;
        if (!sub) return;
        const piece = await musCompose(sub, false);
        if (piece) { musStop(true); musStart(sub); musUpdateBadge(); }
    });
    $(document).off('click', '#rpg-mus-save').on('click', '#rpg-mus-save', musSaveCurrent);
    $(document).off('click', '#rpg-mus-brief').on('click', '#rpg-mus-brief', musAskBrief);
    $(document).off('change', '#rpg-amb-pick').on('change', '#rpg-amb-pick', function () { ambSetProfile(this.value); });
    $(document).off('click', '#rpg-amb-brief').on('click', '#rpg-amb-brief', ambAskBrief);
    $(document).off('click', '#rpg-mus-del').on('click', '#rpg-mus-del', musDeleteCurrent);
    $(document).off('click', '#rpg-mus-badge').on('click', '#rpg-mus-badge', function () {
        const a = settings.ambience || (settings.ambience = {});
        a.music = a.music === false;
        saveSettings(); $('#rpg-amb-music').prop('checked', a.music);
        if (a.music) { const sub = mapState.activeSubloc; if (sub) musStart(sub); } else { musStop(); }
        musUpdateBadge();
    });

    $('#rpg-map-language').val(settings.language).on('change', function () {
        settings.language = $(this).val();
        saveSettings();
        // full re-skin without touching CSS/DOM structure
        mountSettings();
        $('#rpg-map-modal').remove();
        renderMapUI();
        renderMapTree();
        updateSoloBar();
        $('#rpg-map-info-content').html(`<div class="rpg-quest-empty">${t('info_select_room')}</div>`);
    });

    $('#rpg-map-base').val(settings.baseUrl).on('change', function () { settings.baseUrl = $(this).val(); saveSettings(); showRoute(); });
    $('#rpg-map-key').val(settings.apiKey).on('change', function () { settings.apiKey = $(this).val(); saveSettings(); showRoute(); });
    $('#rpg-map-model').val(settings.model).on('change', function () { settings.model = $(this).val(); saveSettings(); showRoute(); });
    $('#rpg-map-depth').val(settings.injectDepth).on('change', function () { settings.injectDepth = Math.max(0, parseInt($(this).val()) || 0); $(this).val(settings.injectDepth); saveSettings(); });
    // the map depth only means something in the chat: at the top of the prompt SillyTavern ignores it
    const depthLock = () => $('#rpg-map-depth').css('opacity', settings.inChat ? '' : '0.55').attr('title', settings.inChat ? '' : t('set_depth_off'));
    $('#rpg-map-inchat').prop('checked', !!settings.inChat).on('change', function () { settings.inChat = this.checked; saveSettings(); depthLock(); updateContextInjection(); });
    depthLock();
    $('#rpg-map-scene-sync').val(settings.sceneSync).on('change', function () {
        settings.sceneSync = String($(this).val() || 'ask');
        saveSettings();
        if (settings.sceneSync === 'off') hideSceneSync();
    });
    [['#rpg-map-gen-blocks', 'genBlocks', 8], ['#rpg-map-gen-locs', 'genLocs', 8], ['#rpg-map-gen-rooms', 'genRooms', 10]].forEach(([id, k, max]) => {
        $(id).val(settings[k]).on('change', function () {
            const v = parseInt($(this).val(), 10);
            settings[k] = Number.isFinite(v) ? Math.min(max, Math.max(1, v)) : 2;
            $(this).val(settings[k]);
            saveSettings();
        });
    });
    $('#rpg-map-event-chance').val(settings.eventChance).on('change', function () {
        let v = parseFloat($(this).val());
        if (isNaN(v)) v = 0.25;
        settings.eventChance = Math.min(1, Math.max(0, v));
        saveSettings();
    });

    /* exploring alone */
    const ex = settings.explore;
    const exShow = () => $('.rpg-ex-m2').toggle(ex.choicesFrom === 'model2');
    const exNum = (sel, key, lo, hi, d) => $(sel).val(ex[key]).on('change', function () {
        let v = parseInt(this.value, 10); if (!Number.isFinite(v)) v = d;
        ex[key] = Math.max(lo, Math.min(hi, v)); this.value = ex[key]; saveSettings(); updateContextInjection();
    });
    $('#rpg-ex-from').val(ex.choicesFrom).on('change', function () { ex.choicesFrom = this.value; saveSettings(); exShow(); updateContextInjection(); decorateAllChoices(); });
    exShow();
    exNum('#rpg-ex-depth', 'depth', 0, 50, 1);
    exNum('#rpg-ex-scan', 'scan', 1, 30, 6);
    exNum('#rpg-ex-count', 'count', 2, 6, 4);
    $('#rpg-ex-model').val(ex.model || '').on('change', function () { ex.model = this.value.trim(); saveSettings(); });
    $('#rpg-ex-prompt').val(ex.prompt || CHOICES_PROMPT_DEFAULT).on('change', function () { ex.prompt = this.value === CHOICES_PROMPT_DEFAULT ? '' : this.value; saveSettings(); });
    $('#rpg-ex-prompt-reset').on('click', () => { ex.prompt = ''; $('#rpg-ex-prompt').val(CHOICES_PROMPT_DEFAULT); saveSettings(); });
    // the field shows the style's text; left as one of the styles it stays empty (the style decides), edited it becomes your own
    $('#rpg-map-desc-prompt').val(settings.descPrompt || ROOM_DESC_STYLES[descStyleId()] || ROOM_DESC_PROMPT_DEFAULT).on('change', function () { const v = String(this.value || '').slice(0, 6000); settings.descPrompt = Object.values(ROOM_DESC_STYLES).some(x => x.trim() === v.trim()) ? '' : v; saveSettings(); renderMapTree(); });
    $('#rpg-map-desc-reset').on('click', () => { settings.descPrompt = ''; $('#rpg-map-desc-prompt').val(ROOM_DESC_STYLES[descStyleId()] || ROOM_DESC_PROMPT_DEFAULT); saveSettings(); renderMapTree(); });
    $('#rpg-map-dstyle-set').html(descStyleOptions(descStyleId())).on('change', function () { chooseDescStyle(this.value); });
    $('#rpg-map-autobuild').prop('checked', !!settings.autoBuild).on('change', function () { settings.autoBuild = this.checked; saveSettings(); });
    $('#rpg-ex-rule').val(ex.rule || EXPLORE_RULE_DEFAULT).on('change', function () { ex.rule = this.value === EXPLORE_RULE_DEFAULT ? '' : this.value; saveSettings(); updateContextInjection(); });
    $('#rpg-ex-rule-reset').on('click', () => { ex.rule = ''; $('#rpg-ex-rule').val(EXPLORE_RULE_DEFAULT); saveSettings(); updateContextInjection(); });
    $('.rpg-ex textarea, .rpg-ex input').on('keydown', e => e.stopPropagation());

    /* trials (1.12.0) */
    const trs = settings.trials;
    const trRefresh = () => { updateTrialInjection(); renderTrialCard(); renderMapTree(); renderTrialList(); };
    $('#rpg-tr-enabled').prop('checked', trs.enabled).on('change', function () { trs.enabled = this.checked; saveSettings(); trialHold(this.checked && !!activeTrial()); trRefresh(); });
    $('#rpg-tr-oncreate').prop('checked', trs.onCreate).on('change', function () { trs.onCreate = this.checked; saveSettings(); });
    $('#rpg-tr-scancard').prop('checked', trs.scanCard).on('change', function () { trs.scanCard = this.checked; saveSettings(); });
    $('#rpg-tr-scanlore').prop('checked', trs.scanLore).on('change', function () { trs.scanLore = this.checked; saveSettings(); });
    $('#rpg-tr-combat').prop('checked', trs.autoCombat).on('change', function () { trs.autoCombat = this.checked; saveSettings(); trialHold(!!activeTrial()); });
    const trNum = (sel, key, lo, hi, d) => $(sel).val(trs[key]).on('change', function () {
        let v = parseInt(this.value, 10); if (!Number.isFinite(v)) v = d;
        trs[key] = Math.max(lo, Math.min(hi, v)); this.value = trs[key]; saveSettings(); updateTrialInjection(); renderTrialCard();
    });
    trNum('#rpg-tr-depth', 'depth', 0, 50, 1);
    trNum('#rpg-tr-every', 'checkEvery', 1, 5, 1);
    trNum('#rpg-tr-long', 'longAfter', 2, 50, 8);
    trNum('#rpg-tr-steps', 'steps', 3, 6, 4);
    trNum('#rpg-tr-bosses', 'bosses', 1, 5, 4);
    trNum('#rpg-tr-max', 'maxPick', 1, 6, 2);
    $('#rpg-tr-model').val(trs.model || '').on('change', function () { trs.model = String(this.value || '').trim().slice(0, 200); saveSettings(); });
    $('#rpg-tr-pick').on('click', function () {
        if (!settings.enabled) { toastr.info(t('tr_need_on')); return; }
        if (!trs.enabled) { toastr.info(t('tr_need_trials')); return; }
        pickTrialRooms(false);
    });
    const TR_DEFAULTS = { buildPrompt: TRIAL_BUILD_DEFAULT, judgePrompt: TRIAL_JUDGE_DEFAULT, pickPrompt: TRIAL_PICK_DEFAULT, rule: TRIAL_RULE_DEFAULT };
    const TR_FIELDS = { buildPrompt: '#rpg-tr-p-build', judgePrompt: '#rpg-tr-p-judge', pickPrompt: '#rpg-tr-p-pick', rule: '#rpg-tr-p-rule' };
    Object.entries(TR_FIELDS).forEach(([key, sel]) => {
        $(sel).val(trs[key] || TR_DEFAULTS[key]).on('change', function () {
            const v = String(this.value || '').slice(0, 8000);
            trs[key] = v.trim() === TR_DEFAULTS[key].trim() ? '' : v;
            saveSettings(); updateTrialInjection();
        });
    });
    $('.rpg-tr-reset').on('click', function () {
        const key = this.dataset.for;
        if (!TR_FIELDS[key]) return;
        trs[key] = ''; $(TR_FIELDS[key]).val(TR_DEFAULTS[key]); saveSettings(); updateTrialInjection();
    });
    $('.rpg-tr textarea, .rpg-tr input').on('keydown', e => e.stopPropagation());
    renderTrialList();

    $('#rpg-map-scan-card').prop('checked', settings.scanCard).on('change', function () { settings.scanCard = this.checked; saveSettings(); });
    $('#rpg-map-scan-lore').prop('checked', settings.scanLore).on('change', function () { settings.scanLore = this.checked; saveSettings(); });

    // --- room image settings ---
    const img = settings.images;
    const hubNote = () => { const h = hubImg(); $('#rpg-img-hubnote').css('display', h ? 'block' : 'none').text(h ? t('img_from_hub', { model: h.model }) : ''); };
    hubNote();
    window.removeEventListener('rpg:hub-images', window.__rpgmHubNote || (() => { }));
    window.__rpgmHubNote = hubNote; window.addEventListener('rpg:hub-images', hubNote);
    $('#rpg-img-enabled').prop('checked', img.enabled).on('change', function () { img.enabled = this.checked; saveSettings(); });
    $('#rpg-img-mode').val(img.mode).on('change', function () { img.mode = $(this).val(); saveSettings(); });
    $('#rpg-img-url').val(img.apiUrl).on('change', function () { img.apiUrl = $(this).val(); saveSettings(); });
    $('#rpg-img-key').val(img.apiKey).on('change', function () { img.apiKey = $(this).val(); saveSettings(); });
    $('#rpg-img-model').val(img.model).on('change', function () { img.model = $(this).val(); saveSettings(); });
    const syncSizePreset = () => { const known = ['1024x576', '1280x720', '1700x900', '1920x1080']; $('#rpg-img-size-preset').val(known.includes(img.size) ? img.size : ''); };
    $('#rpg-img-size').val(img.size).on('change', function () { img.size = $(this).val(); saveSettings(); syncSizePreset(); });
    $('#rpg-img-size-preset').on('change', function () { const v = $(this).val(); if (v) { img.size = v; $('#rpg-img-size').val(v); saveSettings(); } });
    syncSizePreset();
    $('#rpg-img-style').val(img.style).on('change', function () { img.style = $(this).val(); saveSettings(); });
    bindStyleUI();
    $('#rpg-img-time').val(img.timeOfDay).on('change', function () { img.timeOfDay = $(this).val(); saveSettings(); });
    $('#rpg-img-weather').val(img.weather).on('change', function () { img.weather = $(this).val(); saveSettings(); });
    $('#rpg-img-frame').val(img.frame).on('change', function () { img.frame = $(this).val(); saveSettings(); });
    $('#rpg-img-template').val(img.template).on('change', function () { img.template = $(this).val(); saveSettings(); });
    // kept as '' while it is the default, so a better default in an update reaches everyone who never changed it
    $('#rpg-img-todprompt').val(img.todPrompt || TOD_PROMPT_DEFAULT).on('change', function () { const v = String($(this).val()); img.todPrompt = v.trim() === TOD_PROMPT_DEFAULT ? '' : v; saveSettings(); });
    $('#rpg-img-todreset').on('click', () => { img.todPrompt = ''; $('#rpg-img-todprompt').val(TOD_PROMPT_DEFAULT); saveSettings(); });
    const seaBox = () => $('#rpg-img-sea-box').toggle(seasonMode() !== 'off');
    $('#rpg-img-seasons').val(seasonMode()).on('change', function () { img.seasons = this.value; saveSettings(); seaBox(); if (mapState && mapState.activeSubloc) applyRoomBackground(mapState.activeSubloc); });
    $('#rpg-img-south').prop('checked', !!img.southern).on('change', function () { img.southern = this.checked; saveSettings(); if (mapState && mapState.activeSubloc) applyRoomBackground(mapState.activeSubloc); });
    $('#rpg-img-seaprompt').val(img.seasonPrompt || SEASON_PROMPT_DEFAULT).on('change', function () { const v = String($(this).val()); img.seasonPrompt = v.trim() === SEASON_PROMPT_DEFAULT ? '' : v; saveSettings(); });
    $('#rpg-img-seareset').on('click', () => { img.seasonPrompt = ''; $('#rpg-img-seaprompt').val(SEASON_PROMPT_DEFAULT); saveSettings(); });
    seaBox();
    $('#rpg-img-syncbg').prop('checked', img.syncBackground).on('change', function () {
        img.syncBackground = this.checked;
        saveSettings();
        if (this.checked) { if (mapState.activeSubloc) applyRoomBackground(mapState.activeSubloc); }
        else { clearOverlayBg(); }
    });
    const sc = sceneSettings();
    $('#rpg-scene-style').val(sc.style).on('change', function () {
        sc.style = ['fade', 'dark', 'drift'].includes(this.value) ? this.value : 'fade'; saveSettings();
        // the camera follows the choice at once on the room already shown
        $('#rpg-room-bg .rpg-bg-layer').removeClass('drift');
        if (sc.style === 'drift') $('#rpg-room-bg .rpg-bg-layer').eq(BG.front).addClass('drift');
    });
    const oh = ohSettings();
    const ohNum = (sel, key, lo, hi, d, after) => $(sel).val(oh[key]).on('change', function () {
        let v = parseInt(this.value, 10); if (!Number.isFinite(v)) v = d;
        oh[key] = Math.max(lo, Math.min(hi, v)); this.value = oh[key]; saveSettings(); if (after) after();
    });
    const ohInjShow = () => $('.rpg-oh-injrow').toggle(!!oh.inject);
    $('#rpg-oh-auto').prop('checked', !!oh.auto).on('change', function () { oh.auto = this.checked; whereSince = 0; saveSettings(); });
    ohNum('#rpg-oh-every', 'every', 2, 100, 10);
    ohNum('#rpg-oh-scan', 'scan', 4, 80, 30);
    ohNum('#rpg-oh-lines', 'lines', 2, 12, 6);
    ohNum('#rpg-oh-depth', 'depth', 0, 50, 4, updateOverheardInjection);
    ohNum('#rpg-oh-keep', 'keep', 1, 10, 3, updateOverheardInjection);
    $('#rpg-oh-model').val(oh.model || '').on('change', function () { oh.model = this.value.trim(); saveSettings(); });
    const ohCompShow = () => $('.rpg-oh-comprow').toggle(oh.compress !== false);
    const sceneCardHere = () => { try { return !!(window.RPG && window.RPG.scene && window.RPG.scene.available); } catch (e) { return false; } };
    $('#rpg-oh-scenecast').prop('checked', oh.sceneCast !== false).on('change', function () { oh.sceneCast = this.checked; saveSettings(); });
    $('#rpg-oh-onclock').prop('checked', oh.onClock !== false).on('change', function () { oh.onClock = this.checked; saveSettings(); });
    $('#rpg-oh-after').prop('checked', oh.aftermath !== false).on('change', function () { oh.aftermath = this.checked; saveSettings(); });
    $('#rpg-oh-chron').prop('checked', !!oh.chronicle).on('change', function () { oh.chronicle = this.checked; saveSettings(); });
    $('#rpg-oh-digest').prop('checked', oh.digest !== false).on('change', function () { oh.digest = this.checked; saveSettings(); if (!this.checked) hideDigest(); });
    $('#rpg-oh-bonds').prop('checked', oh.bonds !== false).on('change', function () { oh.bonds = this.checked; saveSettings(); });
    $('#rpg-oh-visits').prop('checked', !!oh.visits).on('change', function () { oh.visits = this.checked; saveSettings(); if (!this.checked) hideVisit(); });
    $('#rpg-oh-todiary').prop('checked', !!oh.toDiary).on('change', function () { oh.toDiary = this.checked; saveSettings(); });
    $('#rpg-oh-faces').prop('checked', oh.faces !== false).on('change', function () { oh.faces = this.checked; saveSettings(); refreshFaces(); });
    const ohWShow = () => $('.rpg-oh-wrow').toggle(!!oh.injectWhere);
    $('#rpg-oh-injwhere').prop('checked', !!oh.injectWhere).on('change', function () { oh.injectWhere = this.checked; saveSettings(); ohWShow(); updateWhereaboutsInjection(); });
    ohWShow();
    ohNum('#rpg-oh-wdepth', 'whereDepth', 0, 50, 6, updateWhereaboutsInjection);
    $('#rpg-oh-voices').prop('checked', oh.voices !== false).on('change', function () { oh.voices = this.checked; saveSettings(); if (!this.checked) hideVoices(); });
    $('#rpg-oh-announce').prop('checked', oh.announce !== false).on('change', function () { oh.announce = this.checked; saveSettings(); });
    $('#rpg-oh-scenetime').prop('checked', !!oh.sceneTime).on('change', function () { oh.sceneTime = this.checked; saveSettings(); });
    $('#rpg-oh-scenetime-note').text(sceneCardHere() ? '' : t('oh_scenetime_none'));
    $('#rpg-oh-compress').prop('checked', oh.compress !== false).on('change', function () { oh.compress = this.checked; saveSettings(); ohCompShow(); });
    ohCompShow();
    ohNum('#rpg-oh-over', 'compressOver', 100, 4000, 400);
    $('#rpg-oh-briefs-n').text(Object.keys(oh.briefs || {}).length);
    $('#rpg-oh-briefs-reset').on('click', () => { oh.briefs = {}; saveSettings(); $('#rpg-oh-briefs-n').text(0); });
    $('#rpg-oh-ap').val(oh.afterPrompt || AFTER_PROMPT_DEFAULT).on('change', function () { oh.afterPrompt = this.value === AFTER_PROMPT_DEFAULT ? '' : this.value; saveSettings(); })
        .on('keydown', e => e.stopPropagation());
    $('#rpg-oh-cp').val(oh.chroniclePrompt || CHRONICLE_PROMPT_DEFAULT).on('change', function () { oh.chroniclePrompt = this.value === CHRONICLE_PROMPT_DEFAULT ? '' : this.value; saveSettings(); })
        .on('keydown', e => e.stopPropagation());
    $('#rpg-oh-rp').val(oh.routinePrompt || ROUTINE_PROMPT_DEFAULT).on('change', function () { oh.routinePrompt = this.value === ROUTINE_PROMPT_DEFAULT ? '' : this.value; saveSettings(); })
        .on('keydown', e => e.stopPropagation());
    $('#rpg-oh-bp').val(oh.briefPrompt || BRIEF_PROMPT_DEFAULT).on('change', function () { oh.briefPrompt = this.value === BRIEF_PROMPT_DEFAULT ? '' : this.value; saveSettings(); })
        .on('keydown', e => e.stopPropagation());
    $('#rpg-oh-muffle').prop('checked', oh.muffle !== false).on('change', function () { oh.muffle = this.checked; saveSettings(); });
    $('#rpg-oh-inject').prop('checked', !!oh.inject).on('change', function () { oh.inject = this.checked; saveSettings(); ohInjShow(); updateOverheardInjection(); if ($('#rpg-where-view').length) renderWhereView(true); });
    ohInjShow();
    const ohLetShow = () => $('.rpg-oh-letrow').toggle(!!oh.injectLetters);
    $('#rpg-oh-inject-letters').prop('checked', !!oh.injectLetters).on('change', function () { oh.injectLetters = this.checked; saveSettings(); ohLetShow(); updateOverheardInjection(); if ($('#rpg-where-view').length) renderWhereView(true); });
    ohLetShow();
    ohNum('#rpg-oh-ldepth', 'letterDepth', 0, 50, 4, updateOverheardInjection);
    ohNum('#rpg-oh-lkeep', 'letterKeep', 1, 10, 2, updateOverheardInjection);
    // "Who is where" has one prompt; the door and the letter follow the chosen template,
    // and editing either field makes it your own ("custom")
    $('#rpg-oh-wp').val(oh.wherePrompt || WHERE_PROMPT_DEFAULT).on('change', function () { oh.wherePrompt = this.value === WHERE_PROMPT_DEFAULT ? '' : this.value; saveSettings(); })
        .on('keydown', e => e.stopPropagation());
    const ohShowPrompts = () => { $('#rpg-oh-dp').val(ohPrompt('door')); $('#rpg-oh-lp').val(ohPrompt('letter')); $('#rpg-oh-preset').val(oh.preset); };
    ohShowPrompts();
    $('#rpg-oh-preset').on('change', function () {
        oh.preset = ['main', 'own', 'custom'].includes(this.value) ? this.value : 'own';
        oh.presetChosen = true;
        // switching to "custom" starts from what was on screen, so nothing is lost
        if (oh.preset === 'custom') {
            if (!String(oh.doorPrompt || '').trim()) oh.doorPrompt = $('#rpg-oh-dp').val();
            if (!String(oh.letterPrompt || '').trim()) oh.letterPrompt = $('#rpg-oh-lp').val();
        }
        saveSettings(); ohShowPrompts();
    });
    for (const [sel, key, kind] of [['#rpg-oh-dp', 'doorPrompt', 'door'], ['#rpg-oh-lp', 'letterPrompt', 'letter']]) {
        $(sel).on('change', function () {
            if (this.value === (OH_PRESETS[oh.preset] || {})[kind]) return;         // nothing changed
            if (oh.preset !== 'custom') {
                // the other field keeps the template it showed
                oh.doorPrompt = $('#rpg-oh-dp').val(); oh.letterPrompt = $('#rpg-oh-lp').val();
                oh.preset = 'custom';
            }
            oh.presetChosen = true;
            oh[key] = this.value; saveSettings(); $('#rpg-oh-preset').val('custom');
        }).on('keydown', e => e.stopPropagation());
    }
    $('.rpg-oh-reset').on('click', function () {
        const key = $(this).data('for');
        if (key === 'wherePrompt') { oh.wherePrompt = ''; $('#rpg-oh-wp').val(WHERE_PROMPT_DEFAULT); }
        else if (key === 'briefPrompt') { oh.briefPrompt = ''; $('#rpg-oh-bp').val(BRIEF_PROMPT_DEFAULT); }
        else if (key === 'routinePrompt') { oh.routinePrompt = ''; $('#rpg-oh-rp').val(ROUTINE_PROMPT_DEFAULT); }
        else if (key === 'afterPrompt') { oh.afterPrompt = ''; $('#rpg-oh-ap').val(AFTER_PROMPT_DEFAULT); }
        else if (key === 'chroniclePrompt') { oh.chroniclePrompt = ''; $('#rpg-oh-cp').val(CHRONICLE_PROMPT_DEFAULT); }
        else {
            const kind = key === 'doorPrompt' ? 'door' : 'letter';
            if (oh.preset === 'custom') oh[key] = (OH_PRESETS.main)[kind];
            $(key === 'doorPrompt' ? '#rpg-oh-dp' : '#rpg-oh-lp').val(ohPrompt(kind));
        }
        saveSettings();
    });
    $('#rpg-scene-title').prop('checked', sc.title === true).on('change', function () { sc.title = this.checked; saveSettings(); });
    $('#rpg-scene-life').prop('checked', sc.life !== false).on('change', function () {
        sc.life = this.checked; saveSettings();
        const root = document.getElementById('rpg-room-bg');
        if (root) { syncBgLife(root); root.querySelectorAll('.rpg-bg-layer').forEach((l, i) => { l.classList.toggle('alive', sc.life && i === BG.front && sc.style !== 'drift'); }); }
    });
    $('#rpg-img-savebg').prop('checked', img.saveToBgFolder).on('change', function () { img.saveToBgFolder = this.checked; saveSettings(); });

    $('#rpg-map-force-regen-btn').on('click', () => {
        if (confirm(t('confirm_force_regen'))) generateMapFromLore();
    });

    $('#rpg-map-export-btn').on('click', exportMap);
    $('#rpg-map-export-full-btn').on('click', exportMapFull);
    $('#rpg-map-import-btn').on('click', importMap);
}

// === DRAG & DROP REORDER (edit mode only, same level + same parent) ===
function arrayMove(arr, from, to) {
    if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return;
    const item = arr.splice(from, 1)[0];
    arr.splice(to, 0, item);
}
// A row may be dropped on its own kind (to reorder) or on the row one level up
// (to move into it). Dropping onto a parent is what makes an empty region or an
// empty locality reachable at all — with same-level drops only there would be
// nothing there to aim at.
function moveTreeItem(src, dst) {
    if (!src || !dst) return;
    const blocks = getActiveBlocks();
    if (!blocks) return;

    if (src.type === 'block') {
        if (dst.type !== 'block') return;
        arrayMove(blocks, src.bidx, dst.bidx);
    }
    else if (src.type === 'loc') {
        const from = blocks[src.bidx] && blocks[src.bidx].locations;
        if (!from) return;
        if (dst.type === 'loc' && src.bidx === dst.bidx) {
            arrayMove(from, src.lidx, dst.lidx);                 // reorder inside the region
        } else {
            // into another region: onto one of its localities, or onto the region itself
            const tb = (dst.type === 'loc' || dst.type === 'sub') ? dst.bidx : (dst.type === 'block' ? dst.bidx : undefined);
            if (tb === undefined || !blocks[tb]) return;
            if (!Array.isArray(blocks[tb].locations)) blocks[tb].locations = [];
            const [item] = from.splice(src.lidx, 1);
            if (!item) return;
            const at = (dst.type === 'loc' && typeof dst.lidx === 'number') ? dst.lidx : blocks[tb].locations.length;
            blocks[tb].locations.splice(Math.max(0, Math.min(at, blocks[tb].locations.length)), 0, item);
        }
    }
    else if (src.type === 'sub') {
        const fromLoc = blocks[src.bidx] && blocks[src.bidx].locations && blocks[src.bidx].locations[src.lidx];
        if (!fromLoc || !Array.isArray(fromLoc.sublocs)) return;
        if (dst.type === 'sub' && src.bidx === dst.bidx && src.lidx === dst.lidx) {
            arrayMove(fromLoc.sublocs, src.sidx, dst.sidx);      // reorder inside the locality
        } else {
            // into another locality: onto one of its sublocations, or onto the locality itself
            const tb = dst.bidx, tl = dst.lidx;
            if (tb === undefined || tl === undefined) return;
            const toLoc = blocks[tb] && blocks[tb].locations && blocks[tb].locations[tl];
            if (!toLoc) return;
            if (!Array.isArray(toLoc.sublocs)) toLoc.sublocs = [];
            const [item] = fromLoc.sublocs.splice(src.sidx, 1);
            if (!item) return;
            const at = (dst.type === 'sub' && typeof dst.sidx === 'number') ? dst.sidx : toLoc.sublocs.length;
            toLoc.sublocs.splice(Math.max(0, Math.min(at, toLoc.sublocs.length)), 0, item);
        }
    }
    saveMapState();
    renderMapTree();
    updateContextInjection();
}

// Which rows a dragged row is allowed to land on.
function dndAccepts(srcType, dstType) {
    if (srcType === 'block') return dstType === 'block';
    if (srcType === 'loc') return dstType === 'loc' || dstType === 'block';
    if (srcType === 'sub') return dstType === 'sub' || dstType === 'loc';
    return false;
}
function metaFromEl(el) {
    const num = (v) => (v === undefined || v === '') ? undefined : parseInt(v);
    return { type: el.dataset.dtype, bidx: num(el.dataset.bidx), lidx: num(el.dataset.lidx), sidx: num(el.dataset.sidx) };
}

const MAP_BUILD = 'map-1.1.0-nodnd-highlight';
console.log('[RPG Map] build:', MAP_BUILD, '— drag highlight removed');
setTimeout(() => { try { showRoute(); } catch (e) { } }, 1200);
let dragSrc = null;
/* SillyTavern lights up the whole page while something is dragged over it (it waits for a file:
   body.dragover — brighter, pulsing, a dashed frame) and turns it off on its own drop. A room
   dropped in the map was taken by the map (stopPropagation), so SillyTavern never saw the drop
   and the page stayed lit until a reload. That was the "glare". The map's own drags now never
   reach that handler, and when one ends, the light is put out. */
const ST_DROP_GLOW = 'body, #form_sheld, #select_chat_popup, .popup';
function clearStDragGlow() {
    try { document.querySelectorAll(ST_DROP_GLOW).forEach(el => el.classList.remove('dragover')); } catch (e) { /* nothing lit */ }
}
let mapDragWas = false;          // a drag that began in the map tree, until it is over
// Strip every drag style from every row — idempotent, safe to call anytime.
function clearAllDnD() {
    // Classes, not inline styles, and queried across the whole document. The old
    // version wrote style.outline on rows inside one container: if the tree was
    // re-rendered mid-drag, or the drag ended over something else, the element
    // carrying the outline was no longer the element being cleaned, and the dashed
    // frame stayed on screen until a reload.
    document.querySelectorAll('.rpg-dnd-over, .rpg-dnd-src').forEach(el => {
        el.classList.remove('rpg-dnd-over', 'rpg-dnd-src');
        el.style.outline = '';          // wipe anything an older build left behind
        el.style.outlineOffset = '';
        el.style.opacity = '';
    });
}
function onRowDragStart(e) {
    clearAllDnD();                 // clear any leftovers from a previous stuck drag
    dragSrc = metaFromEl(this);
    mapDragWas = true;
    // No visual marking at all. Whatever the outline was doing to the panel's
    // compositing, it left the whole interface brighter and it stayed that way.
    // The browser's own drag image and cursor are cue enough.
    try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', dragSrc.type || 'row');
    } catch (_) {}
}
function onRowDragOver(e) {
    if (!dragSrc || !dndAccepts(dragSrc.type, this.dataset.dtype)) return;
    // preventDefault is what makes this row a legal drop target — without it the
    // drop event never fires. It stays; only the highlighting is gone.
    e.preventDefault();
    try { e.dataTransfer.dropEffect = 'move'; } catch (_) {}
}
function onRowDragLeave() { }
function onRowDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    clearAllDnD();                 // fires reliably on a valid drop, even when no re-render follows
    clearStDragGlow();
    moveTreeItem(dragSrc, metaFromEl(this));
    dragSrc = null;
}
function onRowDragEnd() {
    dragSrc = null;
    clearAllDnD();                 // covers cancelled drags (no drop)
    clearStDragGlow(); mapDragWas = false;
}
// Bind native DnD directly to freshly-rendered rows (called at end of renderMapTree).
/* Five listeners per row meant six hundred of them on a large map, rebuilt from
   scratch after every redraw. Drag events bubble, so five on the container do the
   same job: the row is found from the event instead of being remembered.
   The handlers are unchanged — they are simply called with the row as `this`. */
let dndBound = false;
function attachTreeDnD() {
    clearAllDnD();                 // new rows start clean
    if (dndBound) return;          // the container survives redraws; the rows do not
    const box = document.getElementById('rpg-map-tree-container');
    if (!box) return;
    dndBound = true;

    const rowOf = (e) => {
        const el = e.target && e.target.closest ? e.target.closest('[draggable="true"]') : null;
        return (el && box.contains(el)) ? el : null;
    };
    const relay = (fn) => (e) => {
        const row = rowOf(e);
        if (!row) return;
        fn.call(row, e);           // `this` is the row, exactly as before
    };

    box.addEventListener('dragstart', relay(onRowDragStart));
    // the map's own drag is not a file for SillyTavern: it does not light the page up
    box.addEventListener('dragover', e => { if (dragSrc) e.stopPropagation(); }, false);
    box.addEventListener('dragleave', e => { if (dragSrc) e.stopPropagation(); }, false);
    box.addEventListener('dragover', relay(onRowDragOver));
    box.addEventListener('dragleave', relay(onRowDragLeave));
    box.addEventListener('drop', relay(onRowDrop));
    box.addEventListener('dragend', relay(onRowDragEnd));
}
// Global safety net: if the browser drops/ends a drag anywhere, wipe stray styles.
document.addEventListener('drop', () => { const ours = mapDragWas; dragSrc = null; clearAllDnD(); if (ours) { clearStDragGlow(); mapDragWas = false; } });
document.addEventListener('dragend', () => { const ours = mapDragWas; dragSrc = null; clearAllDnD(); if (ours) { clearStDragGlow(); mapDragWas = false; } });
// Some browsers never fire dragend when the source node is replaced by a re-render.
// A pointer coming back down with nothing being dragged means the drag is long over.
// (no file can be in the air while a button goes down: a glow left on the page is stale)
document.addEventListener('mousedown', () => { if (!dragSrc) { clearAllDnD(); clearStDragGlow(); } });
// Two more nets. A drag that ends over another window never fires dragend in some
// browsers, and a tree redrawn mid-drag leaves the marks on nodes that no longer
// exist — but the CSS classes are all we look for, wherever they ended up.
document.addEventListener('dragover', (e) => { if (!dragSrc) clearAllDnD(); }, true);
window.addEventListener('blur', () => { const ours = mapDragWas; dragSrc = null; clearAllDnD(); if (ours) { clearStDragGlow(); mapDragWas = false; } });

// === ROBUST DELEGATED EVENTS ===
$(document).off('click', '#rpg-map-edit-toggle').on('click', '#rpg-map-edit-toggle', function () {
    mapState.isEditMode = !mapState.isEditMode;
    $(this).toggleClass('active');
    saveMapState();
    renderMapTree();
});

$(document).off('click', '#rpg-map-add-block-btn').on('click', '#rpg-map-add-block-btn', addBlockManual);

$(document).off('click.rpgMs').on('click.rpgMs', '#rpg-ms-create', () => { const d = String($('#rpg-ms-dir').val() || '').trim().slice(0, 200); generateMapFromLore(d); })
    .on('click.rpgMs', '#rpg-ms-import', () => importMap());
$(document).off('change.rpgMs').on('change.rpgMs', '#rpg-ms-style', function () { chooseDescStyle(this.value); });
$(document).off('click', '#rpg-map-regen-btn').on('click', '#rpg-map-regen-btn', () => {
    if (confirm(t('confirm_regen'))) generateMapFromLore();
});

// quick door status toggle (lock icon in editor)
$(document).off('click', '.rpg-tree-lock-toggle-btn').on('click', '.rpg-tree-lock-toggle-btn', function (e) {
    e.stopPropagation();
    const bidx = $(this).data('bidx');
    const lidx = $(this).data('lidx');
    const sidx = $(this).data('sidx');

    const sub = getActiveBlocks()[bidx].locations[lidx].sublocs[sidx];
    sub.locked = !sub.locked;
    if (!sub.locked) sub.lockAttempts = 0;

    saveMapState();
    renderMapTree();
    if (mapState.activeSubloc && mapState.activeSubloc.name === sub.name) {
        selectSublocation(sub, bidx, getActiveBlocks()[bidx].locations[lidx].name, getActiveBlocks()[bidx].name);
    }
});

// rename (regions / locations / rooms)
$(document).off('click', '.rpg-tree-rename-btn').on('click', '.rpg-tree-rename-btn', function (e) {
    e.stopPropagation();
    const row = this.closest('.rpg-map-block, .rpg-map-loc, .rpg-map-subloc');
    const span = row ? row.querySelector(':scope > span:not(.rpg-tree-edit-actions)') : null;
    renameElementManual($(this).data('type'), $(this).data('bidx'), $(this).data('lidx'), $(this).data('sidx'), span);
});
// a double click on a region's or a place's name renames it in place, in or out of edit mode
$(document).off('dblclick', '.rpg-map-block > span, .rpg-map-loc > span').on('dblclick', '.rpg-map-block > span, .rpg-map-loc > span', function (e) {
    if ($(this).hasClass('rpg-tree-edit-actions') || e.target.closest('.rpg-tree-edit-actions, .rpg-inline-rename')) return;
    e.stopPropagation(); e.preventDefault();
    const row = this.parentElement;
    const bIdx = parseInt(row.dataset.rowb, 10), lIdx = parseInt(row.dataset.rowl, 10);
    if (!Number.isFinite(bIdx)) return;
    if (row.classList.contains('rpg-map-block')) renameElementManual('block', bIdx, null, null, this);
    else if (Number.isFinite(lIdx)) renameElementManual('loc', bIdx, lIdx, null, this);
});

$(document).off('click', '.rpg-tree-add-btn').on('click', '.rpg-tree-add-btn', function (e) {
    e.stopPropagation();
    const type = $(this).data('type');
    const bidx = $(this).data('bidx');
    const lidx = $(this).data('lidx');
    if (type === 'loc') addLocationManual(bidx);
    if (type === 'sub') addSublocationManual(bidx, lidx);
});

$(document).off('click', '.rpg-tree-del-btn').on('click', '.rpg-tree-del-btn', function (e) {
    e.stopPropagation();
    deleteElementManual($(this).data('type'), $(this).data('bidx'), $(this).data('lidx'), $(this).data('sidx'));
});

// === MAP TAB EVENTS ===
$(document).off('click', '.rpg-map-tab').on('click', '.rpg-map-tab', function (e) {
    if (e.target.closest('.rpg-map-tab-del, .rpg-inline-rename')) return;
    // the tab already open: nothing to switch — redrawing it here also ate the double click that renames it
    if (parseInt($(this).data('midx')) === mapState.activeMapIndex) return;
    mapState.activeMapIndex = parseInt($(this).data('midx'));
    mapState.activeBlockIndex = 0;
    saveMapState();
    renderMapTree();
    $('#rpg-map-info-content').html(`<div class="rpg-quest-empty">${t('info_switched', { name: escapeHtml(mapState.maps[mapState.activeMapIndex].name) })}</div>`);
    mapPane('tree');
});

$(document).off('click', '#rpg-map-add-tab-btn').on('click', '#rpg-map-add-tab-btn', function () {
    const name = prompt(t('prompt_tab_name'));
    if (!name) return;
    const useAi = confirm(t('confirm_ai_tab'));

    mapState.maps.push({ name: name, blocks: [] });
    mapState.activeMapIndex = mapState.maps.length - 1;
    mapState.activeBlockIndex = 0;
    saveMapState();

    if (useAi) {
        const directions = prompt(t('prompt_tab_directions'), name);
        generateMapFromLore(directions || name);
    } else {
        renderMapTree();
    }
});

$(document).off('click', '.rpg-map-tab-del').on('click', '.rpg-map-tab-del', function (e) {
    e.stopPropagation();
    const mIdx = parseInt($(this).data('midx'));
    if (!confirm(t('confirm_tab_delete', { name: mapState.maps[mIdx].name }))) return;

    mapState.maps.splice(mIdx, 1);
    // Only shift the active index when the deleted tab was at or before it —
    // deleting a tab AFTER the active one used to needlessly switch maps.
    if (mapState.activeMapIndex >= mIdx) mapState.activeMapIndex = Math.max(0, mapState.activeMapIndex - 1);
    if (mapState.activeMapIndex >= mapState.maps.length) mapState.activeMapIndex = Math.max(0, mapState.maps.length - 1);
    mapState.activeBlockIndex = 0;
    saveMapState();
    renderMapTree();
});

$(document).off('dblclick', '.rpg-map-tab').on('dblclick', '.rpg-map-tab', function (e) {
    if (e.target.closest('.rpg-map-tab-del, .rpg-inline-rename')) return;
    const mIdx = parseInt($(this).data('midx'));
    const map = mapState.maps[mIdx]; if (!map) return;
    inlineRename(this.querySelector('span'), map.name, v => { map.name = v; saveMapState(); renderMapTree(); });
});


/* ============================================================
   DROPDOWNS IN THE MAP WINDOW
   The browser draws a <select>'s list itself, in the system's grey, and nothing in CSS reaches it.
   Inside the map window a click with a mouse opens a list drawn here instead, in the map's paper and
   ink. The <select> stays what it is and stays the source of truth: the choice is written into it and
   its own "change" fires, so every handler works as before. The keyboard keeps the select's own
   behaviour; a finger on a phone keeps the phone's own picker, which is the better one there.
   ============================================================ */
let pickOpen = null;      // { sel, pop, onDoc, onKey, onScroll }
function pickClose(focusBack = true) {
    const o = pickOpen; if (!o) return;
    pickOpen = null;
    document.removeEventListener('pointerdown', o.onDoc, true);
    document.removeEventListener('keydown', o.onKey, true);
    window.removeEventListener('resize', o.onScroll, true);
    document.removeEventListener('scroll', o.onScroll, true);
    o.pop.classList.add('closing');
    setTimeout(() => o.pop.remove(), 140);
    if (focusBack && o.sel.isConnected) { try { o.sel.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
}
function pickOpenFor(sel) {
    pickClose(false);
    if (!sel || sel.disabled || !sel.isConnected) return;
    const pop = document.createElement('div');
    pop.className = 'rpg-pick';
    pop.setAttribute('role', 'listbox');
    if (sel.getAttribute('aria-label')) pop.setAttribute('aria-label', sel.getAttribute('aria-label'));
    const items = [];
    const addOpt = (opt, inGroup) => {
        const b = document.createElement('div');
        b.className = 'rpg-pick-opt' + (inGroup ? ' in' : '') + (opt.selected ? ' sel' : '') + (opt.disabled ? ' off' : '');
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', opt.selected ? 'true' : 'false');
        b.textContent = opt.textContent;                       // text only: names come from the story
        b.dataset.i = String(opt.index);
        pop.appendChild(b);
        if (!opt.disabled) items.push(b);
    };
    [...sel.children].forEach(ch => {
        if (ch.tagName === 'OPTGROUP') {
            const h = document.createElement('div');
            h.className = 'rpg-pick-group';
            h.textContent = ch.label || '';
            pop.appendChild(h);
            [...ch.children].forEach(o => addOpt(o, true));
        } else if (ch.tagName === 'OPTION') addOpt(ch, false);
    });
    if (!items.length) return;
    document.body.appendChild(pop);
    const place = () => {
        const r = sel.getBoundingClientRect();
        const vh = window.innerHeight, vw = window.innerWidth;
        const w = Math.min(Math.max(r.width, 220), 360, vw - 16);
        pop.style.width = w + 'px';
        pop.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
        const below = vh - r.bottom - 8, above = r.top - 8;
        const up = below < 220 && above > below;
        const room = Math.max(120, Math.min(340, up ? above : below));
        pop.style.maxHeight = room + 'px';
        pop.classList.toggle('up', up);
        pop.style.top = up ? '' : (r.bottom + 4) + 'px';
        pop.style.bottom = up ? (vh - r.top + 4) + 'px' : '';
    };
    place();
    let cur = Math.max(0, items.findIndex(b => b.classList.contains('sel')));
    const mark = i => { items.forEach(b => b.classList.remove('hot')); cur = Math.max(0, Math.min(items.length - 1, i)); items[cur].classList.add('hot'); items[cur].scrollIntoView({ block: 'nearest' }); };
    mark(cur);
    const choose = b => {
        const i = Number(b.dataset.i);
        pickClose();
        if (!Number.isFinite(i) || !sel.isConnected) return;
        if (sel.selectedIndex !== i) { sel.selectedIndex = i; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    };
    pop.addEventListener('pointerdown', e => e.preventDefault());   // the select keeps the focus
    pop.addEventListener('click', e => { const b = e.target.closest('.rpg-pick-opt'); if (b && !b.classList.contains('off')) choose(b); });
    pop.addEventListener('pointermove', e => { const b = e.target.closest('.rpg-pick-opt'); const i = items.indexOf(b); if (i >= 0 && i !== cur) mark(i); });
    const onDoc = e => { if (!pop.contains(e.target) && e.target !== sel) pickClose(false); };
    const onKey = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pickClose(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); mark(cur + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); mark(cur - 1); }
        else if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); mark(0); }
        else if (e.key === 'End') { e.preventDefault(); e.stopPropagation(); mark(items.length - 1); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); choose(items[cur]); }
        else if (e.key === 'Tab') pickClose(false);
    };
    const onScroll = e => { if (e && e.target && pop.contains(e.target)) return; pickClose(false); };
    document.addEventListener('pointerdown', onDoc, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onScroll, true);
    document.addEventListener('scroll', onScroll, true);
    pickOpen = { sel, pop, onDoc, onKey, onScroll };
}
function installMapPicks() {
    if (installMapPicks.done) return;
    installMapPicks.done = true;
    document.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch' || e.button !== 0) return;
        const sel = e.target && e.target.closest ? e.target.closest('#rpg-map-modal select:not([multiple]):not([size])') : null;
        if (!sel || sel.disabled) return;
        e.preventDefault();                                     // no system list
        if (pickOpen && pickOpen.sel === sel) { pickClose(); return; }
        try { sel.focus({ preventScroll: true }); } catch (err) { /* fine */ }
        pickOpenFor(sel);
    }, true);
    // a mouse click on the select itself must not open the system list after our own
    document.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        const sel = e.target && e.target.closest ? e.target.closest('#rpg-map-modal select:not([multiple]):not([size])') : null;
        if (sel && !(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) e.preventDefault();
    }, true);
}

jQuery(() => {
    loadSettings();
    installMapPicks();
    pruneOldStates();
    mountSettings();
    renderMapUI();

    eventSource.on(event_types.CHAT_CHANGED, () => {
        try { setExtensionPrompt(VISIT_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); hideVisit(); } catch (e) { /* not yet */ }
        // Release the old chat at once: in-flight AI calls must not save into
        // the new chat (loadMapState will claim it again after the switch).
        mapChatId = null;
        $('#rpg-map-modal').removeClass('visible');
        mapPane('tree');                              // a phone opens the next chat on its list of places
        clearEncounterTimers();
        holdSendForEncounter(false);
        hideSceneSync();
        $('#rpg-encounter-modal').fadeOut();
        $('#rpg-unlock-modal').fadeOut();
        SCENE.token++;                                  // a half-finished scene change belongs to the old chat
        closeOverheard(); whereSince = 0; hideVoices(); hideDigest();
        $('#rpg-room-veil').removeClass('on');
        $('#rpg-scene-card').removeClass('show');
        try { trialHold(false); closeTrialEnd(); $('#rpg-trial').remove(); } catch (e) { }
        clearOverlayBg();
        // Sound belongs to the room, and the room belongs to the chat. Nothing stopped
        // it here, so the previous chat's piece kept playing into the new one and no
        // new one was ever started — the engine still believed it was in that room.
        musStop(true);
        ambStop();
        AMB.current = '';
        MUS.mood = null;
        setTimeout(() => {
            loadMapState();
            renderMapUI();
            refreshStyleUI();
            try { resumeTrialForChat(); setTimeout(decorateTrialNotes, 300); } catch (e) { console.warn('[RPG Map] trial resume', e); }
            setTimeout(decorateAllChoices, 50);
            try {
                const sub = mapState.activeSubloc;
                if (sub && settings.ambience && settings.ambience.enabled) {
                    ambPlayFor(sub);
                    musStart(sub);
                }
                ambUpdateBadge(AMB_PROFILES.find(p => p.id === AMB.current));
                musUpdateBadge();
                ambRefreshPicker();
                musRefreshControls();
            } catch (e) { console.error('[RPG Map] audio handover failed:', e); }
        }, 100);
    });

    eventSource.on(event_types.MESSAGE_RECEIVED, async (id) => {
        updateContextInjection();
        if (mapState && mapState.visitPending) { mapState.visitPending = false; setExtensionPrompt(VISIT_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); saveMapState(); }
        try { whereTick(Number(id)); } catch (e) { }
        try { trialTick(Number(id)); } catch (e) { console.warn('[RPG Map] trial tick', e); }
        // a reply written during a trial gets choices too (from the second model), unless they are off
        if (!mapState.isSolo && trialChoicesNow() && Number.isFinite(Number(id))) {
            const tids = trialMsgSet();
            if (!tids.includes(Number(id))) { tids.push(Number(id)); if (tids.length > 300) tids.splice(0, tids.length - 300); saveMapState(); }
            const m = getContext().chat?.[Number(id)];
            if (m && !m.is_user && !parseChoices(m.mes)) {
                const st = m.extra && m.extra.rpg_map_choices;
                if (!st || st.h !== mesHash(m.mes)) setTimeout(() => suggestChoicesAuto(Number(id)), 50);
                else decorateChoices(Number(id));
            }
        }
        // a reply written while exploring alone may carry choices
        if (mapState.isSolo && Number.isFinite(Number(id))) {
            const ids = soloMsgSet();
            if (!ids.includes(Number(id))) { ids.push(Number(id)); if (ids.length > 300) ids.splice(0, ids.length - 300); saveMapState(); }
            const ex = settings.explore || defaultSettings.explore;
            const m = getContext().chat?.[Number(id)];
            if (ex.choicesFrom === 'model2' && m && !m.is_user && !parseChoices(m.mes)) {
                const st = m.extra && m.extra.rpg_map_choices;
                if (!st || st.h !== mesHash(m.mes)) setTimeout(() => suggestChoicesAuto(Number(id)), 50);
            }
        }
    });
    const redrawSoon = () => setTimeout(() => { decorateAllChoices(); try { decorateTrialNotes(); } catch (e) { } }, 0);
    for (const ev of ['CHARACTER_MESSAGE_RENDERED', 'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED', 'USER_MESSAGE_RENDERED']) {
        if (event_types[ev]) eventSource.on(event_types[ev], redrawSoon);
    }
});

// ============================================================
// FOLLOW THE SCENE CARD
// RPG Scene Card reads where the story actually is; the map knows where the
// player's marker stands. They used to disagree silently. Now, when the card names
// a room that exists on the map, the map offers to move there (or moves itself,
// if set to). It moves the way "I'm already here" does: no message, no journey,
// because the story is already there. Exploring alone is left alone — that gap is
// on purpose.
// ============================================================
const SYNC_STOP = new Set(['the', 'of', 'and', 'in', 'at', 'on', 'room', 'в', 'на', 'и', 'у', 'по', 'из', 'к']);
function syncStems(text) {
    return String(text || '').toLowerCase().replace(/ё/g, 'е')
        .split(/[^\p{L}\p{N}]+/u)
        .filter(w => w.length >= 3 && !SYNC_STOP.has(w));
}
// Two words are the same word when they share a long enough beginning. Russian
// endings make "коридор / коридоре / коридором" or "кухня / кухне" differ only at
// the tail, and a fixed-length cut cannot line all of them up; a shared prefix can.
function syncSameWord(a, b) {
    const shorter = Math.min(a.length, b.length);
    const need = Math.max(3, Math.min(5, shorter - 1));
    let i = 0;
    while (i < shorter && a[i] === b[i]) i++;
    return i >= need;
}
function syncOverlap(roomWords, sceneWords) {
    if (!roomWords.length) return 0;
    let hit = 0;
    for (const w of roomWords) if (sceneWords.some(sw => syncSameWord(w, sw))) hit++;
    return hit / roomWords.length;
}

// Best room on the active map for a location line, or null when nothing is a
// convincing match — a wrong jump that swaps the background is worse than none.
function matchSceneLocation(locationText) {
    const loc = String(locationText || '').trim();
    if (!loc) return null;
    const sceneSet = syncStems(loc);
    if (!sceneSet.length) return null;
    const flat = loc.toLowerCase().replace(/ё/g, 'е');
    let best = null, second = 0;
    getActiveBlocks().forEach((b, bi) => (b.locations || []).forEach(l => (l.sublocs || []).forEach(sub => {
        if (!sub || !sub.name) return;
        const name = sub.name.toLowerCase().replace(/ё/g, 'е');
        const words = syncStems(sub.name);
        let score = flat.includes(name) ? 1 : syncOverlap(words, sceneSet);
        if (score < 0.6) return;
        // the more specific name wins: "Service corridor" over a plain "Corridor"
        score += 0.1 * words.filter(w => sceneSet.some(sw => syncSameWord(w, sw))).length;
        // the wider place breaks ties: two "Corridor"s in two different houses
        score += 0.25 * Math.max(syncOverlap(syncStems(l.name), sceneSet), syncOverlap(syncStems(b.name), sceneSet));
        if (!best || score > best.score) { second = best ? best.score : second; best = { sub, blockIndex: bi, score }; }
        else if (score > second) second = score;
    })));
    if (!best || best.score - second < 0.05) return null;   // a tie is a guess
    return best;
}

// Does any room on the active map come close to this location line? matchSceneLocation
// returns null on a tie too — a tie means the place IS on the map, just ambiguous, and
// must never be offered as a new room.
function sceneLocationNearAny(locationText) {
    const sceneSet = syncStems(locationText);
    if (!sceneSet.length) return true;                  // nothing to read: do not offer anything
    const flat = String(locationText).toLowerCase().replace(/ё/g, 'е');
    return getActiveBlocks().some(b => (b.locations || []).some(l => (l.sublocs || []).some(sub => {
        if (!sub || !sub.name) return false;
        const name = sub.name.toLowerCase().replace(/ё/g, 'е');
        return flat.includes(name) || syncOverlap(syncStems(sub.name), sceneSet) >= 0.6;
    })));
}

function hideSceneSync() { $('#rpg-scene-sync').remove(); }

// where the Scene Card says the story is, when that is not the map's current room
function sceneAway() {
    try {
        if (!settings.enabled || settings.sceneSync === 'off' || mapState.isSolo) return null;
        const sc = window.RPG && window.RPG.scene;
        const d = sc && sc.available && typeof sc.get === 'function' ? sc.get() : null;
        const loc = d && String(d.location || '').trim();
        if (!loc) return null;
        const m = matchSceneLocation(loc);
        if (m) return m.sub === mapState.activeSubloc ? null : { kind: 'room', name: m.sub.name };
        if (sceneLocationNearAny(loc)) return null;      // on the map, only ambiguous: the map's own room stands
        return { kind: 'off', loc: loc.slice(0, 120) };
    } catch (e) { return null; }
}

/* The Scene Card names a place the map does not have ("Inside a carriage on the road to
   Yorkshire"). The same note offers to add it as a room: the name is the card's line (edit
   it shorter), "Where" lists the buildings of this map — the one you stand in first — or a
   new building in any region. Adding moves the map there the way "Go there" does: no journey,
   the story is already there. Code only, no model call. */
function showSceneAdd(locationText) {
    hideSceneSync();
    const blocks = getActiveBlocks();
    if (!blocks.length) return;                         // no map built yet: nothing to add into
    // the building you stand in now
    let curB = -1, curL = -1;
    const cur = mapState.activeSubloc;
    if (cur) blocks.forEach((b, bi) => (b.locations || []).forEach((l, li) => {
        if (curB < 0 && (l.sublocs || []).some(sb => sb === cur || (sb && sb.name === cur.name && bi === mapState.activeBlockIndex))) { curB = bi; curL = li; }
    }));
    const opts = [];
    blocks.forEach((b, bi) => (b.locations || []).forEach((l, li) => {
        const label = `${b.name || '—'} · ${l.name || '—'}`;
        opts.push({ v: `${bi}:${li}`, label, first: bi === curB && li === curL });
    }));
    opts.sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0));
    blocks.forEach((b, bi) => opts.push({ v: `${bi}:new`, label: t('sync_new_building', { block: b.name || '—' }) }));
    const name0 = String(locationText).slice(0, 80);
    $('body').append(`
        <div id="rpg-scene-sync" class="rpg-sync-add">
            <span class="rpg-sync-x" title="${escapeHtml(t('sync_new_later'))}">×</span>
            <div class="rpg-sync-label"><i class="fa-solid fa-map-location-dot"></i> ${escapeHtml(t('sync_new_label'))}</div>
            <div class="rpg-sync-loc">${escapeHtml(locationText)}</div>
            <label class="rpg-sync-field"><span>${escapeHtml(t('sync_new_name'))}</span>
                <input type="text" class="rpg-sync-name" maxlength="80" value="${escapeHtml(name0)}"></label>
            <label class="rpg-sync-field"><span>${escapeHtml(t('sync_new_where'))}</span>
                <select class="rpg-sync-where">${opts.map(o => `<option value="${o.v}">${escapeHtml(o.label)}</option>`).join('')}</select></label>
            <label class="rpg-sync-field rpg-sync-bfield" style="display:none"><span>${escapeHtml(t('sync_new_bname'))}</span>
                <input type="text" class="rpg-sync-bname" maxlength="80"></label>
            <button class="rpg-sync-go"><i class="fa-solid fa-plus"></i> ${escapeHtml(t('sync_new_add'))}</button>
            <button class="rpg-sync-later">${escapeHtml(t('sync_new_later'))}</button>
        </div>`);
    const box = $('#rpg-scene-sync');
    const myChat = getContext().chatId;
    const later = () => { mapState.syncDismissed = locationText; saveMapState(); hideSceneSync(); };
    box.find('.rpg-sync-x, .rpg-sync-later').on('click', later);
    const where = box.find('.rpg-sync-where');
    const bfield = box.find('.rpg-sync-bfield');
    where.on('change', () => {
        const isNew = /:new$/.test(String(where.val()));
        bfield.toggle(isNew);
        if (isNew) box.find('.rpg-sync-bname').trigger('focus');
    });
    box.find('.rpg-sync-name, .rpg-sync-bname').on('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); box.find('.rpg-sync-go').trigger('click'); } else if (e.key === 'Escape') later(); });
    box.find('.rpg-sync-go').on('click', () => {
        if (!ownsChat(myChat)) { hideSceneSync(); return; }
        const nameInput = box.find('.rpg-sync-name');
        const name = String(nameInput.val() || '').replace(/\s+/g, ' ').trim();
        if (!name) { nameInput.trigger('focus'); return; }
        const bl = getActiveBlocks();
        const [biS, liS] = String(where.val() || '').split(':');
        const bi = Number(biS);
        if (!bl[bi]) { hideSceneSync(); return; }
        if (!Array.isArray(bl[bi].locations)) bl[bi].locations = [];
        let loc;
        if (liS === 'new') {
            const bname = String(box.find('.rpg-sync-bname').val() || '').replace(/\s+/g, ' ').trim() || name;
            loc = { name: bname, sublocs: [] };
            bl[bi].locations.push(loc);
        } else {
            loc = bl[bi].locations[Number(liS)];
            if (!loc) { hideSceneSync(); return; }
            if (!Array.isArray(loc.sublocs)) loc.sublocs = [];
        }
        // the same name in that building already: go there instead of making a twin
        let sub = loc.sublocs.find(x => x && String(x.name).trim().toLowerCase() === name.toLowerCase());
        if (!sub) { sub = { name, desc: '', locked: false, lockAttempts: 0 }; loc.sublocs.push(sub); }
        mapState.syncDismissed = '';
        hideSceneSync();
        setCurrentHere(sub, bi);                         // saves the map and redraws the tree
        toastr.success(t('sync_new_done', { room: sub.name }));
    });
}

function showSceneSync(match, locationText) {
    hideSceneSync();
    $('body').append(`
        <div id="rpg-scene-sync">
            <span class="rpg-sync-x" title="${escapeHtml(t('enc_skip'))}">×</span>
            <div class="rpg-sync-label"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(t('sync_label'))}</div>
            <div class="rpg-sync-loc">${escapeHtml(locationText)}</div>
            <button class="rpg-sync-go"><i class="fa-solid fa-shoe-prints"></i> ${escapeHtml(t('sync_go'))}: ${escapeHtml(match.sub.name)}</button>
        </div>`);
    const box = $('#rpg-scene-sync');
    box.find('.rpg-sync-x').on('click', () => {
        mapState.syncDismissed = locationText;   // don't ask again about the same place
        saveMapState();
        hideSceneSync();
    });
    box.find('.rpg-sync-go').on('click', () => { hideSceneSync(); setCurrentHere(match.sub, match.blockIndex); });
}

function onSceneUpdated(ev) {
    try {
        if (!settings.enabled || settings.sceneSync === 'off') return;
        if (mapState.isSolo) { hideSceneSync(); return; }
        const loc = String(ev?.detail?.data?.location || '').trim();
        if (!loc) return;
        const match = matchSceneLocation(loc);
        if (!match) {
            // the place is not on the map at all (a tie between two rooms is not "missing")
            if (sceneLocationNearAny(loc) || mapState.syncDismissed === loc) { hideSceneSync(); return; }
            showSceneAdd(loc);
            return;
        }
        if (match.sub === mapState.activeSubloc) { hideSceneSync(); return; }
        if (settings.sceneSync === 'auto') {
            setCurrentHere(match.sub, match.blockIndex);
            toastr.info(t('sync_moved', { room: match.sub.name }));
            return;
        }
        if (mapState.syncDismissed === loc) return;
        showSceneSync(match, loc);
    } catch (e) { console.warn('[RPG Map] scene sync', e); }
}
window.addEventListener('rpg:scene-updated', onSceneUpdated);
// the Map Context follows the card at once, whatever the note does
window.addEventListener('rpg:scene-updated', () => { try { updateContextInjection(); } catch (e) { /* next reply */ } });
window.addEventListener('rpg:scene-updated', onSceneForWhere);
// the time of day changed: the light of the living background follows
window.addEventListener('rpg:scene-updated', () => { setTimeout(() => { try { syncBgLife(); } catch (e) { /* no background */ } }, 0); });

// ============================================================
// CROSS-EXTENSION BRIDGE — lets Vendors (ingredient gathering) read the map:
// which rooms exist and where the player currently is. Read-only, safe no-op
// for anyone who doesn't use it.
// ============================================================
window.RPG = window.RPG || {};
window.RPG.map = {
    available: true,
    /* (1.10.20) the newest off-screen line of someone's day, for the Phone: { text, when, today } or null */
    lifeOf: (name) => {
        try {
            if (!settings.enabled || !mapState || !name || !ohSettings().chronicle) return null;
            const last = chronicleOf(name).slice(-1)[0];
            return last ? { text: last.text, when: last.when || '', today: (Number(last.day) || 0) === storyDay() } : null;
        } catch (e) { return null; }
    },
    /* Who is where, for other extensions (Living Scene reads presence from it).
       { kind: 'you' | 'room' | 'away' | 'unknown', room, location, text, doing } or null
       when the map does not track that name. Any spelling of the name works. */
    whereIs: (name) => {
        try {
            if (!settings.enabled || !mapState || !name) return null;
            const c = whereCast().find(x => samePerson(x.name, name) || x.aliases.some(a => samePerson(a, name)));
            if (!c) return null;
            const w = whereOf(c.name);
            return { kind: w.kind, room: w.room || null, location: w.loc || null, text: w.text || null, doing: w.doing || null, by: w.by || null };
        } catch (e) { return null; }
    },
    isEnabled: () => !!(typeof settings !== 'undefined' && settings && settings.enabled),
    // Flat list of every existing room on the ACTIVE map: {block, location, room, locked}.
    // Vendors use this so ingredients live in rooms that already exist (no new rooms spawned).
    listRooms: () => {
        const out = [];
        try {
            const blocks = (mapState.maps && mapState.maps[mapState.activeMapIndex] ? mapState.maps[mapState.activeMapIndex].blocks : []) || [];
            blocks.forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
                if (s && s.name) {
                    // (Vendors' trainers) the kind of trial the room holds — 'training', 'tower', ... — or null
                    let trial = null; try { const tr = trialsOn() ? trialOf(s) : null; trial = tr ? trialGenre(tr.genre).id : null; } catch (e) { trial = null; }
                    out.push({ block: b.name || '', location: l.name || '', room: s.name, locked: !!s.locked, trial });
                }
            })));
        } catch (e) { /* ignore */ }
        return out;
    },
    // Exploring alone: the map position is deliberately apart from the scene.
    isSolo: () => !!mapState.isSolo,
    // a trial under way in this chat: { title, genre, step, steps } or null (the skills of RPG Vitals wake for it)
    trialActive: () => { try { if (!trialsOn()) return null; const a = activeTrial(); return a ? { title: a.tr.plan.title, genre: a.tr.genre, step: a.tr.step + 1, steps: a.tr.plan.steps.length } : null; } catch (e) { return null; } },
    // who is with you now by "who is where" (not when exploring alone)
    companions: () => { try { return trialParty(mapState.activeSubloc).slice(1); } catch (e) { return []; } },
    // the chat length when you last moved on the map (null: not since this was added)
    movedAt: () => (typeof mapState.movedAt === 'number' ? mapState.movedAt : null),
    // (Codex investigation board) the picture a room shows now — a data: URL or an http(s) address — or null.
    // Read-only: nothing is generated, nothing is changed. Any spelling of the room's name in case.
    roomImage: async (room) => {
        try {
            const want = String(room || '').trim().toLowerCase();
            if (!settings.enabled || !want) return null;
            let found = null;
            getActiveBlocks().forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
                if (!found && s && s.name && String(s.name).trim().toLowerCase() === want) found = s;
            })));
            const ref = found ? roomImageRef(found) : null;
            if (!ref) return null;
            return (await refToDataUrl(ref)) || (/^https?:/.test(String(ref)) ? String(ref) : null);
        } catch (e) { return null; }
    },
    // The room the player is standing in right now, or null.
    getCurrent: () => {
        try {
            if (!mapState.activeSubloc || !mapState.activeSubloc.name) return null;
            const blocks = getActiveBlocks();
            const b = blocks[mapState.activeBlockIndex];
            return { block: b ? (b.name || '') : '', room: mapState.activeSubloc.name };
        } catch (e) { return null; }
    }
};

/* ============================================================
   TRIALS (1.12.0)
   A room can hold a trial: a short run of steps (a fight, an obstacle, a puzzle, a talk,
   a boss) with an end the CODE decides, not the story model. A step lasts as many
   replies as it needs; after a reply a small check reads whether its goal was reached
   (or, for a fight the Vitals tracker follows, whether its foes are down). The last step
   reached = the trial is over, rewards are handed out. "Step done", "Retreat" and "Stop"
   are always on the card, for a model that will not let go.
   Genres: fantasy, detective, everyday, raid (a party and several bosses), tower (floors
   one by one, a guardian every fifth). Nothing here changes any older prompt; the trial
   has its own four texts, each editable in the settings with "Restore default".
   ============================================================ */
const TRIAL_KEY = 'rpg_map_trial';
const TRIAL_HOLD = 'rpg_map_trial';           // the name the Vitals combat scan is held under
const TRIAL_GENRES = [
    { id: 'fantasy', icon: '⚔️' },
    { id: 'detective', icon: '🔎' },
    { id: 'everyday', icon: '🛒' },
    { id: 'raid', icon: '🐉' },
    { id: 'tower', icon: '🗼' },
    { id: 'training', icon: '🎯' }
];
const TRIAL_KINDS = ['fight', 'obstacle', 'puzzle', 'social', 'boss'];
const TRIAL_KIND_ICON = { fight: '⚔️', obstacle: '🧱', puzzle: '🧩', social: '💬', boss: '👑' };

const TRIAL_GENRE_RULES = {
    fantasy: 'A dangerous place of this world: foes, traps and the dangers this world really has (a crypt under a school of vampires, a breached deck of a starship, a flooded cellar in an old city). Hints come from the place itself.',
    detective: "A detective operation: clues, suspects, infiltration, an interrogation or a duel of wits where a battle would be crude. Hints come as notes, evidence and a contact's words.",
    everyday: 'An everyday quest in an ordinary place (a shop, an office, a kitchen): small absurd stakes taken completely seriously; fights are arguments, queues, contests of nerve. Hints come from signs, announcements and overheard remarks.',
    raid: "A raid for a party: {BOSSES} bosses, each with its own mechanic the party must answer (who holds it, who heals, what to dodge), smaller fights between them. Hints come from the party's calls and the bosses' tells.",
    tower: "Floor {FLOOR} of an endless tower: each floor is harder than the last, every fifth floor ends with a guardian. Hints come from the tower's system messages.",
    training: "A training session in a place made for practice: sparring with an instructor or a partner, drills, dummies, an obstacle course, a simulation — whatever this world uses to train. Nobody is meant to die here: a defeat ends the session, not a life. Rewards are experience and skill points only, no items. Hints come from the instructor's calls."
};
const TRIAL_GENRE_NAME_EN = { fantasy: 'danger', detective: 'detective', everyday: 'everyday', raid: 'raid', tower: 'endless tower', training: 'training' };

const TRIAL_BUILD_DEFAULT = `You design a short, self-contained trial that takes place in one room of a role-play story. Another model tells the story; you only lay out the trial.
Room: "{ROOM}" in "{PLACE}" of "{REGION}". Genre: {GENRE}. Difficulty: {TIER} of 5. Party: {PARTY}.
{GENRE_RULES}
{WORLD}
Everything in the trial — foes, places, tools, powers — must exist in this world as the card and the lorebook describe it: no magic, technology or creatures it does not have.
Write {STEPS} steps that build toward the last one. Each step has one goal that can be seen to be reached in the story, and a kind: "fight", "obstacle", "puzzle", "social" or "boss". A fight or boss step names its foes with hit points that fit the difficulty. The last step is the climax: once it is reached, the trial is over.
Rewards fit the genre and the difficulty: at most 3, concrete, nothing that breaks the story.
{LANG}
Output strictly JSON: {"title":"","intro":"one or two sentences the player sees on entering","voice":"who gives the hints, in a few words","steps":[{"kind":"fight","goal":"","hint":"","foes":[{"name":"","hp":30}]}],"rewards":[{"name":"","desc":"","type":"{TYPES}","amount":1}]}`;

const TRIAL_JUDGE_DEFAULT = `You check one step of a trial in a role-play story. Read the latest part of the story and decide whether the step's goal has been reached.
Step: {KIND} — goal: {GOAL}.{FOES}
Answer "done" only if the text clearly shows the goal reached (the foes beaten, fled or yielded; the obstacle passed; the riddle solved; the person won over). Talking about it, trying, or nearly making it is not done. If the party clearly gave up and left the room, answer "left".
{PARTY}
Output strictly JSON: {"status":"going|done|left","why":"a few words","party":[{"name":"","change":0}]}`;

const TRIAL_PICK_DEFAULT = `From the rooms of this map, choose the ones that would make a good trial (a sealed door, a cellar, a vault, a place where trouble lives) — at most {N}. For each give a genre from: {GENRES}, and a difficulty from 1 to 5.
Rooms: {ROOMS}
Output strictly JSON: {"trials":[{"room":"","genre":"","tier":1}]}`;

const TRIAL_RULE_DEFAULT = `[Trial "{TITLE}" — step {N} of {M} ({KIND}): {GOAL}.{FOES_LINE} The step ends when its goal is reached in the story; until then keep it going, and do not invent new steps or end the trial early.]`;
const TRIAL_LONG_LINE = ' This step has gone on long: bring it to a head now.';

function trialSettings() { return settings.trials || defaultSettings.trials; }
function trialsOn() { return !!(settings.enabled && trialSettings().enabled); }
function trialGenre(id) { return TRIAL_GENRES.find(g => g.id === id) || TRIAL_GENRES[0]; }
function trialGenreLabel(id) { return t('tr_g_' + trialGenre(id).id); }
function trialClamp(v, lo, hi, d) { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
function trialText(v, max) { return (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : ''; }

/* the vitals / inventory / diary bridges, each optional */
function trialVitals() { try { const v = window.RPG && window.RPG.vitals; return v && v.available && v.isEnabled && v.isEnabled() ? v : null; } catch (e) { return null; } }
// the skill tree of RPG Vitals is on: a skill point can be a reward
function trialSkills() { const v = trialVitals(); try { return !!(v && typeof v.skillsOn === 'function' && v.skillsOn() && typeof v.addSkillPoints === 'function'); } catch (e) { return false; } }
function trialInv() { try { const v = window.RPG && window.RPG.inventory; return v && v.available && v.isEnabled && v.isEnabled() ? v : null; } catch (e) { return null; } }
function trialDiary() { try { const v = window.RPG && window.RPG.diary; return v && v.available && v.isEnabled && v.isEnabled() ? v : null; } catch (e) { return null; } }

/* A trial stored on a room. Everything that came from a model is cleaned on the way in. */
const TRIAL_PAST_KEEP = 5;
// approved lines for the endless tower: what the builder is told about the floors below, and what the storyteller is told about the floor
const TRIAL_TOWER_PAST = 'Floors already climbed: {PAST}. Bring foes and places not met there; the tower may remember them (a guardian\'s mark, a foe who returns stronger), but each floor is new.';
const TRIAL_TOWER_FLOOR = '(floor {FLOOR} of the endless tower)';
function normalizeTrial(tr) {
    if (!tr || typeof tr !== 'object' || Array.isArray(tr)) return null;
    const out = {
        genre: TRIAL_GENRES.some(g => g.id === tr.genre) ? tr.genre : 'fantasy',
        tier: trialClamp(tr.tier, 1, 5, 2),
        state: ['idle', 'active', 'done'].includes(tr.state) ? tr.state : 'idle',
        step: trialClamp(tr.step, 0, 20, 0),
        replies: trialClamp(tr.replies, 0, 9999, 0),
        floor: trialClamp(tr.floor, 1, 9999, 1),
        best: trialClamp(tr.best, 0, 9999, 0),
        cleared: trialClamp(tr.cleared, 0, 9999, 0),
        plan: normalizeTrialPlan(tr.plan),
        foeIds: Array.isArray(tr.foeIds) ? tr.foeIds.filter(x => typeof x === 'string').slice(0, 20) : [],
        lastTick: typeof tr.lastTick === 'string' ? tr.lastTick.slice(0, 80) : '',
        party: normalizeTrialParty(tr.party),
        partyAt: tr.partyAt && typeof tr.partyAt === 'object' && typeof tr.partyAt.id === 'number' ? { id: tr.partyAt.id, party: normalizeTrialParty(tr.partyAt.party) } : null,
        endedBy: tr.endedBy && typeof tr.endedBy === 'object' && Number.isFinite(tr.endedBy.id) && Number.isFinite(tr.endedBy.step) ? { id: tr.endedBy.id, step: tr.endedBy.step } : null,
        begun: !!tr.begun && !!tr.plan,
        // the tower's last floors, so the next one does not repeat them: floor, title, foes
        past: Array.isArray(tr.past) ? tr.past.filter(x => x && typeof x === 'object').slice(-TRIAL_PAST_KEEP).map(x => ({ floor: trialClamp(x.floor, 1, 9999, 1), title: trialText(x.title, 80), foes: (Array.isArray(x.foes) ? x.foes : []).map(f => trialText(f, 40)).filter(Boolean).slice(0, 4) })) : []
    };
    if (out.plan && out.step >= out.plan.steps.length) out.step = out.plan.steps.length - 1;
    return out;
}
function normalizeTrialParty(p) {
    const out = {};
    if (!p || typeof p !== 'object' || Array.isArray(p)) return out;
    Object.keys(p).slice(0, 10).forEach(k => {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        const v = p[k];
        if (!v || typeof v !== 'object') return;
        const max = trialClamp(v.max, 1, 999, 100);
        out[String(k).slice(0, 80)] = { hp: trialClamp(v.hp, 0, max, max), max };
    });
    return out;
}
// the others in your party, each with health the judge keeps (the player's own is RPG Vitals')
function trialPartySetup(tr, sub) {
    const names = trialParty(sub).slice(1);
    const old = tr.party || {};
    tr.party = {};
    names.forEach(n => { tr.party[n] = old[n] ? old[n] : { hp: 100, max: 100 }; });
}
function trialPartyChange(tr, list) {
    if (!Array.isArray(list) || !tr.party) return;
    let changed = false;
    list.forEach(x => {
        const name = trialText(x && x.name, 80);
        const key = Object.keys(tr.party).find(k => k.toLowerCase() === name.toLowerCase());
        const d = Math.round(Number(x && (x.change ?? x.hp ?? x.delta)));
        if (!key || !Number.isFinite(d) || !d) return;
        const m = tr.party[key];
        m.hp = Math.max(0, Math.min(m.max, m.hp + Math.max(-60, Math.min(60, d))));
        changed = true;
    });
    if (changed) { saveMapState(); updateTrialInjection(); renderTrialCard(); }
}
function normalizeTrialPlan(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const steps = (Array.isArray(p.steps) ? p.steps : []).slice(0, 10).map(s => {
        if (!s || typeof s !== 'object') return null;
        const kind = TRIAL_KINDS.includes(String(s.kind || '').toLowerCase()) ? String(s.kind).toLowerCase() : 'obstacle';
        const goal = trialText(s.goal, 300);
        if (!goal || isJunkText(goal)) return null;
        const foes = (Array.isArray(s.foes) ? s.foes : []).slice(0, 6).map(f => {
            const name = trialText(f && f.name, 80);
            if (!name || isJunkText(name)) return null;
            return { name, hp: trialClamp(f.hp, 1, 9999, 20) };
        }).filter(Boolean);
        return { kind, goal, hint: trialText(s.hint, 300), foes: (kind === 'fight' || kind === 'boss') ? foes : [] };
    }).filter(Boolean);
    if (!steps.length) return null;
    const rewards = (Array.isArray(p.rewards) ? p.rewards : []).slice(0, 3).map(r => {
        const name = trialText(r && r.name, 80);
        if (!name || isJunkText(name)) return null;
        const type = ['item', 'gold', 'xp', 'skill', 'key', 'secret'].includes(String(r.type || '').toLowerCase()) ? String(r.type).toLowerCase() : 'item';
        return { name, desc: trialText(r.desc, 300), type, amount: trialClamp(r.amount, 1, 9999, 1) };
    }).filter(Boolean);
    return {
        title: trialText(p.title, 100) || t('tr_untitled'),
        intro: trialText(p.intro, 400),
        voice: trialText(p.voice, 80),
        steps, rewards
    };
}
// the trial of a room, healed in place (or null)
const trialClean = new WeakSet();            // trials already healed: the same object is handed out every time
function trialOf(sub) {
    if (!sub || !sub.trial) return null;
    if (trialClean.has(sub.trial)) return sub.trial;
    const n = normalizeTrial(sub.trial);
    if (!n) { delete sub.trial; return null; }
    sub.trial = n;
    trialClean.add(n);
    return n;
}

/* the one trial running in this chat: mapState.trialAt is the room it is in */
function activeTrial() {
    if (!mapState || !mapState.trialAt) return null;
    const hit = findRoom(mapState.trialAt);
    const tr = hit && trialOf(hit.sub);
    if (!tr || tr.state !== 'active' || !tr.plan) return null;
    return { sub: hit.sub, tr, hit };
}

/* the party: you, and — unless you went alone — whoever the map has with you or in that room */
function trialParty(sub) {
    const me = getContext().name1 || 'the player';
    const out = [me];
    if (mapState.isSolo) return out;
    try {
        const ref = roomRef(sub);
        const cast = whereCast();
        cast.forEach(c => {
            const w = whereOf(c.name, cast);
            if (w.kind === 'you' || (ref && w.kind === 'room' && sameRoom(w, ref))) out.push(c.name);
        });
    } catch (e) { /* the map's people are optional */ }
    return [...new Set(out)].slice(0, 8);
}

function trialLatest(n) {
    const chat = getContext().chat || [];
    return chat.slice(-n).filter(m => m && !m.is_system)
        .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 1500)}`).join('\n\n');
}
/* The world of this chat, for the trials: the character card (description, scenario) and the lorebooks
   (the character's, the chat's, the ones on for every chat; enabled entries only), each by its own switch. */
async function trialWorld() {
    const ts = trialSettings();
    const ctx = getContext();
    const parts = [];
    const chars = [];
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(gr => gr.id === selected_group);
        (g && g.members || []).forEach(m => { const ch = characters.find(c => c.avatar === m || c.name === m); if (ch) chars.push(ch); });
    } else if (ctx.characterId !== undefined && characters[ctx.characterId]) chars.push(characters[ctx.characterId]);
    if (ts.scanCard) {
        const text = chars.map(ch => [ch.description, ch.scenario].filter(Boolean).join('\n')).filter(Boolean).join('\n\n').trim();
        if (text) parts.push(`The world (from the character card):\n${text.slice(0, 8000)}`);
    }
    if (ts.scanLore && typeof ctx.loadWorldInfo === 'function') {
        const names = new Set();
        chars.forEach(ch => { const w = ch && ch.data && ch.data.extensions && ch.data.extensions.world; if (w) names.add(String(w)); });
        try { const cw = ctx.chatMetadata && ctx.chatMetadata.world_info; if (cw) names.add(String(cw)); } catch (e) { }
        try { (Array.isArray(selected_world_info) ? selected_world_info : []).forEach(n => n && names.add(String(n))); } catch (e) { }
        const out = []; let left = 8000;
        for (const n of names) {
            if (left <= 0) break;
            let data = null;
            try { data = await ctx.loadWorldInfo(n); } catch (e) { data = null; }
            for (const e of (data && data.entries && typeof data.entries === 'object' ? Object.values(data.entries) : [])) {
                if (!e || e.disable || !String(e.content || '').trim()) continue;
                const title = String(e.comment || (Array.isArray(e.key) ? e.key[0] : '') || '').trim();
                const line = `${title ? title + ': ' : ''}${String(e.content).replace(/\s+/g, ' ').trim()}`.slice(0, 1500);
                out.push(line); left -= line.length;
                if (left <= 0) break;
            }
        }
        if (out.length) parts.push(`The world (from the lorebook):\n${out.join('\n').slice(0, 8000)}`);
    }
    return parts.join('\n\n');
}
function trialPrompt(key, def) { const v = String(trialSettings()[key] || ''); return v.trim() ? v : def; }
function trialModel() { return String(trialSettings().model || '').trim() || undefined; }
function trialFill(tpl, vars) { let s = String(tpl); for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k])); return s; }

/* ---------- building ---------- */
function trialTierOf(tr, floor) { return tr.genre === 'tower' ? Math.min(5, 1 + Math.floor((Math.max(1, Number(floor) || 1) - 1) / 3)) : trialClamp(tr.tier, 1, 5, 2); }
// past floor 13 the tower's difficulty is at its top, so it grows in length: one more step every five floors (at most four)
function trialTowerExtra(floor) { floor = Number(floor) || 1; return floor > 13 ? Math.min(4, 1 + Math.floor((floor - 14) / 5)) : 0; }
/* What a reward may be worth: gold by the difficulty (30 a tier), experience at most 100, skill points 1–2.
   The model names the amount; the ceiling keeps one generous answer from emptying every shop. */
const TRIAL_GOLD_PER_TIER = 30, TRIAL_XP_MAX = 100;
function trialCapReward(r, tier) {
    const t5 = trialClamp(tier, 1, 5, 5);
    if (r.type === 'gold') return Object.assign({}, r, { amount: Math.max(1, Math.min(r.amount, TRIAL_GOLD_PER_TIER * t5)) });
    if (r.type === 'xp') return Object.assign({}, r, { amount: Math.max(1, Math.min(r.amount, TRIAL_XP_MAX)) });
    return r;
}
async function buildTrialPlan(sub) {
    const tr = trialOf(sub);
    if (!tr) return null;
    const ts = trialSettings();
    const ref = roomRef(sub) || {};
    const tier = trialTierOf(tr, tr.floor);
    const bosses = ts.bosses;
    let steps = ts.steps;
    if (tr.genre === 'raid') steps = Math.min(9, bosses * 2 - 1);
    if (tr.genre === 'tower') steps = (tr.floor % 5 === 0 ? 3 : 2) + trialTowerExtra(tr.floor);
    // a training pays in experience and skill only — no loot to swell the backpack
    const types = (tr.genre === 'training'
        ? [].concat(trialVitals() ? ['xp'] : [], trialSkills() ? ['skill'] : [])
        : ['item', 'gold'].concat(trialVitals() ? ['xp'] : [], trialSkills() ? ['skill'] : [], ['key', 'secret'])).join('|') || 'xp';
    const sys = trialFill(trialPrompt('buildPrompt', TRIAL_BUILD_DEFAULT), {
        ROOM: sub.name, PLACE: ref.loc || '—', REGION: ref.block || '—',
        GENRE: TRIAL_GENRE_NAME_EN[tr.genre], TIER: tier, PARTY: trialParty(sub).join(', '),
        GENRE_RULES: trialFill(TRIAL_GENRE_RULES[tr.genre], { BOSSES: bosses, FLOOR: tr.floor }),
        STEPS: steps, LANG: t('ai_lang_text'), TYPES: types, WORLD: await trialWorld()
    }).replace(/\n{3,}/g, '\n\n');
    const past = tr.genre === 'tower' && Array.isArray(tr.past) ? tr.past.filter(x => x.floor < tr.floor).slice(-TRIAL_PAST_KEEP) : [];
    const sysT = past.length ? sys + '\n' + TRIAL_TOWER_PAST.replace('{PAST}', past.map(x => `${x.floor} — ${x.title}${x.foes.length ? ` (${x.foes.join(', ')})` : ''}`).join(', ')) : sys;
    const user = `${sub.desc ? `Room: ${String(sub.desc).slice(0, 800)}\n\n` : ''}Latest messages:\n${keepEnd(trialLatest(6), 3000)}`;
    return await callAIShaped(sysT, user, raw => normalizeTrialPlan(raw), 'trial', { model: trialModel(), maxTokens: 1600 });
}

/* ---------- foes in the Vitals tracker ---------- */
function trialStepNow(tr) { return tr && tr.plan ? tr.plan.steps[tr.step] : null; }
function trialFoesIn(tr) {
    const v = trialVitals();
    if (!v || !tr.foeIds.length) return null;
    const live = (v.getEnemies() || []).filter(e => tr.foeIds.includes(e.id));
    return live;
}
function trialAddFoes(tr) {
    const v = trialVitals();
    const st = trialStepNow(tr);
    tr.foeIds = [];
    if (!v || !st || !st.foes.length || typeof v.addEnemy !== 'function') return;
    const atk = 3 + tr.tier * 2;
    st.foes.forEach(f => { const id = v.addEnemy(f.name, f.hp, st.kind === 'boss' ? atk * 2 : atk); if (id) tr.foeIds.push(id); });
}
function trialDropFoes(tr) {
    const v = trialVitals();
    if (v && typeof v.removeEnemy === 'function') {
        tr.foeIds.forEach(id => { try { v.removeEnemy(id); } catch (e) { } });
        // a swiped reply can bring a beaten foe back into the tracker under a new turn: the trial's own foes
        // that are no longer its current step's are cleared by name too
        try {
            const names = new Set((tr.plan ? tr.plan.steps : []).flatMap(s => s.foes.map(f => f.name.toLowerCase())));
            (v.getEnemies() || []).forEach(e => { if (names.has(String(e.name).toLowerCase())) { try { v.removeEnemy(e.id); } catch (er) { } } });
        } catch (e) { }
    }
    tr.foeIds = [];
}
function trialHold(on) {
    try {
        const v = window.RPG && window.RPG.vitals;
        if (v && typeof v.holdCombatScan === 'function') v.holdCombatScan(TRIAL_HOLD, !!(on && trialSettings().autoCombat));
        // the skills wake and sleep with the trial
        if (v && typeof v.skillsRefresh === 'function') setTimeout(() => { try { v.skillsRefresh(); } catch (e) { } }, 0);
    } catch (e) { }
}

/* ---------- running ---------- */
let trialBusy = false;
// what the start is doing now, on the room's button and the card (nobody clicks twice into a wait they can see)
function trialStage(text) {
    trialStage.now = text || '';
    const b = document.querySelector('#rpg-map-info-content .rpg-trial-start');
    if (b) { b.disabled = !!text; if (text) b.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(text)}`; }
    document.querySelectorAll('#rpg-map-info-content .rpg-trial-room button, #rpg-map-info-content .rpg-trial-room select').forEach(x => { x.disabled = !!text; });
    // done: the room's block is drawn again as it now is (no spinner left behind)
    if (!text && typeof trialStage.redraw === 'function' && $('#rpg-map-modal').hasClass('visible')) { try { trialStage.redraw(); } catch (e) { } }
    const w = document.querySelector('#rpg-trial.wait .rpg-trial-wait span');
    if (w && text) w.textContent = text;
}
async function startTrial(sub, blockIndex) {
    if (!trialsOn() || trialBusy) return;
    const tr = trialOf(sub);
    if (!tr) return;
    const myChat = getContext().chatId;
    const other = activeTrial();
    if (other && other.sub !== sub) pauseTrial(true);
    const ref0 = roomRef(sub) || {};
    const here0 = mapState.activeSubloc && (mapState.activeSubloc === sub || sameRoom(roomRef(mapState.activeSubloc), ref0));
    // a room walked into for the first time is described first: the arrival carries it into the story
    if (!here0 && !String(sub.desc || '').trim() && !apiProblem()) {
        trialBusy = true; trialStage(t('tr_stage_desc'));
        try { await generateRoomDescription(sub, ref0.block || '', ref0.loc || ''); } catch (e) { }
        finally { trialBusy = false; }
        if (!ownsChat(myChat)) return;
    }
    if (!tr.plan) {
        const problem = apiProblem();
        if (problem) { toastr.error(problem); trialStage(''); return; }
        trialBusy = true;
        trialStage(t('tr_building'));
        renderTrialCard();
        try {
            const plan = await buildTrialPlan(sub);
            if (!ownsChat(myChat)) return;
            if (sub.trial !== tr) return;   // removed or changed while it was being laid out
            if (!plan) { toastr.error(t('tr_build_fail')); return; }
            if (tr.genre === 'training') plan.rewards = plan.rewards.filter(r => r.type === 'xp' || r.type === 'skill');   // the same rule, kept by the code too
            tr.plan = plan; tr.step = 0; tr.replies = 0;
        } catch (e) {
            console.warn('[RPG Map] trial build', e);
            if (ownsChat(myChat)) toastr.error(`${t('tr_build_fail')} — ${describeAiError(e)}`);
            return;
        } finally { trialBusy = false; trialStage(''); renderTrialCard(); }
    }
    if (tr.genre === 'raid' && trialParty(sub).length < 2) toastr.warning(t('tr_raid_alone'));
    tr.state = 'active';
    tr.lastTick = '';
    trialPartySetup(tr, sub);
    mapState.trialAt = roomRef(sub);
    trialAddFoes(tr);
    trialHold(true);
    saveMapState();
    // walking there, the way the room's own buttons do — unless you are in it already
    const here = mapState.activeSubloc && (mapState.activeSubloc === sub || sameRoom(roomRef(mapState.activeSubloc), roomRef(sub)));
    const fresh = !tr.begun;
    tr.begun = true;
    updateTrialInjection();
    const boxBefore = String($('#send_textarea').val() || '');
    // the trial is the event of this arrival: no random encounter on the way in
    if (!here && Number.isFinite(Number(blockIndex))) await startTravel(sub, Number(blockIndex), !!mapState.isSolo, { noEncounter: true });
    else { $('#rpg-map-modal').removeClass('visible'); }
    if (!ownsChat(myChat)) return;
    // the story begins with it: the arrival (with the room) and the start of the trial go into the chat at once
    // the arrival and the start go into the chat as your message, without asking for a reply
    // (like the RPG Engine's notes): what you were typing stays in the box
    const box = $('#send_textarea');
    const now = String(box.val() || '');
    const arrival = !here && now.startsWith(boxBefore) ? now.slice(boxBefore.length).trim() : (!here && now !== boxBefore ? now.trim() : '');
    const parts = [];
    if (arrival) parts.push(arrival);
    if (fresh && tr.plan) parts.push(t('tr_sys_start', { title: tr.plan.title, intro: tr.plan.intro || '' }).replace(/\s+\*$/, '*'));
    else if (tr.plan) parts.push(t('tr_sys_resume', { title: tr.plan.title, n: tr.step + 1, m: tr.plan.steps.length }));
    if (parts.length) {
        if (trialPostNote(parts.join('\n\n'))) box.val(boxBefore).trigger('input');
        else if (fresh && tr.plan && !arrival) box.val((boxBefore ? boxBefore + '\n\n' : '') + parts.join('\n\n')).trigger('input');
    }
    updateTrialInjection();
    renderTrialCard(true);
    renderMapTree();
}
function trialPostNote(text) {
    try {
        const ctx = getContext();
        const msg = {
            name: ctx.name1 || 'You', is_user: true, is_system: false,
            send_date: typeof ctx.getMessageTimeStamp === 'function' ? ctx.getMessageTimeStamp() : new Date().toISOString(),
            mes: String(text).slice(0, 6000), extra: {}
        };
        ctx.chat.push(msg);
        if (typeof ctx.addOneMessage === 'function') ctx.addOneMessage(msg);
        if (typeof ctx.saveChat === 'function') ctx.saveChat();
        return true;
    } catch (e) { console.warn('[RPG Map] trial note', e); return false; }
}
function pauseTrial(quiet) {
    const a = activeTrial();
    if (!a) return;
    trialDropFoes(a.tr);
    a.tr.state = 'idle';
    a.tr.replies = 0;
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    renderMapTree();
    if (!quiet) toastr.info(t('tr_retreated', { name: a.tr.plan.title }));
}
function stopTrial() {
    const a = activeTrial();
    if (!a) return;
    trialDropFoes(a.tr);
    a.tr.state = 'idle'; a.tr.step = 0; a.tr.replies = 0;
    a.tr.plan = null; a.tr.begun = false;   // a new run is a new trial; the tower keeps its floor
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    renderMapTree();
    toastr.info(t('tr_stopped'));
}
/* The whole party is down: every companion at 0 HP and the player too (their health is RPG Vitals').
   Without companions it takes the player's own 0; without Vitals, the companions alone decide. */
function trialPartyFallen(tr) {
    const names = Object.keys(tr.party || {});
    const allies = names.length > 0 && names.every(n => tr.party[n].hp <= 0);
    let me = null;
    try { const v = trialVitals(); const h = v && typeof v.getHp === 'function' ? v.getHp() : null; if (h && Number.isFinite(Number(h.hp))) me = Number(h.hp) <= 0; } catch (e) { }
    if (me === null) return allies;
    return me && (allies || !names.length);
}
// the party has fallen: the run is lost, said in the chat; the room can be tried again from the start, everyone on their feet
function fallTrial() {
    const a = activeTrial();
    if (!a) return;
    const title = a.tr.plan ? a.tr.plan.title : a.sub.name;
    trialDropFoes(a.tr);
    a.tr.state = 'idle'; a.tr.step = 0; a.tr.replies = 0;
    a.tr.plan = null; a.tr.begun = false; a.tr.party = {};
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    renderMapTree();
    trialPostNote(t(a.tr.genre === 'training' ? 'tr_sys_fall_training' : 'tr_sys_fall', { title }));
}
function trialStepBack() {
    const a = activeTrial();
    if (!a || a.tr.step <= 0) return;
    trialDropFoes(a.tr);
    a.tr.step--; a.tr.replies = 0;
    trialAddFoes(a.tr);
    saveMapState(); updateTrialInjection(); renderTrialCard();
}
function advanceTrial(why, mesId) {
    const a = activeTrial();
    if (!a) return;
    const { tr, sub } = a;
    trialDropFoes(tr);
    trialNote(mesId, t('tr_note_step', { n: tr.step + 1, m: tr.plan.steps.length, goal: tr.plan.steps[tr.step].goal }));
    // the reply that ended this step is not counted again for the next one if it is swiped
    const lastBot = (() => { const ch = getContext().chat || []; for (let i = ch.length - 1; i >= 0; i--) if (ch[i] && !ch[i].is_user && !ch[i].is_system) return i; return -1; })();
    const endId = Number.isFinite(Number(mesId)) && mesId !== null ? Number(mesId) : lastBot;
    tr.endedBy = endId >= 0 && mesId !== null ? { id: endId, step: tr.step } : null;   // a swipe of this reply takes the step back
    tr.step++; tr.replies = 0; tr.lastTick = endId >= 0 ? `${endId}:ended` : '';
    if (tr.step >= tr.plan.steps.length) { finishTrial(sub, tr); return; }
    trialAddFoes(tr);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    toastr.success(t('tr_step_done', { n: tr.step, m: tr.plan.steps.length }) + (why ? ` — ${why}` : ''));
}

/* A grey mark under the reply where a step was passed: drawn on the message, never sent to the model,
   never a new message (a message after the reply would take its swipes away). */
function trialNote(mesId, text) {
    try {
        const chat = getContext().chat || [];
        let id = Number.isFinite(Number(mesId)) && mesId !== null ? Number(mesId) : -1;
        if (id < 0) for (let i = chat.length - 1; i >= 0; i--) if (chat[i] && !chat[i].is_user && !chat[i].is_system) { id = i; break; }
        const m = chat[id];
        if (!m) return;
        if (!m.extra) m.extra = {};
        const list = Array.isArray(m.extra.rpg_map_trial_note) ? m.extra.rpg_map_trial_note : [];
        list.push(String(text).slice(0, 400));
        m.extra.rpg_map_trial_note = list.slice(-4);
        saveChatDebounced();
        decorateTrialNote(id);
    } catch (e) { console.warn('[RPG Map] trial note', e); }
}
function decorateTrialNote(id) {
    const m = (getContext().chat || [])[id];
    const el = document.querySelector(`#chat .mes[mesid="${id}"] .mes_text`);
    if (!el) return;
    el.querySelectorAll(':scope > .rpg-trial-note').forEach(n => n.remove());
    const list = m && m.extra && Array.isArray(m.extra.rpg_map_trial_note) ? m.extra.rpg_map_trial_note : [];
    if (!list.length) return;
    el.insertAdjacentHTML('beforeend', list.map(x => `<div class="rpg-trial-note">${escapeHtml(x)}</div>`).join(''));
}
function decorateTrialNotes() {
    const chat = getContext().chat || [];
    for (let i = Math.max(0, chat.length - 60); i < chat.length; i++) {
        const m = chat[i];
        if (m && m.extra && Array.isArray(m.extra.rpg_map_trial_note) && m.extra.rpg_map_trial_note.length) decorateTrialNote(i);
    }
}

/* ---------- rewards ---------- */
function trophyList() {
    if (!Array.isArray(mapState.trophies)) mapState.trophies = [];
    return mapState.trophies;
}
function addTrophy(name, desc, from) {
    const list = trophyList();
    list.push({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name).slice(0, 80), desc: String(desc || '').slice(0, 300), from: String(from || '').slice(0, 100) });
    if (list.length > 200) list.splice(0, list.length - 200);
}
function giveTrialRewards(sub, plan) {
    const out = [];
    const inv = trialInv(), vit = trialVitals(), diary = trialDiary();
    (plan.rewards || []).forEach(r => {
        try {
            if (r.type === 'gold') {
                if (inv && typeof inv.addCoins === 'function') { inv.addCoins(r.amount); out.push({ icon: '🪙', text: t('tr_r_gold', { n: r.amount }) }); }
                else { addTrophy(`${r.name} ×${r.amount}`, r.desc, plan.title); out.push({ icon: '🪙', text: `${r.name} ×${r.amount}`, note: t('tr_r_trophy') }); }
            } else if (r.type === 'xp') {
                if (vit && typeof vit.addXp === 'function') { vit.addXp(r.amount); out.push({ icon: '✨', text: t('tr_r_xp', { n: r.amount }) }); }
            } else if (r.type === 'skill') {
                if (trialSkills()) { const n = Math.max(1, Math.min(2, r.amount)); vit.addSkillPoints(n); out.push({ icon: '🌿', text: t('tr_r_skill', { n }) }); }
            } else if (r.type === 'key') {
                const locked = allRooms().filter(x => x.sub !== sub && x.sub.locked);
                const pick = locked.find(x => x.map === refMap(roomRef(sub))) || locked[0];
                if (pick) { pick.sub.locked = false; pick.sub.lockAttempts = 0; out.push({ icon: '🗝️', text: t('tr_r_key', { name: r.name, room: pick.room }) }); }
                else if (inv) { inv.add({ name: r.name, desc: r.desc, type: 'misc' }); out.push({ icon: '🗝️', text: r.name, note: t('tr_r_inv') }); }
                else { addTrophy(r.name, r.desc, plan.title); out.push({ icon: '🗝️', text: r.name, note: t('tr_r_trophy') }); }
            } else if (r.type === 'secret') {
                if (diary && typeof diary.addEvent === 'function') { diary.addEvent({ title: r.name, what: r.desc || r.name, where: sub.name }); out.push({ icon: '📜', text: r.name, note: t('tr_r_diary') }); }
                else { addTrophy(r.name, r.desc, plan.title); out.push({ icon: '📜', text: r.name, note: t('tr_r_trophy') }); }
            } else {
                if (inv) { inv.add({ name: r.name, desc: r.desc, type: 'misc' }); out.push({ icon: '🎁', text: r.name, note: t('tr_r_inv') }); }
                else { addTrophy(r.name, r.desc, plan.title); out.push({ icon: '🎁', text: r.name, note: t('tr_r_trophy') }); }
            }
        } catch (e) { console.warn('[RPG Map] reward', e); }
    });
    return out;
}
function finishTrial(sub, tr) {
    const plan = tr.plan;
    trialNote(null, t('tr_note_end', { title: plan.title }));
    tr.cleared++;
    const tower = tr.genre === 'tower';
    const floor = tr.floor;
    if (tower) {
        tr.best = Math.max(tr.best, floor); tr.floor = floor + 1;
        const foes = [...new Set(plan.steps.flatMap(st => (st.foes || []).map(f => f.name)).filter(Boolean))].slice(0, 4);
        tr.past = (Array.isArray(tr.past) ? tr.past.filter(x => x.floor !== floor) : []).concat([{ floor, title: plan.title, foes }]).slice(-TRIAL_PAST_KEEP);
    }
    tr.plan = null; tr.begun = false; tr.step = 0; tr.replies = 0;
    tr.state = tower ? 'idle' : 'done';
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    renderMapTree();
    const tier = trialTierOf(tr, floor);
    const paid = !tower || floor % 5 === 0;   // the tower rewards its guardians (every fifth floor); the floors between give glory
    mapState.trialLoot = { ref: roomRef(sub), room: sub.name, title: plan.title, rewards: paid ? (plan.rewards || []).map(r => trialCapReward(r, tier)) : [], floor: tower ? floor : 0, tier };
    saveMapState();
    showTrialEnd();
    // other extensions (Vendors' trainers) hear that a trial was cleared here — read-only news, nothing to answer
    try { window.dispatchEvent(new CustomEvent('rpg:trial-done', { detail: { room: String(sub.name || ''), genre: tr.genre, title: String(plan.title || ''), floor: tower ? floor : 0, chatId: String(getContext().chatId || '') } })); } catch (e) { /* ignore */ }
}

/* ---------- after every reply ---------- */
const trialJudging = new Set();
async function trialTick(id) {
    const a = activeTrial();
    if (!a || trialBusy) return;
    const ctx = getContext();
    const m = ctx.chat && ctx.chat[id];
    if (!m || m.is_user || m.is_system) return;
    const { tr } = a;
    const key = `${id}:${mesHash(m.mes)}`;
    if (tr.lastTick === key) return;
    // a new variant of the same reply is looked at again, but not counted twice; in a group a round counts once
    const prev = (() => { for (let i = id - 1; i >= 0; i--) { const x = ctx.chat[i]; if (x && !x.is_system) return x; } return null; })();
    const newRound = !isGroupChat() || !prev || prev.is_user;
    if (!String(tr.lastTick).startsWith(`${id}:`) && !newRound) { tr.partyAt = { id, party: JSON.parse(JSON.stringify(tr.party || {})) }; }
    else if (!String(tr.lastTick).startsWith(`${id}:`)) { tr.replies++; tr.partyAt = { id, party: JSON.parse(JSON.stringify(tr.party || {})) }; }
    else if (tr.partyAt && tr.partyAt.id === id) tr.party = JSON.parse(JSON.stringify(tr.partyAt.party));
    tr.lastTick = key;
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    // a fight the Vitals tracker follows: over once its foes are gone
    const st = trialStepNow(tr);
    const live = trialFoesIn(tr);
    if (live && tr.foeIds.length && st && st.foes.length && live.every(e => e.hp <= 0) ) { advanceTrial(t('tr_foes_down'), id); return; }
    const every = trialSettings().checkEvery;
    if (tr.replies % every !== 0) return;
    if (!(await groupRoundSettled(id))) return;   // the next character's reply will be the one checked
    if (tr.lastTick !== key) return;
    await judgeTrialStep(id, key);
}
async function judgeTrialStep(id, key) {
    const a = activeTrial();
    if (!a || trialJudging.has(key)) return;
    const myChat = getContext().chatId;
    const { tr } = a;
    const st = trialStepNow(tr);
    if (!st) return;
    trialJudging.add(key);
    renderTrialCard();
    try {
        const foes = st.foes.length ? ` Foes: ${st.foes.map(f => f.name).join(', ')}.` : '';
        const names = Object.keys(tr.party || {});
        const partyLine = names.length ? `Party members besides the player: ${names.map(n => `${n} (${tr.party[n].hp}/${tr.party[n].max} HP)`).join(', ')}. In "party" list only those whose health clearly changed in the latest reply, with a rough change from -40 (badly hurt) to +40 (healed); leave it empty otherwise.` : 'Leave "party" empty.';
        const sys = trialFill(trialPrompt('judgePrompt', TRIAL_JUDGE_DEFAULT), { KIND: st.kind, GOAL: st.goal, FOES: foes, PARTY: partyLine });
        const user = `Latest messages:\n${keepEnd(trialLatest(3), 3000)}`;   // the newest exchange is what decides a step
        const res = await callAIShaped(sys, user, raw => {
            const s = String(raw && (raw.status || raw.state || raw.result) || '').toLowerCase().trim();
            return ['going', 'done', 'left'].includes(s) ? { status: s, why: trialText(raw.why, 120), party: Array.isArray(raw.party) ? raw.party.slice(0, 10) : [] } : null;
        }, 'trial check', { model: trialModel(), maxTokens: 300 });
        if (!ownsChat(myChat) || !res) return;
        const now = activeTrial();
        if (!now || now.tr !== tr || tr.lastTick !== key) return;   // a newer reply, or the trial moved on
        trialPartyChange(tr, res.party);
        if (trialPartyFallen(tr)) { fallTrial(); return; }
        if (res.status === 'done') advanceTrial(res.why, id);
        else if (res.status === 'left') { toastr.info(t('tr_left_seen')); pauseTrial(true); }
    } catch (e) {
        console.warn('[RPG Map] trial check', e);
    } finally {
        trialJudging.delete(key);
        renderTrialCard();
    }
}

/* The Vitals tracker took the foes down after the reply was already looked at (its own scan runs at the
   same time) or a skill finished them: the fight step ends now, not one reply later. */
window.addEventListener('rpg:vitals-enemies', ev => {
    try {
        const mid = ev && ev.detail && Number.isFinite(Number(ev.detail.messageId)) ? Number(ev.detail.messageId) : null;
        const a = activeTrial();
        if (!a) return;
        const st = trialStepNow(a.tr);
        const live = trialFoesIn(a.tr);
        if (st && st.foes.length && a.tr.foeIds.length && live && live.every(e => e.hp <= 0)) advanceTrial(t('tr_foes_down'), mid);
        else { updateTrialInjection(); renderTrialCard(); }
    } catch (e) { console.warn('[RPG Map] trial foes', e); }
});

/* ---------- the line for the story model ---------- */
function updateTrialInjection() {
    let text = '';
    const a = trialsOn() ? activeTrial() : null;
    if (a) {
        const { tr } = a;
        const st = trialStepNow(tr);
        if (st) {
            const ts = trialSettings();
            let foesLine = '';
            if (st.foes.length) {
                const live = trialFoesIn(tr);
                const list = live ? live.map(e => `${e.name} ${e.hp}/${e.max} HP`) : st.foes.map(f => `${f.name} ${f.hp} HP`);
                if (list.length) foesLine = ` Foes: ${list.join(', ')}.`;
            }
            const pn = Object.keys(tr.party || {});
            if (pn.length) foesLine += ` Party: ${pn.map(n => tr.party[n].hp > 0 ? `${n} ${tr.party[n].hp}/${tr.party[n].max} HP` : `${n} is down (cannot act until someone heals them)`).join(', ')}.`;
            text = '\n' + trialFill(trialPrompt('rule', TRIAL_RULE_DEFAULT), {
                TITLE: tr.plan.title, N: tr.step + 1, M: tr.plan.steps.length, KIND: st.kind, GOAL: st.goal, FOES_LINE: foesLine
            });
            if (tr.genre === 'tower') {
                const fl = TRIAL_TOWER_FLOOR.replace('{FLOOR}', tr.floor), q = `"${tr.plan.title}"`;
                text = text.includes(q) ? text.replace(q, `${q} ${fl}`) : text.replace(/^\n/, `\n${fl} `);
            }
            if (tr.replies >= ts.longAfter) text += TRIAL_LONG_LINE;
            text += '\n';
        }
    }
    try { setExtensionPrompt(TRIAL_KEY, text, 1, trialSettings().depth, false, extension_prompt_roles.SYSTEM); } catch (e) { }
}

/* ---------- picking rooms (at map creation, or by hand from the card) ---------- */
async function pickTrialRooms(silent) {
    if (!trialsOn()) return 0;
    const problem = apiProblem();
    if (problem) { if (!silent) toastr.error(problem); return 0; }
    const myChat = getContext().chatId;
    const mid = activeMapId();
    const rooms = allRooms().filter(r => r.map === mid);
    if (!rooms.length) { if (!silent) toastr.info(t('tr_no_rooms')); return 0; }
    const ts = trialSettings();
    const sys = trialFill(trialPrompt('pickPrompt', TRIAL_PICK_DEFAULT), {
        N: ts.maxPick, GENRES: TRIAL_GENRES.map(g => g.id).join(', '), ROOMS: roomsText(rooms, 3000)
    });
    const world = await trialWorld();
    const user = world || 'Story world: not given.';
    if (!silent) toastr.info(t('tr_picking'));
    try {
        const list = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && raw.trials);
            if (!Array.isArray(arr)) return null;
            return arr.filter(x => x && typeof x.room === 'string').slice(0, 10);
        }, 'trial pick', { model: trialModel() });
        if (!ownsChat(myChat) || !list) { if (!list && !silent) toastr.error(t('tr_pick_fail')); return 0; }
        let n = 0;
        for (const x of list.slice(0, ts.maxPick)) {
            const want = nameKey(x.room);
            const r = rooms.find(rr => nameKey(rr.room) === want) || rooms.find(rr => nameKey(rr.room).includes(want) || want.includes(nameKey(rr.room)));
            if (!r || r.sub.trial) continue;
            const genre = TRIAL_GENRES.some(g => g.id === String(x.genre || '').toLowerCase()) ? String(x.genre).toLowerCase() : 'fantasy';
            r.sub.trial = normalizeTrial({ genre, tier: x.tier });
            n++;
        }
        saveMapState();
        renderMapTree();
        renderTrialList();
        if (!silent || n) toastr.success(t('tr_picked', { n }));
        return n;
    } catch (e) {
        console.warn('[RPG Map] trial pick', e);
        if (!silent) toastr.error(`${t('tr_pick_fail')} — ${describeAiError(e)}`);
        return 0;
    }
}

/* ---------- the room panel ---------- */
function trialTierPips(n) { return `<span class="rpg-trial-tier" aria-label="${escapeHtml(t('tr_tier'))} ${n}/5">${'◆'.repeat(n)}<i>${'◆'.repeat(5 - n)}</i></span>`; }
function trialGenreOptions(cur) { return TRIAL_GENRES.map(g => `<option value="${g.id}" ${g.id === cur ? 'selected' : ''}>${g.icon} ${escapeHtml(trialGenreLabel(g.id))}</option>`).join(''); }
function trialTierOptions(cur) { return [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${n === cur ? 'selected' : ''}>${n}</option>`).join(''); }
function trialRoomHtml(sub) {
    if (!trialsOn() || !sub || sub.locked) return '';
    const tr = trialOf(sub);
    if (!tr) {
        return `<div class="rpg-trial-room none">
            <button class="rpg-trial-make" type="button"><i class="fa-solid fa-dungeon"></i> ${escapeHtml(t('tr_make'))}</button>
        </div>`;
    }
    const g = trialGenre(tr.genre);
    const act = activeTrial();
    const running = act && act.sub === sub;
    const progress = tr.plan ? `${tr.step}/${tr.plan.steps.length}` : '';
    let status = t('tr_st_new');
    if (running) status = t('tr_st_running', { n: tr.step + 1, m: tr.plan.steps.length });
    else if (tr.genre === 'tower') status = t('tr_st_floor', { n: tr.floor, best: tr.best });
    else if (tr.state === 'done') status = t('tr_st_done', { n: tr.cleared });
    else if (tr.plan && tr.step > 0) status = t('tr_st_paused', { p: progress });
    const startLabel = running ? t('tr_open_card') : (tr.genre === 'tower' ? t('tr_climb', { n: tr.floor }) : (tr.plan && tr.step > 0 ? t('tr_continue') : (tr.state === 'done' ? t('tr_again') : t('tr_start'))));
    return `<div class="rpg-trial-room${running ? ' running' : ''}">
        <div class="rpg-trial-room-head">
            <span class="rpg-trial-icon" aria-hidden="true">${g.icon}</span>
            <span class="rpg-trial-room-name">${escapeHtml(t('tr_room_title'))} · ${escapeHtml(trialGenreLabel(tr.genre))}</span>
            ${trialTierPips(tr.genre === 'tower' ? Math.min(5, 1 + Math.floor((tr.floor - 1) / 3)) : tr.tier)}
        </div>
        ${tr.plan && tr.plan.title ? `<div class="rpg-trial-room-title">«${escapeHtml(tr.plan.title)}»</div>` : ''}
        <div class="rpg-trial-room-status">${escapeHtml(status)}</div>
        <div class="rpg-trial-room-acts">
            <button class="rpg-trial-start" type="button" ${trialBusy ? 'disabled' : ''}><i class="fa-solid ${running ? 'fa-scroll' : 'fa-play'}"></i> ${escapeHtml(startLabel)}</button>
            <button class="rpg-trial-edit rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_edit'))}" aria-label="${escapeHtml(t('tr_edit'))}"><i class="fa-solid fa-sliders"></i></button>
            ${!running && tr.plan ? `<button class="rpg-trial-reroll rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_reroll'))}" aria-label="${escapeHtml(t('tr_reroll'))}"><i class="fa-solid fa-rotate"></i></button>` : ''}
            ${!running && tr.genre === 'tower' && (tr.floor > 1 || tr.best) ? `<button class="rpg-trial-reset rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_tower_reset'))}" aria-label="${escapeHtml(t('tr_tower_reset'))}"><i class="fa-solid fa-backward-fast"></i></button>` : ''}
            ${!running ? `<button class="rpg-trial-del rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_remove'))}" aria-label="${escapeHtml(t('tr_remove'))}"><i class="fa-solid fa-trash"></i></button>` : ''}
        </div>
        <div class="rpg-trial-editor" hidden>
            <label>${escapeHtml(t('tr_genre'))} <select class="rpg-trial-genre text_pole">${trialGenreOptions(tr.genre)}</select></label>
            <label>${escapeHtml(t('tr_tier'))} <select class="rpg-trial-tier-sel text_pole">${trialTierOptions(tr.tier)}</select></label>
            <div class="rpg-trial-gnote">${escapeHtml(t('tr_gd_' + tr.genre))}</div>
            <small>${escapeHtml(t('tr_edit_note'))}</small>
        </div>
    </div>`;
}
function bindTrialRoom(sub, blockIndex, locName, blockName) {
    const box = $('#rpg-map-info-content .rpg-trial-room');
    if (!box.length) return;
    const again = () => selectSublocation(sub, blockIndex, locName, blockName);
    trialStage.redraw = again;
    box.find('.rpg-trial-make').on('click', () => {
        sub.trial = normalizeTrial({ genre: 'fantasy', tier: 2 });
        saveMapState(); renderMapTree(); renderTrialList(); again();
        setTimeout(() => $('#rpg-map-info-content .rpg-trial-editor').prop('hidden', false), 0);
    });
    box.find('.rpg-trial-start').on('click', async () => {
        const a = activeTrial();
        if (a && a.sub === sub) { $('#rpg-map-modal').removeClass('visible'); renderTrialCard(true); return; }
        await startTrial(sub, blockIndex);
        if (ownsChat(getContext().chatId) && $('#rpg-map-modal').hasClass('visible')) again();
    });
    box.find('.rpg-trial-edit').on('click', () => { const ed = box.find('.rpg-trial-editor'); ed.prop('hidden', !ed.prop('hidden')); });
    box.find('.rpg-trial-genre').on('change', function () {
        const tr = trialOf(sub); if (!tr) return;
        if (tr.genre !== this.value) { tr.genre = this.value; tr.plan = null; tr.begun = false; tr.step = 0; tr.state = 'idle'; }
        saveMapState(); renderMapTree(); renderTrialList(); again();
        setTimeout(() => $('#rpg-map-info-content .rpg-trial-editor').prop('hidden', false), 0);
    });
    box.find('.rpg-trial-tier-sel').on('change', function () {
        const tr = trialOf(sub); if (!tr) return;
        tr.tier = trialClamp(this.value, 1, 5, 2); tr.plan = null; tr.begun = false; tr.step = 0; if (tr.state === 'done') tr.state = 'idle';
        saveMapState(); renderTrialList(); again();
        setTimeout(() => $('#rpg-map-info-content .rpg-trial-editor').prop('hidden', false), 0);
    });
    box.find('.rpg-trial-reroll').on('click', () => {
        if (!confirm(t('tr_reroll_q'))) return;
        const tr = trialOf(sub); if (!tr) return;
        tr.plan = null; tr.begun = false; tr.step = 0; tr.replies = 0; tr.state = 'idle';
        saveMapState(); renderTrialList(); again();
    });
    box.find('.rpg-trial-reset').on('click', () => {
        if (!confirm(t('tr_tower_reset_q'))) return;
        const tr = trialOf(sub); if (!tr) return;
        tr.floor = 1; tr.plan = null; tr.begun = false; tr.step = 0; tr.state = 'idle';
        saveMapState(); renderTrialList(); again();
    });
    box.find('.rpg-trial-del').on('click', () => {
        if (!confirm(t('tr_remove_q', { name: sub.name }))) return;
        delete sub.trial;
        saveMapState(); renderMapTree(); renderTrialList(); again();
    });
}

/* ---------- the card over the chat ---------- */
function trialCollapsed() { return !!mapState.trialFold; }
function renderTrialCard(open) {
    let el = document.getElementById('rpg-trial');
    const a = trialsOn() ? activeTrial() : null;
    if (!a && !trialBusy) { if (el) { el.classList.remove('show'); setTimeout(() => { const n = document.getElementById('rpg-trial'); if (n && !n.classList.contains('show')) n.remove(); }, 320); } return; }
    let fresh = !!open;
    if (!el) {
        fresh = true;
        el = document.createElement('div');
        el.id = 'rpg-trial';
        el.setAttribute('role', 'region');
        document.body.appendChild(el);
        el.addEventListener('click', onTrialCardClick);
        trialCardDrag(el);
    }
    if (open) mapState.trialFold = false;
    if (!a) {
        el.className = 'rpg-trial show wait';
        el.innerHTML = `<div class="rpg-trial-wait"><i class="fa-solid fa-feather-pointed fa-beat-fade"></i> <span>${escapeHtml(trialStage.now || t('tr_building'))}</span></div>`;
        el.__html = '';
        return;
    }
    const { tr, sub } = a;
    const g = trialGenre(tr.genre);
    const st = trialStepNow(tr);
    const n = tr.plan.steps.length;
    const live = trialFoesIn(tr);
    const foes = st.foes.length ? (live || st.foes.map(f => ({ name: f.name, hp: f.hp, max: f.hp }))) : [];
    const judging = [...trialJudging].length > 0;
    const long = tr.replies >= trialSettings().longAfter;
    el.setAttribute('aria-label', t('tr_card_label'));
    if (fresh) { clearTimeout(renderTrialCard.freshT); renderTrialCard.freshT = setTimeout(() => { const n = document.getElementById('rpg-trial'); if (n) n.classList.remove('fresh'); }, 1400); }
    const keepFresh = fresh || el.classList.contains('fresh');
    const cls = `rpg-trial show g-${g.id}${trialCollapsed() ? ' fold' : ''}${keepFresh ? ' fresh' : ''}${el.classList.contains('dragging') ? ' dragging' : ''}`;
    if (el.className !== cls) el.className = cls;
    const pips = tr.plan.steps.map((s, i) => `<span class="rpg-trial-pip${i < tr.step ? ' done' : i === tr.step ? ' now' : ''}" title="${escapeHtml(t('tr_k_' + s.kind))}">${TRIAL_KIND_ICON[s.kind]}</span>`).join('');
    const html = `
        <div class="rpg-trial-head">
            <span class="rpg-trial-seal" aria-hidden="true">${g.icon}</span>
            <div class="rpg-trial-titles">
                <div class="rpg-trial-kicker">${escapeHtml(trialGenreLabel(tr.genre))}${tr.genre === 'tower' ? ` · ${escapeHtml(t('tr_floor', { n: tr.floor }))}` : ''} · ${escapeHtml(sub.name)}</div>
                <div class="rpg-trial-title">${escapeHtml(tr.plan.title)}</div>
            </div>
            <button class="rpg-trial-fold" type="button" data-act="fold" title="${escapeHtml(trialCollapsed() ? t('tr_unfold') : t('tr_fold'))}" aria-label="${escapeHtml(trialCollapsed() ? t('tr_unfold') : t('tr_fold'))}" aria-expanded="${trialCollapsed() ? 'false' : 'true'}"><i class="fa-solid ${trialCollapsed() ? 'fa-chevron-down' : 'fa-chevron-up'}"></i></button>
        </div>
        <div class="rpg-trial-pips" aria-label="${escapeHtml(t('tr_step_of', { n: tr.step + 1, m: n }))}">${pips}</div>
        <div class="rpg-trial-body">
            ${tr.step === 0 && tr.plan.intro && tr.replies === 0 ? `<div class="rpg-trial-intro">${escapeHtml(tr.plan.intro)}</div>` : ''}
            <div class="rpg-trial-step"><span class="rpg-trial-stamp">${escapeHtml(t('tr_step_of', { n: tr.step + 1, m: n }))} · ${escapeHtml(t('tr_k_' + st.kind))}</span>
                <div class="rpg-trial-goal">${escapeHtml(st.goal)}</div></div>
            ${st.hint ? `<div class="rpg-trial-hint"><i class="fa-solid fa-quote-left" aria-hidden="true"></i> ${escapeHtml(st.hint)}${tr.plan.voice ? `<span class="rpg-trial-voice">— ${escapeHtml(tr.plan.voice)}</span>` : ''}</div>` : ''}
            ${foes.length ? `<div class="rpg-trial-foes">${foes.map(f => {
                const pct = f.max ? Math.max(0, Math.min(100, Math.round(f.hp / f.max * 100))) : 100;
                return `<div class="rpg-trial-foe"><span>${escapeHtml(f.name)}</span><span class="rpg-trial-hp"><i style="width:${pct}%"></i></span><b>${f.hp}</b></div>`;
            }).join('')}${live ? '' : `<small class="rpg-trial-foes-note">${escapeHtml(t('tr_foes_note'))}</small>`}</div>` : ''}
            ${Object.keys(tr.party || {}).length ? `<div class="rpg-trial-party">${Object.keys(tr.party).map(n => { const m = tr.party[n]; const pct = Math.round(m.hp / m.max * 100); return `<div class="rpg-trial-pm${m.hp <= 0 ? ' down' : ''}"><span>${escapeHtml(n)}</span><span class="rpg-trial-hp ally"><i style="width:${pct}%"></i></span><b>${m.hp <= 0 ? '✝' : m.hp}</b></div>`; }).join('')}</div>` : ''}
            <div class="rpg-trial-meta">${judging ? `<i class="fa-solid fa-feather-pointed fa-beat-fade"></i> ${escapeHtml(t('tr_checking'))}` : escapeHtml(t('tr_replies', { n: tr.replies }))}${long ? ` · <span class="rpg-trial-long">${escapeHtml(t('tr_long'))}</span>` : ''}</div>
            <div class="rpg-trial-auto">${escapeHtml(t('tr_auto'))}</div>
            <div class="rpg-trial-acts">
                <button type="button" class="rpg-trial-btn main" data-act="done"><i class="fa-solid fa-check"></i> ${escapeHtml(t('tr_btn_done'))}</button>
                <button type="button" class="rpg-trial-btn ico" data-act="back" ${tr.step > 0 ? '' : 'disabled'} title="${escapeHtml(t('tr_btn_back'))}" aria-label="${escapeHtml(t('tr_btn_back'))}"><i class="fa-solid fa-rotate-left"></i></button>
                <button type="button" class="rpg-trial-btn ico" data-act="retreat" title="${escapeHtml(t('tr_btn_retreat'))}" aria-label="${escapeHtml(t('tr_btn_retreat'))}"><i class="fa-solid fa-person-walking-arrow-loop-left"></i></button>
                <button type="button" class="rpg-trial-btn stop ico" data-act="stop" title="${escapeHtml(t('tr_btn_stop_t'))}" aria-label="${escapeHtml(t('tr_btn_stop'))}"><i class="fa-solid fa-stop"></i></button>
            </div>
        </div>`;
    if (el.__html !== html) { el.innerHTML = html; el.__html = html; }   // the same card is not redrawn
}
/* the card is carried by its head, like the other papers; where it was put is kept on this device */
const TRIAL_POS_KEY = 'rpg_map_trial_pos';
function trialCardPlace(el) {
    let pos = null;
    try { pos = JSON.parse(localStorage.getItem(TRIAL_POS_KEY) || 'null'); } catch (e) { pos = null; }
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
    const w = el.offsetWidth || 260;
    el.style.left = Math.max(4, Math.min(innerWidth - Math.min(w, innerWidth - 8) - 4, pos.x)) + 'px';
    el.style.top = Math.max(4, Math.min(innerHeight - 60, pos.y)) + 'px';
    el.style.right = 'auto';
}
function trialCardDrag(el) {
    requestAnimationFrame(() => trialCardPlace(el));
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.target.closest('.rpg-trial-head') || e.target.closest('button')) return;
        e.preventDefault();                                   // no text is picked up and carried instead of the card
        try { window.getSelection().removeAllRanges(); } catch (er) { }
        try { el.setPointerCapture(e.pointerId); } catch (er) { }
        const r = el.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY;
        let moved = false;
        const move = ev => {
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < 4) return;
            moved = true; el.classList.add('dragging');
            el.style.left = Math.max(4 - r.width + 60, Math.min(innerWidth - 60, r.left + dx)) + 'px';
            el.style.top = Math.max(4, Math.min(innerHeight - 40, r.top + dy)) + 'px';
            el.style.right = 'auto';
        };
        const up = () => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
            el.classList.remove('dragging');
            if (moved) { const b = el.getBoundingClientRect(); try { localStorage.setItem(TRIAL_POS_KEY, JSON.stringify({ x: Math.round(b.left), y: Math.round(b.top) })); } catch (er) { } }
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
}
function onTrialCardClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'fold') { mapState.trialFold = !trialCollapsed(); saveMapState(); renderTrialCard(); return; }
    if (act === 'done') advanceTrial('', null);
    else if (act === 'back') trialStepBack();
    else if (act === 'retreat') pauseTrial(false);
    else if (act === 'stop') { if (confirm(t('tr_stop_q'))) stopTrial(); }
}

/* ---------- the end: a dispatch with the rewards ---------- */
function closeTrialEnd() {
    const el = document.getElementById('rpg-trial-end');
    if (!el) return;
    el.classList.remove('show');
    document.removeEventListener('keydown', trialEndKey, true);
    setTimeout(() => el.remove(), 300);
}
// Escape takes what is chosen, like the main button: the loot is never lost by a stray key
function trialEndKey(e) { if (e.key === 'Escape') { const el = document.getElementById('rpg-trial-end'); if (!el) return; e.stopPropagation(); takeTrialLoot(false); } }
const TRIAL_REWARD_ICON = { item: '🎁', gold: '🪙', xp: '✨', skill: '🌿', key: '🗝️', secret: '📜' };
// on the end letter the same rewards are line icons in the letter's palette
const TRIAL_REWARD_FA = { item: 'fa-gift', gold: 'fa-coins', xp: 'fa-star', skill: 'fa-seedling', key: 'fa-key', secret: 'fa-scroll' };
// where a reward will go, said before it is taken
function trialRewardNote(r) {
    if (r.type === 'gold') return trialInv() ? t('tr_r_inv') : t('tr_r_trophy');
    if (r.type === 'xp') return t('tr_r_xp_n', { n: r.amount });
    if (r.type === 'skill') return t('tr_r_skill', { n: Math.max(1, Math.min(2, r.amount)) });
    if (r.type === 'key') return t('tr_r_key_n');
    if (r.type === 'secret') return trialDiary() ? t('tr_r_diary') : t('tr_r_trophy');
    return trialInv() ? t('tr_r_inv') : t('tr_r_trophy');
}
function trialRewardLabel(r) { return r.type === 'gold' ? `${r.name} ×${r.amount}` : r.name; }
/* The rewards wait in the chat until they are taken: a reload, a chat switch or a closed window
   does not lose them. Each is a tag that can be left behind. */
function showTrialEnd() {
    const loot = mapState && mapState.trialLoot;
    const old = document.getElementById('rpg-trial-end');
    if (old) old.remove();
    if (!loot || !Array.isArray(loot.rewards)) return;
    const el = document.createElement('div');
    el.id = 'rpg-trial-end';
    el.className = 'rpg-trial-end';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', t('tr_end_title'));
    const tower = loot.floor > 0;
    const rewards = loot.rewards.filter(r => (r.type !== 'xp' || trialVitals()) && (r.type !== 'skill' || trialSkills()));
    el.innerHTML = `
        <div class="rpg-trial-pack" title="${escapeHtml(t('tr_drag'))}">
        <div class="rpg-trial-env" aria-hidden="true"></div>
        <svg class="rpg-trial-end-seal" viewBox="0 0 70 96" aria-hidden="true"><path d="M26 52 L20 92 L30 80 L35 92 L40 80 L50 92 L44 52 Z" fill="#8a1f15"/><circle cx="35" cy="34" r="30" fill="none" stroke="#7a1a12" stroke-width="7" stroke-dasharray="2.5 4.5"/><circle cx="35" cy="34" r="27" fill="#a82a1e"/><circle cx="35" cy="34" r="27" fill="none" stroke="#6f160d" stroke-width="2"/><circle cx="35" cy="34" r="19" fill="none" stroke="#cf5142" stroke-width="1.5" opacity=".7"/><path d="M35 18 l4.6 9.6 10.4 1.3 -7.7 7.2 2 10.3 -9.3-5.1 -9.3 5.1 2-10.3 -7.7-7.2 10.4-1.3Z" fill="#f0d9a0"/></svg>
        <div class="rpg-trial-letter">
            <div class="rpg-trial-end-badge">${escapeHtml(tower ? t('tr_end_floor', { n: loot.floor }) : t('tr_end_badge'))}</div>
            <h3 class="rpg-trial-end-title"><span>${escapeHtml(loot.title)}</span></h3>
            <div class="rpg-trial-end-room">${escapeHtml(loot.room)}</div>
            ${rewards.length ? `<div class="rpg-trial-end-hint">${escapeHtml(t('tr_end_pick'))}</div>` : ''}
            <div class="rpg-trial-end-list">${rewards.length ? rewards.map((r, i) => `<button type="button" class="rpg-trial-end-item on" data-loot="${loot.rewards.indexOf(r)}" aria-pressed="true">
                <span class="rpg-trial-end-ic" aria-hidden="true"><i class="fa-solid ${TRIAL_REWARD_FA[r.type] || 'fa-gift'}"></i></span><b>${escapeHtml(trialRewardLabel(r))}</b>
                <small>${escapeHtml(trialRewardNote(r))}</small>${r.desc ? `<em>${escapeHtml(r.desc)}</em>` : ''}
                <i class="rpg-trial-end-tick" aria-hidden="true"></i></button>`).join('') : `<div class="rpg-trial-end-none">${escapeHtml(t('tr_end_none'))}</div>`}</div>
            <div class="rpg-trial-end-acts">
                ${tower ? `<button type="button" class="rpg-trial-btn main" data-end="next"><i class="fa-solid fa-stairs"></i> ${escapeHtml(t('tr_next_floor', { n: loot.floor + 1 }))}</button>` : ''}
                <button type="button" class="rpg-trial-btn${tower ? '' : ' main'}" data-end="close"><i class="fa-solid ${tower ? 'fa-door-open' : 'fa-box-open'}" aria-hidden="true"></i> <span>${escapeHtml(tower ? t('tr_leave_tower') : t('tr_end_ok'))}</span></button>
            </div>
        </div>
        </div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    document.addEventListener('keydown', trialEndKey, true);
    const count = () => {
        const n = el.querySelectorAll('.rpg-trial-end-item.on').length;
        const main = el.querySelector('[data-end="close"]');
        if (main && !tower) main.querySelector('span').textContent = rewards.length && !n ? t('tr_end_none_take') : t('tr_end_ok');
    };
    el.addEventListener('click', ev => {
        const item = ev.target.closest('.rpg-trial-end-item');
        if (item) {
            if (el.dataset.moved === '1') return;
            const on = !item.classList.contains('on');
            item.classList.toggle('on', on);
            item.setAttribute('aria-pressed', on ? 'true' : 'false');
            count();
            return;
        }
        const b = ev.target.closest('[data-end]');
        if (b) takeTrialLoot(b.dataset.end === 'next');
    });
    trialEndDraggable(el.querySelector('.rpg-trial-pack'));   // the letter, its envelope and seal move together
    const first = el.querySelector('[data-end]');
    if (first) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { } }, 350);
}
function takeTrialLoot(next) {
    const el = document.getElementById('rpg-trial-end');
    const loot = mapState && mapState.trialLoot;
    if (!loot) { closeTrialEnd(); return; }
    const chosen = el ? [...el.querySelectorAll('.rpg-trial-end-item.on')].map(x => loot.rewards[Number(x.dataset.loot)]).filter(Boolean) : loot.rewards.slice();
    const hit = findRoom(loot.ref);
    const sub = hit ? hit.sub : null;
    const got = giveTrialRewards(sub || { name: loot.room }, { title: loot.title, rewards: chosen.map(r => trialCapReward(r, loot.tier)) });
    mapState.trialLoot = null;
    saveMapState();
    renderTrialList();
    if (got.length) toastr.success(got.map(g => g.text).join(', '), t('tr_end_taken'));
    closeTrialEnd();
    if (next && sub) {
        const r = roomRef(sub);
        const blocks = (mapById(r && r.map) || {}).blocks || [];
        const bi = blocks.findIndex(bl => (bl.name || '') === (r && r.block));
        startTrial(sub, bi >= 0 ? bi : mapState.activeBlockIndex);
    }
}
// the letter is carried by hand, like the other papers; a tap on a reward still picks it
function trialEndDraggable(box) {
    if (!box) return;
    box.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('[data-end]')) return;
        const wrap = box.parentElement;
        const r = box.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY, ox = r.left, oy = r.top;
        let moved = false;
        wrap.dataset.moved = '';
        const move = ev => {
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < 6) return;
            if (!moved) { moved = true; box.classList.add('dragging'); try { box.setPointerCapture(e.pointerId); } catch (er) { } }
            const x = Math.max(8 - r.width + 60, Math.min(innerWidth - 60, ox + dx));
            const y = Math.max(8, Math.min(innerHeight - 50, oy + dy));
            box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.margin = '0';
        };
        const up = () => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
            box.classList.remove('dragging');
            if (moved) { wrap.dataset.moved = '1'; setTimeout(() => { wrap.dataset.moved = ''; }, 0); }
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
}

/* ---------- the settings list: this chat's trials and trophies ---------- */
function renderTrialList() {
    const box = document.getElementById('rpg-tr-list');
    if (!box) return;
    if (!getContext().chatId) { box.innerHTML = `<small>${escapeHtml(t('tr_list_nochat'))}</small>`; return; }
    const rooms = allRooms().filter(r => r.sub.trial && trialOf(r.sub));
    const trophies = trophyList();
    box.innerHTML = `
        <div class="rpg-tr-sub">${escapeHtml(t('tr_list_rooms'))}</div>
        ${rooms.length ? rooms.map((r, i) => {
            const tr = r.sub.trial;
            return `<div class="rpg-tr-row"><span>${trialGenre(tr.genre).icon} ${escapeHtml(r.room)}${multiMap() ? ` <i>· ${escapeHtml(r.mapName)}</i>` : ''}</span><span class="rpg-tr-row-meta">${escapeHtml(trialGenreLabel(tr.genre))} · ${tr.genre === 'tower' ? escapeHtml(t('tr_floor', { n: tr.floor })) : tr.tier + '/5'}${tr.state === 'done' ? ' ✓' : tr.state === 'active' ? ' ▶' : ''}</span>
                <button type="button" class="rpg-tr-x" data-room="${i}" title="${escapeHtml(t('tr_remove'))}" aria-label="${escapeHtml(t('tr_remove'))}"><i class="fa-solid fa-xmark"></i></button></div>`;
        }).join('') : `<small>${escapeHtml(t('tr_list_empty'))}</small>`}
        <div class="rpg-tr-sub">${escapeHtml(t('tr_trophies'))}</div>
        ${trophies.length ? trophies.map(x => `<div class="rpg-tr-row"><span>🏆 ${escapeHtml(x.name)}</span><span class="rpg-tr-row-meta" title="${escapeHtml(x.desc)}">${escapeHtml(x.from)}</span>
            <button type="button" class="rpg-tr-x" data-trophy="${escapeHtml(x.id)}" title="${escapeHtml(t('tr_trophy_del'))}" aria-label="${escapeHtml(t('tr_trophy_del'))}"><i class="fa-solid fa-xmark"></i></button></div>`).join('') : `<small>${escapeHtml(t('tr_trophies_empty'))}</small>`}`;
    box.querySelectorAll('[data-room]').forEach(b => b.addEventListener('click', () => {
        const r = rooms[Number(b.dataset.room)];
        if (!r || !confirm(t('tr_remove_q', { name: r.room }))) return;
        const a = activeTrial();
        if (a && a.sub === r.sub) stopTrial();
        delete r.sub.trial;
        saveMapState(); renderMapTree(); renderTrialList();
    }));
    box.querySelectorAll('[data-trophy]').forEach(b => b.addEventListener('click', () => {
        mapState.trophies = trophyList().filter(x => x.id !== b.dataset.trophy);
        saveMapState(); renderTrialList();
    }));
}

/* the chat changed / the page came back: the running trial picks up where it was */
function resumeTrialForChat() {
    closeTrialEnd();
    const a = trialsOn() ? activeTrial() : null;
    if (!a && mapState && mapState.trialAt) { mapState.trialAt = null; }
    trialHold(!!a);
    updateTrialInjection();
    renderTrialCard();
    renderTrialList();
    // rewards not taken yet: the letter comes back
    if (mapState && mapState.trialLoot) { mapState.trialLoot = normalizeTrialLoot(mapState.trialLoot); if (mapState.trialLoot) showTrialEnd(); }
}
function normalizeTrialLoot(l) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
    const plan = normalizeTrialPlan({ title: l.title, steps: [{ kind: 'obstacle', goal: '-' }], rewards: l.rewards });
    if (!plan) return null;
    const ref = l.ref && typeof l.ref === 'object' ? { room: String(l.ref.room || ''), loc: String(l.ref.loc || ''), block: String(l.ref.block || ''), map: String(l.ref.map || '') } : null;
    const tier = trialClamp(l.tier, 1, 5, 5);
    return { ref, room: trialText(l.room, 100), title: plan.title, rewards: plan.rewards.map(r => trialCapReward(r, tier)), floor: trialClamp(l.floor, 0, 9999, 0), tier };
}

/* A swipe (or a delete) of the reply that ended a step takes that step back: the reply that won it
   is gone, so is the win. The grey mark lived in that variant and goes with it. */
function trialStepUndo(id, gone) {
    const a = activeTrial();
    if (!a) return;
    const { tr } = a;
    const e = tr.endedBy;
    if (!e || e.id !== id || tr.step !== e.step + 1) return;
    const m = (getContext().chat || [])[id];
    if (!gone && m && m.extra && Array.isArray(m.extra.rpg_map_trial_note) && m.extra.rpg_map_trial_note.length) return;   // swiped back to the winning variant
    trialDropFoes(tr);
    tr.step = e.step; tr.replies = 0; tr.lastTick = ''; tr.endedBy = null;
    trialAddFoes(tr);
    saveMapState(); updateTrialInjection(); renderTrialCard();
    toastr.info(t('tr_step_undone', { n: tr.step + 1 }));
}
try {
    eventSource.on(event_types.MESSAGE_SWIPED, id => { try { trialStepUndo(Number(id), false); } catch (e) { console.warn('[RPG Map] trial swipe', e); } });
    eventSource.on(event_types.MESSAGE_DELETED, len => { try { const a = activeTrial(); if (a && a.tr.endedBy && a.tr.endedBy.id >= Number(len)) trialStepUndo(a.tr.endedBy.id, true); } catch (e) { console.warn('[RPG Map] trial delete', e); } });
} catch (e) { }
/* A healing skill from RPG Vitals used on someone of the party heals them here. */
window.addEventListener('rpg:vitals-skill', ev => {
    try {
        const d = ev.detail || {};
        const a = activeTrial();
        if (!a || !d.target || !a.tr.party) return;
        const key = Object.keys(a.tr.party).find(k => k.toLowerCase() === String(d.target).toLowerCase());
        if (!key) return;
        if (d.kind === 'heal') trialPartyChange(a.tr, [{ name: key, change: Math.max(1, Number(d.amount) || 15) }]);
    } catch (e) { }
});
