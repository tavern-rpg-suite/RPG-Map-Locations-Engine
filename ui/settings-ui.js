import { AFTER_PROMPT_DEFAULT, BRIEF_PROMPT_DEFAULT, CHOICES_PROMPT_DEFAULT, CHRONICLE_PROMPT_DEFAULT, MUS_DEFAULT_PROMPT, ROOM_DESC_PROMPT_DEFAULT, ROUTINE_PROMPT_DEFAULT, SEASON_PROMPT_DEFAULT, TOD_PROMPT_DEFAULT, TRIAL_BUILD_DEFAULT, TRIAL_JUDGE_DEFAULT, WHERE_PROMPT_DEFAULT } from '../core/prompts.js';
import { escapeHtml } from '../core/utils.js';
import { activeTrial, defaultSettings, loadMapState, mapState, ohSettings, saveSettings, settings } from '../core/state.js';
import { LANGUAGES, t } from '../locales/i18n.js';
import { showRoute } from '../core/api.js';
import { ambPlayFor, ambSetVolumes, ambStop, ambUpdateBadge } from '../features/ambience.js';
import { MUS, ambAskBrief, ambSetProfile, ambToggleFromBadge, musAskBrief, musCompose, musDeleteCurrent, musReroll, musSaveCurrent, musSetMood, musStart, musStop, musUpdateBadge, musUsePiece } from '../features/music.js';
import { bindStyleUI, hubImg, seasonMode, styleSettingsHtml } from '../features/images.js';
import { BG, applyRoomBackground, clearOverlayBg, sceneSettings, syncBgLife } from '../features/backdrop.js';
import { OH_PRESETS, ohPrompt, setWhereSince, updateOverheardInjection } from '../features/overhear.js';
import { hideDigest, hideVisit, hideVoices, refreshFaces, renderWhereView, updateWhereaboutsInjection } from '../features/world.js';
import { ROOM_DESC_STYLES, chooseDescStyle, descStyleId, descStyleOptions, generateMapFromLore } from '../features/map-gen.js';
import { EXPLORE_RULE_DEFAULT, decorateAllChoices, updateContextInjection, updateSoloBar } from '../features/travel.js';
import { TRIAL_PICK_DEFAULT, TRIAL_RULE_DEFAULT, pickTrialRooms, renderTrialCard, renderTrialList, trialHold, updateTrialInjection } from '../features/trials.js';
import { hideSceneSync } from '../features/scene-sync.js';
import { exportMap, exportMapFull, importMap, renderMapTree, renderMapUI } from './map-ui.js';
import { closeOpenPick, enhanceSelects, syncPick } from './picks.js';

export function buildSettingsHtml() {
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
                ${LANGUAGES.map(l => `<option value="${escapeHtml(l.code)}">${escapeHtml(l.label)}</option>`).join('')}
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
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-guestsleave"> ${t('oh_guestsleave')}</label>
            <label class="checkbox_label"><input type="checkbox" id="rpg-oh-memoir"> ${t('oh_memoir')}</label>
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

export function frameSettings(root) {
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


export function mountSettings() {
    closeOpenPick();
    const existing = document.querySelector('.rpg-map-settings');
    const wasOpen = !!(existing && $('#rpg-map-drawer-content').is(':visible'));
    const wrapper = document.createElement('div');
    wrapper.innerHTML = buildSettingsHtml().trim();
    const nextRoot = wrapper.firstElementChild;
    if (existing) existing.replaceWith(nextRoot);
    else $('#extensions_settings').append(nextRoot);
    frameSettings(nextRoot);
    if (wasOpen) {
        $('#rpg-map-drawer-content').show();
        $(nextRoot).find('.rpg-map-toggle .inline-drawer-icon').removeClass('down').addClass('up');
    }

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
        ambSetVolumes();
    }).on('change', function () {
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
        if (MUS.gain && MUS.ctx) MUS.gain.gain.setTargetAtTime(ambS().musicVol / 100, MUS.ctx.currentTime, 0.3);
    }).on('change', function () {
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
    $('#rpg-map-dstyle-set').html(descStyleOptions(descStyleId())).on('change', function () { chooseDescStyle(this.value); syncPick(this); });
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
    const syncSizePreset = () => { const known = ['1024x576', '1280x720', '1700x900', '1920x1080']; $('#rpg-img-size-preset').val(known.includes(img.size) ? img.size : ''); syncPick(document.getElementById('rpg-img-size-preset')); };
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
    $('#rpg-oh-auto').prop('checked', !!oh.auto).on('change', function () { oh.auto = this.checked; setWhereSince(0); saveSettings(); });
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
    $('#rpg-oh-guestsleave').prop('checked', oh.guestsLeave !== false).on('change', function () { oh.guestsLeave = this.checked; saveSettings(); });
    $('#rpg-oh-memoir').prop('checked', oh.memoir !== false).on('change', function () { oh.memoir = this.checked; saveSettings(); updateWhereaboutsInjection(); });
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
    const ohShowPrompts = () => { $('#rpg-oh-dp').val(ohPrompt('door')); $('#rpg-oh-lp').val(ohPrompt('letter')); $('#rpg-oh-preset').val(oh.preset); syncPick(document.getElementById('rpg-oh-preset')); };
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
            oh[key] = this.value; saveSettings(); $('#rpg-oh-preset').val('custom'); syncPick(document.getElementById('rpg-oh-preset'));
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

    enhanceSelects(nextRoot);
}

// === DRAG & DROP REORDER (edit mode only, same level + same parent) ===
