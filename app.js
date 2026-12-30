const STORAGE_KEY = 'gully-scoreboard-v1';
const starterRules = [
  { id: 'one-tip', label: 'One tip, one hand out', sport: 'cricket' },
  { id: 'last-man', label: 'Last man batting', sport: 'cricket' },
  { id: 'wall-out', label: 'Deewar pe laga toh out', sport: 'cricket' },
  { id: 'golden-goal', label: 'Golden goal', sport: 'football' },
  { id: 'who-brings', label: 'Jo maarega wahi laayega', sport: 'any' }
];
const sportMeta = {
  cricket: { icon: '🏏', name: 'CRICKET' },
  football: { icon: '⚽', name: 'FOOTBALL' },
  badminton: { icon: '🏸', name: 'BADMINTON' }
};
const builtInStickers = [
  { id: 'shot', emoji: '💥', caption: 'Kya maara hai!' },
  { id: 'boundary', emoji: '🚀', caption: 'Gayi gend boundary paar!' },
  { id: 'butter', emoji: '🧈', caption: 'Haath mein makkhan laga hai kya?' },
  { id: 'cheating', emoji: '🧐', caption: 'Cheating hai bhai!' },
  { id: 'egg', emoji: '🥚', caption: 'Anda!' },
  { id: 'vasool', emoji: '🏆', caption: 'Paisa vasool match!' }
];
const harmlessForfeits = [
  'Buy chai for the gang',
  'Sing one line of a song',
  'Do a victory dance',
  'Walk like a robot',
  'Tell a terrible joke',
  'Give us five silly claps'
];

function freshState() {
  return {
    sport: 'cricket',
    setup: { overs: 6, wickets: 10, innings: 2, halves: 2, sets: 3, target: 21, minutes: 30 },
    teams: [
      { name: 'Gully Tigers', players: '', score: 0, wickets: 0, balls: 0, setsWon: 0 },
      { name: 'Street Kings', players: '', score: 0, wickets: 0, balls: 0, setsWon: 0 }
    ],
    activeTeam: 0,
    currentInnings: 1,
    events: [],
    undoStack: [],
    rules: starterRules.map(rule => ({ ...rule, enabled: false })),
    customRules: [],
    matchActive: false,
    muted: true,
    reducedMotion: false,
    voiceCommentary: false,
    customStickers: [],
    disputeOptions: 'Play it again, Opposite call, Coin decides, Let it go',
    tossingTeam: 0,
    tossCall: 'Heads',
    matchFinished: false,
    playerIndexes: [0, 0],
    playerStats: [],
    archive: [],
    mvpVotes: [],
    sillyAwards: { butterfingers: '', humanWall: '', arguments: '' },
    scheduledMatches: [],
    kittyItems: [],
    currentArchiveId: null,
    tableMonth: '',
    liveShareId: null
  };
}

function renderTossControls() {
  const caller = $('#toss-caller');
  caller.replaceChildren();
  state.teams.forEach((team, index) => {
    const captain = team.players.split(',').map(name => name.trim()).filter(Boolean)[0] || `${team.name} captain`;
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `${captain} · ${team.name}`;
    caller.append(option);
  });
  caller.value = String(state.tossingTeam);
  $('#toss-call').value = state.tossCall;
}

function getTeamPlayers(teamIndex) {
  const team = state.teams[teamIndex];
  const names = team.players.split(',').map(name => name.trim()).filter(Boolean);
  return [...new Set(names.length ? names : [`${team.name} player`])];
}

function renderPlayerSelectors() {
  const activeTeam = state.activeTeam;
  const fieldingTeam = 1 - activeTeam;
  const renderOptions = teamIndex => getTeamPlayers(teamIndex).map((name, index) =>
    `<option value="${index}">${escapeHtml(name)}</option>`).join('');
  $('#active-player').innerHTML = renderOptions(activeTeam);
  $('#fielding-player').innerHTML = renderOptions(fieldingTeam);
  $('#active-player').value = String(Math.min(state.playerIndexes[activeTeam] || 0, getTeamPlayers(activeTeam).length - 1));
  $('#fielding-player').value = String(Math.min(state.playerIndexes[fieldingTeam] || 0, getTeamPlayers(fieldingTeam).length - 1));
  $('#active-player-label').textContent = state.sport === 'cricket' ? 'BATTER' : state.sport === 'football' ? 'ATTACKING PLAYER' : 'PLAYER ON COURT';
  $('#fielding-player-label').textContent = state.sport === 'cricket' ? 'FIELDER / BOWLER' : state.sport === 'football' ? 'DEFENDER' : 'OPPONENT';
}

function initializePlayerStats() {
  state.playerStats = state.teams.flatMap((team, teamIndex) => getTeamPlayers(teamIndex).map(name => ({
    id: `${teamIndex}:${name}`,
    name,
    teamIndex,
    runs: 0,
    wickets: 0,
    catches: 0,
    goals: 0,
    dismissals: 0
  })));
}

function recordPlayerStat(teamIndex, name, stat, amount = 1) {
  let player = state.playerStats.find(item => item.teamIndex === teamIndex && item.name === name);
  if (!player) {
    player = { id: `${teamIndex}:${name}`, name, teamIndex, runs: 0, wickets: 0, catches: 0, goals: 0, dismissals: 0 };
    state.playerStats.push(player);
  }
  player[stat] = (Number(player[stat]) || 0) + amount;
}

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!stored || !Array.isArray(stored.teams) || stored.teams.length !== 2) return freshState();
    const base = freshState();
    return {
      ...base,
      ...stored,
      setup: { ...base.setup, ...stored.setup },
      teams: stored.teams.map((team, i) => ({ ...base.teams[i], ...team })),
      customStickers: Array.isArray(stored.customStickers) ? stored.customStickers : [],
      disputeOptions: typeof stored.disputeOptions === 'string' ? stored.disputeOptions : base.disputeOptions,
      tossingTeam: stored.tossingTeam === 1 ? 1 : 0,
      tossCall: stored.tossCall === 'Tails' ? 'Tails' : 'Heads',
      playerIndexes: Array.isArray(stored.playerIndexes)
        ? [Number(stored.playerIndexes[0]) || 0, Number(stored.playerIndexes[1]) || 0]
        : base.playerIndexes,
      playerStats: Array.isArray(stored.playerStats) ? stored.playerStats : [],
      archive: Array.isArray(stored.archive) ? stored.archive : [],
      mvpVotes: Array.isArray(stored.mvpVotes) ? stored.mvpVotes : [],
      sillyAwards: { ...base.sillyAwards, ...stored.sillyAwards },
      scheduledMatches: Array.isArray(stored.scheduledMatches) ? stored.scheduledMatches : [],
      kittyItems: Array.isArray(stored.kittyItems) ? stored.kittyItems : [],
      currentArchiveId: stored.currentArchiveId || null,
      tableMonth: typeof stored.tableMonth === 'string' ? stored.tableMonth : '',
      liveShareId: typeof stored.liveShareId === 'string' ? stored.liveShareId : null
    };
  } catch (error) {
    console.warn('Could not load saved match:', error);
    return freshState();
  }
}

let state = loadState();
const $ = selector => document.querySelector(selector);
const setupView = $('#setup-view');
const liveView = $('#live-view');
const sharedWatchId = new URLSearchParams(location.search).get('watch');
const sharedRsvpId = new URLSearchParams(location.search).get('rsvp');
let liveRole = 'local';
let activeLiveMatchId = sharedWatchId || state.liveShareId;
let liveSyncTimer = 0;
let liveMatchUnsubscribe = null;
let sharedVotesUnsubscribe = null;
let sharedClipsUnsubscribe = null;
const scheduleUnsubscribes = new Map();
const scheduleShareBusy = new Set();
let activeSharedSchedule = null;
let activeSharedScheduleData = null;
let clipUploadBusy = false;
let currentDeviceVoted = false;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $('#rules-save-state').textContent = 'SAVED ON THIS DEVICE';
    scheduleLiveMatchSync();
    return true;
  } catch (error) {
    console.error('Could not save your match:', error);
    $('#rules-save-state').textContent = 'SAVE FAILED — CHECK DEVICE STORAGE';
    return false;
  }
}

function getSharedMatchState() {
  const archived = getCurrentArchive();
  return {
    sport: state.sport,
    setup: state.setup,
    teams: state.teams,
    activeTeam: state.activeTeam,
    currentInnings: state.currentInnings,
    events: state.events,
    matchActive: state.matchActive,
    matchFinished: state.matchFinished,
    playerStats: state.playerStats,
    archive: archived ? { ...archived, mvpVotes: [] } : null,
    sillyAwards: state.sillyAwards,
    kittyItems: state.kittyItems
  };
}

function scheduleLiveMatchSync() {
  if (liveRole !== 'host' || !state.liveShareId || !window.GullyCloud) return;
  window.clearTimeout(liveSyncTimer);
  liveSyncTimer = window.setTimeout(() => {
    window.GullyCloud.updateLiveMatch(state.liveShareId, getSharedMatchState())
      .then(() => { $('#live-sharing-status').textContent = 'Live score synced.'; })
      .catch(error => {
        console.error('Could not sync the live score:', error);
        $('#live-sharing-status').textContent = `Live sync failed: ${error.message}`;
      });
  }, 180);
}

function makeShareUrl(param, id) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set(param, id);
  return url.toString();
}

async function copyText(value) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const field = document.createElement('textarea');
  field.value = value;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) throw new Error('Clipboard access is unavailable. Copy the link from the field.');
}

function renderLiveShareLink(id) {
  const field = $('#live-link-output');
  field.value = makeShareUrl('watch', id);
  field.classList.remove('hidden');
  $('#copy-live-link').classList.remove('hidden');
  $('#start-live-sharing').classList.add('hidden');
}

function stopSharedMatchListeners() {
  [liveMatchUnsubscribe, sharedVotesUnsubscribe, sharedClipsUnsubscribe].forEach(unsubscribe => {
    if (typeof unsubscribe === 'function') unsubscribe();
  });
  liveMatchUnsubscribe = null;
  sharedVotesUnsubscribe = null;
  sharedClipsUnsubscribe = null;
}

function renderSharedVoteData(votes, uid) {
  currentDeviceVoted = Boolean(uid && votes && votes[uid]);
  state.mvpVotes = Object.entries(votes || {}).filter(([, vote]) =>
    vote && typeof vote.voter === 'string' && typeof vote.nominee === 'string'
  ).map(([uid, vote]) => ({ uid, voter: vote.voter, nominee: vote.nominee }))
    .filter(vote => vote.voter !== vote.nominee);
  const archived = getCurrentArchive();
  if (archived) archived.mvpVotes = state.mvpVotes;
  if (state.matchFinished) {
    renderMvpControls();
    renderMvpResults();
    saveState();
  }
}

function renderSharedClips(clips) {
  const list = $('#clip-list');
  list.replaceChildren();
  const entries = Object.values(clips || {}).filter(clip => clip && typeof clip === 'object')
    .sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
  if (!entries.length) {
    $('#clip-status').textContent = activeLiveMatchId
      ? 'No clips yet. The scorer can add a 15-second replay.'
      : 'Create a live link to attach shareable clips.';
    return;
  }
  $('#clip-status').textContent = `${entries.length} clip${entries.length === 1 ? '' : 's'} from this match.`;
  entries.forEach(clip => {
    if (!clip || typeof clip.url !== 'string') return;
    let url;
    try { url = new URL(clip.url); } catch { return; }
    if (url.protocol !== 'https:' || url.hostname !== 'firebasestorage.googleapis.com') return;
    const card = document.createElement('article');
    card.className = 'clip-card';
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = url.toString();
    const caption = document.createElement('p');
    caption.textContent = clip.label || 'Gully replay';
    card.append(video, caption);
    list.append(card);
  });
}

function applySharedMatch(record, authUid, forceWatcher) {
  if (!record || !record.state) {
    $('#live-sharing-status').textContent = 'That live match could not be found.';
    return;
  }
  const hostUndoStack = state.undoStack;
  liveRole = forceWatcher ? 'watcher' : record.ownerUid === authUid ? 'host' : 'watcher';
  const hostArchive = state.archive;
  if (liveRole === 'host') {
    state.liveShareId = record.state.id || state.liveShareId || sharedWatchId;
    renderLiveShareLink(sharedWatchId || state.liveShareId);
  }
  const shared = record.state;
  state.sport = sportMeta[shared.sport] ? shared.sport : 'cricket';
  state.setup = { ...state.setup, ...(shared.setup || {}) };
  if (Array.isArray(shared.teams) && shared.teams.length === 2) {
    state.teams = shared.teams.map(team => ({ ...team }));
  }
  state.activeTeam = shared.activeTeam === 1 ? 1 : 0;
  state.currentInnings = Math.max(1, Number(shared.currentInnings) || 1);
  state.events = Array.isArray(shared.events) ? shared.events : [];
  state.playerStats = Array.isArray(shared.playerStats) ? shared.playerStats : [];
  state.matchFinished = Boolean(shared.matchFinished);
  const hostPaused = liveRole === 'host' && shared.matchActive === false;
  state.matchActive = liveRole === 'host' ? !hostPaused : true;
  state.sillyAwards = { ...state.sillyAwards, ...(shared.sillyAwards || {}) };
  state.kittyItems = Array.isArray(shared.kittyItems) ? shared.kittyItems : [];
  if (shared.archive) {
    if (liveRole === 'host') {
      const archiveIndex = hostArchive.findIndex(item => item.id === shared.archive.id);
      if (archiveIndex === -1) hostArchive.push(shared.archive);
      else hostArchive[archiveIndex] = shared.archive;
      state.archive = hostArchive;
    } else {
      state.archive = [shared.archive];
    }
    state.currentArchiveId = shared.archive.id;
  }
  state.undoStack = liveRole === 'host' ? hostUndoStack : [];
  document.body.classList.toggle('watcher', liveRole === 'watcher');
  setupView.classList.toggle('hidden', !hostPaused);
  liveView.classList.toggle('hidden', hostPaused);
  $('#finish-match').disabled = liveRole !== 'host' || state.matchFinished;
  $('#live-sharing-status').textContent = liveRole === 'host'
    ? 'You are scoring this live match. Share the watch link with your crew.'
    : 'LIVE WATCH · You are viewing the score only.';
  renderTossControls();
  renderScoreboard();
  if (liveRole === 'watcher' && shared.matchActive === false && !state.matchFinished) {
    $('#match-status').textContent = 'SCORING PAUSED — LAST LIVE SCORE';
  }
  updateUndoButton();
  if (state.matchFinished) renderPostMatch();
  else $('#post-match-panel').classList.add('hidden');
  renderMvpResults();
  renderClipUploadState();
}

async function attachSharedMatch(matchId, forceWatcher = false) {
  stopSharedMatchListeners();
  activeLiveMatchId = matchId;
  $('#live-sharing-status').textContent = 'Connecting to the live match…';
  try {
    liveMatchUnsubscribe = await window.GullyCloud.listenLiveMatch(matchId, (record, uid) => {
      applySharedMatch(record, uid, forceWatcher);
    }, error => {
      console.error('Live match listener failed:', error);
      $('#live-sharing-status').textContent = `Could not read the live match: ${error.message}`;
    });
    sharedVotesUnsubscribe = await window.GullyCloud.listenSharedVotes(matchId, renderSharedVoteData, error => {
      console.error('Shared vote listener failed:', error);
      $('#mvp-status').textContent = `Shared votes unavailable: ${error.message}`;
    });
    sharedClipsUnsubscribe = await window.GullyCloud.listenSharedClips(matchId, renderSharedClips, error => {
      console.error('Shared clip listener failed:', error);
      $('#clip-status').textContent = `Shared clips unavailable: ${error.message}`;
    });
  } catch (error) {
    console.error('Could not connect to the live match:', error);
    $('#live-sharing-status').textContent = error.message || 'Could not connect to Firebase.';
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function renderFormatFields() {
  const field = (key, label, min, max, suffix = '') =>
    `<label class="field-wrap"><span class="field-label">${label}</span><input class="text-field setup-input" data-key="${key}" type="number" min="${min}" max="${max}" value="${state.setup[key]}">${suffix ? `<span class="field-suffix">${suffix}</span>` : ''}</label>`;
  let html = field('minutes', 'MATCH TIME', 1, 180, 'MIN');
  if (state.sport === 'cricket') {
    html += field('overs', 'OVERS', 1, 50) + field('wickets', 'WICKETS', 1, 10) + field('innings', 'INNINGS', 1, 2);
  } else if (state.sport === 'football') {
    html += field('halves', 'HALVES', 1, 4) + field('target', 'TARGET GOALS', 1, 99);
  } else {
    html += field('sets', 'SETS', 1, 5) + field('target', 'POINTS TO WIN', 5, 50);
  }
  $('#format-fields').innerHTML = html;
}

function renderRules() {
  const rules = [...state.rules, ...state.customRules];
  $('#rule-list').innerHTML = rules.map(rule => {
    const custom = state.customRules.some(item => item.id === rule.id);
    return `<label class="rule-chip ${custom ? 'custom-rule' : ''}"><input type="checkbox" data-rule="${escapeHtml(rule.id)}" ${rule.enabled ? 'checked' : ''}><span>${escapeHtml(rule.label)}</span>${custom ? `<button type="button" class="remove-rule" data-remove-rule="${escapeHtml(rule.id)}" aria-label="Remove rule">×</button>` : ''}</label>`;
  }).join('');
}

function activeRule(id) {
  return [...state.rules, ...state.customRules].some(rule => rule.id === id && rule.enabled);
}

function renderStickerShelf() {
  const shelf = $('#sticker-shelf');
  shelf.replaceChildren();
  for (const sticker of builtInStickers) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sticker-choice';
    button.dataset.stickerId = sticker.id;
    button.textContent = `${sticker.emoji} ${sticker.caption}`;
    shelf.append(button);
  }
  for (const sticker of state.customStickers) {
    if (!sticker || !/^data:image\/(?:webp|jpeg|png);base64,/.test(sticker.image || '')) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sticker-choice';
    button.dataset.stickerId = sticker.id;
    const image = document.createElement('img');
    image.src = sticker.image;
    image.alt = '';
    button.append(image, document.createTextNode(sticker.caption));
    shelf.append(button);
  }
}

function showSticker(sticker) {
  const image = $('#sticker-image');
  const emoji = $('#sticker-emoji');
  if (sticker.image && /^data:image\/(?:webp|jpeg|png);base64,/.test(sticker.image)) {
    image.src = sticker.image;
    image.alt = sticker.caption;
    image.classList.remove('hidden');
    emoji.classList.add('hidden');
  } else {
    image.removeAttribute('src');
    image.classList.add('hidden');
    emoji.textContent = sticker.emoji || '🎤';
    emoji.classList.remove('hidden');
  }
  $('#sticker-caption').textContent = sticker.caption;
  const stage = $('#sticker-stage');
  stage.classList.remove('sticker-pop');
  if (!state.reducedMotion) {
    void stage.offsetWidth;
    stage.classList.add('sticker-pop');
  }
}

function speakCommentary(text) {
  if (!state.voiceCommentary || state.muted) return;
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.rate = 1.05;
  window.speechSynthesis.speak(utterance);
}

function announceEvent(event) {
  const team = event.team;
  const label = event.label.toUpperCase();
  let sticker;
  let line;
  if (getWinner() !== null) {
    sticker = builtInStickers.find(item => item.id === 'vasool');
    line = `${team} take it! Paisa vasool match!`;
  } else if (label.indexOf('OWN GOAL') !== -1) {
    sticker = builtInStickers.find(item => item.id === 'cheating');
    line = `Arre, apne hi goal mein! Cheating hai bhai!`;
  } else if (label.indexOf('6 RUN') === 0 || label.indexOf('GOAL') !== -1) {
    sticker = builtInStickers.find(item => item.id === 'shot');
    line = `Arey wah, ${team}! Kya maara hai!`;
  } else if (label.indexOf('4 RUN') === 0) {
    sticker = builtInStickers.find(item => item.id === 'boundary');
    line = `${team} ne boundary paar pahuncha di!`;
  } else if (label.indexOf('WICKET') !== -1 || label.indexOf('OUT') !== -1 || label.indexOf('CATCH') !== -1) {
    sticker = builtInStickers.find(item => item.id === 'butter');
    line = `Oof, ${team}! Haath mein makkhan laga hai kya?`;
  } else if (label.indexOf('DOT BALL') !== -1) {
    sticker = builtInStickers.find(item => item.id === 'egg');
    line = `Anda! No runs on that one.`;
  } else if (label.indexOf('SET WON') !== -1) {
    sticker = builtInStickers.find(item => item.id === 'shot');
    line = `${team} take the set! Khel palat gaya!`;
  } else {
    sticker = null;
    line = `${team}: ${event.label}. Agla play, full power!`;
  }
  if (sticker) showSticker(sticker);
  $('#commentary-text').textContent = line;
  speakCommentary(line);
}

function formatText() {
  if (state.sport === 'cricket') return `${state.setup.overs} OVERS · ${state.setup.wickets} WICKETS`;
  if (state.sport === 'football') return `${state.setup.halves} HALVES · ${state.setup.minutes} MIN`;
  return `${state.setup.sets} SETS · FIRST TO ${state.setup.target}`;
}

function renderScoreboard() {
  const meta = sportMeta[state.sport];
  $('#sport-label').textContent = `${meta.icon} ${meta.name}`;
  $('#format-label').textContent = formatText();
  $('#teams-score').innerHTML = state.teams.map((team, index) => {
    const details = state.sport === 'cricket'
      ? `${team.wickets}/${state.setup.wickets} wkts · ${Math.floor(team.balls / 6)}.${team.balls % 6} overs`
      : state.sport === 'badminton' ? `${team.setsWon} sets won` : 'GOALS';
    return `<div class="team-score ${index === state.activeTeam ? 'active' : ''}"><span class="team-title">${escapeHtml(team.name || `TEAM ${index + 1}`)}</span><strong class="big-score">${team.score}</strong><span class="score-detail">${details}</span></div>${index === 0 ? '<span class="score-versus">VS</span>' : ''}`;
  }).join('');
  const active = state.teams[state.activeTeam];
  $('#batting-label').textContent = `${active.name || `TEAM ${state.activeTeam + 1}`} TO PLAY`;
  let status = 'MATCH ON — MAKE IT COUNT';
  const winner = getWinner();
  if (state.matchFinished) status = 'MATCH FINISHED — CHECK THE GULLY RECORD';
  else if (winner !== null) status = `${state.teams[winner].name} TAKE THE WIN!`;
  else if (state.sport === 'cricket' && activeRule('last-man') && active.wickets === Number(state.setup.wickets) - 1) status = 'LAST PLAYER IN — KEEP IT GOING!';
  else if (state.sport === 'football' && activeRule('golden-goal') && (state.teams[0].score !== state.teams[1].score) && state.events.some(event => event.label === 'GOAL')) status = 'GOLDEN GOAL — GAME OVER!';
  $('#match-status').textContent = status;
  renderPlayerSelectors();
  const innings = $('#innings-controls');
  if (state.sport === 'cricket') {
    innings.classList.remove('hidden');
    innings.innerHTML = Array.from({ length: Number(state.setup.innings) }, (_, i) => `<button type="button" class="innings-button ${state.currentInnings === i + 1 ? 'selected' : ''}" data-innings="${i + 1}">INNINGS ${i + 1}</button>`).join('');
  } else innings.classList.add('hidden');
  renderScoreActions();
  renderHistory();
}

function getWinner() {
  if (state.sport === 'football' && Number(state.setup.target) > 0) {
    const winner = state.teams.findIndex(team => team.score >= Number(state.setup.target));
    if (winner !== -1) return winner;
  }
  if (state.sport === 'badminton') {
    const setsToWin = Math.ceil(Number(state.setup.sets) / 2);
    const winner = state.teams.findIndex(team => team.setsWon >= setsToWin);
    if (winner !== -1) return winner;
  }
  return null;
}

function renderScoreActions() {
  const cricket = state.sport === 'cricket';
  const options = cricket
    ? [{ label: '+1', detail: 'RUN', kind: 'runs', value: 1 }, { label: '+2', detail: 'RUNS', kind: 'runs', value: 2 }, { label: '+3', detail: 'RUNS', kind: 'runs', value: 3 }, { label: 'FOUR', detail: 'BOUNDARY', kind: 'runs', value: 4, primary: true }, { label: '+5', detail: 'RUNS', kind: 'runs', value: 5 }, { label: 'SIX!', detail: 'OVER THE TOP', kind: 'runs', value: 6, primary: true }, { label: 'DOT', detail: 'NO RUN', kind: 'dot', value: 0 }, { label: 'OUT', detail: 'WICKET', kind: 'wicket', value: 0, danger: true }, { label: 'CATCH OUT', detail: 'WICKET + CATCH', kind: 'catch', value: 0, danger: true }]
    : state.sport === 'football'
      ? [{ label: 'GOAL!', detail: 'SCORE', kind: 'goal', value: 1, primary: true }, { label: 'OWN GOAL', detail: 'OPPONENT SCORES', kind: 'own-goal', value: 1 }, { label: 'SWITCH SIDES', detail: 'CHANGE POSSESSION', kind: 'switch', value: 0 }]
      : [{ label: 'POINT!', detail: 'SCORE', kind: 'point', value: 1, primary: true }, { label: '+2', detail: 'SCORE', kind: 'point', value: 2 }, { label: 'SWITCH SIDES', detail: 'CHANGE SERVE', kind: 'switch', value: 0 }, { label: 'NEXT SET', detail: 'RESET POINTS', kind: 'next-set', value: 0 }];
  $('#score-actions').innerHTML = options.map(option => `<button type="button" class="score-button ${option.primary ? 'primary' : ''} ${option.danger ? 'danger' : ''}" data-kind="${option.kind}" data-value="${option.value}" ${state.matchFinished ? 'disabled' : ''}>${option.label}<small>${option.detail}</small></button>`).join('');
  const specials = [];
  if (state.sport === 'cricket' && activeRule('wall-out')) specials.push(['wall-out', '🧱 WALL HIT — OUT']);
  if (state.sport === 'cricket' && activeRule('one-tip')) specials.push(['tip-catch', '🖐 ONE-TIP CATCH']);
  if (state.sport === 'cricket' && activeRule('last-man')) specials.push(['last-man', '🏏 LAST MAN BAT']);
  $('#special-actions').innerHTML = specials.map(([kind, label]) => `<button type="button" class="special-button" data-kind="${kind}">${label}</button>`).join('');
}

function renderHistory() {
  const list = $('#event-history');
  $('#history-count').textContent = `${state.events.length} EVENT${state.events.length === 1 ? '' : 'S'}`;
  list.innerHTML = state.events.length ? state.events.slice().reverse().map(event => `<li><span>${escapeHtml(event.team)} <b>${escapeHtml(event.label)}</b></span><time>${escapeHtml(event.time)}</time></li>`).join('') : '<li class="empty-history">First move is yours.</li>';
  renderClipEventOptions();
}

function switchSport(sport) {
  state.sport = sport;
  document.querySelectorAll('.sport-choice').forEach(button => button.classList.toggle('selected', button.dataset.sport === sport));
  renderFormatFields();
  renderRules();
}

function snapshot() {
  state.undoStack.push(JSON.stringify({
    teams: state.teams,
    activeTeam: state.activeTeam,
    currentInnings: state.currentInnings,
    events: state.events,
    playerStats: state.playerStats,
    playerIndexes: state.playerIndexes
  }));
  if (state.undoStack.length > 50) state.undoStack.shift();
}

function logEvent(label, teamIndex = state.activeTeam) {
  state.events.push({ label, team: state.teams[teamIndex].name || `Team ${teamIndex + 1}`, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  if (state.events.length > 150) state.events.shift();
}

function addScore(kind, value) {
  if (state.matchFinished || getWinner() !== null) return;
  snapshot();
  const battingTeamIndex = state.activeTeam;
  const team = state.teams[battingTeamIndex];
  const activePlayer = getTeamPlayers(battingTeamIndex)[state.playerIndexes[battingTeamIndex] || 0];
  const fieldingPlayer = getTeamPlayers(1 - battingTeamIndex)[state.playerIndexes[1 - battingTeamIndex] || 0];
  if (kind === 'runs') {
    team.score += value;
    team.balls++;
    recordPlayerStat(battingTeamIndex, activePlayer, 'runs', value);
    logEvent(value ? `${value} RUN${value === 1 ? '' : 'S'}` : 'DOT BALL');
    if (team.balls >= Number(state.setup.overs) * 6 || team.wickets >= Number(state.setup.wickets)) state.activeTeam = 1 - state.activeTeam;
  } else if (kind === 'dot') {
    team.balls++;
    logEvent('DOT BALL');
    if (team.balls >= Number(state.setup.overs) * 6) state.activeTeam = 1 - state.activeTeam;
  } else if (kind === 'wicket' || kind === 'wall-out' || kind === 'tip-catch' || kind === 'catch') {
    team.wickets++;
    if (team.wickets >= Number(state.setup.wickets)) state.activeTeam = 1 - state.activeTeam;
    recordPlayerStat(battingTeamIndex, activePlayer, 'dismissals');
    recordPlayerStat(1 - battingTeamIndex, fieldingPlayer, 'wickets');
    if (kind === 'tip-catch' || kind === 'catch') recordPlayerStat(1 - battingTeamIndex, fieldingPlayer, 'catches');
    logEvent(kind === 'wall-out' ? 'WALL HIT — OUT' : kind === 'tip-catch' ? 'ONE-TIP CATCH — OUT' : kind === 'catch' ? 'CATCH — WICKET' : 'WICKET');
    bigMoment();
  } else if (kind === 'goal') {
    team.score++;
    recordPlayerStat(battingTeamIndex, activePlayer, 'goals');
    logEvent('GOAL');
    bigMoment();
    if (activeRule('golden-goal') || getWinner() !== null) state.activeTeam = 1 - state.activeTeam;
  } else if (kind === 'own-goal') {
    const other = 1 - state.activeTeam;
    state.teams[other].score++;
    logEvent('OWN GOAL — POINT TO OPPOSITION', other);
    state.activeTeam = other;
    bigMoment();
  } else if (kind === 'point') {
    team.score += value;
    logEvent(`${value} POINT${value === 1 ? '' : 'S'}`);
    if (team.score >= Number(state.setup.target)) {
      team.setsWon++;
      logEvent('SET WON!');
      bigMoment();
      if (team.setsWon < Math.ceil(Number(state.setup.sets) / 2)) {
        state.teams.forEach(t => { t.score = 0; });
      }
    }
  } else if (kind === 'switch') {
    state.activeTeam = 1 - state.activeTeam;
    logEvent('SIDES SWITCHED');
  } else if (kind === 'next-set') {
    state.teams.forEach(t => { t.score = 0; });
    state.activeTeam = 1 - state.activeTeam;
    logEvent('NEW SET');
  } else if (kind === 'last-man') {
    logEvent('LAST PLAYER STAYS IN');
  }
  updateUndoButton();
  renderScoreboard();
  announceEvent(state.events[state.events.length - 1]);
  saveState();
}

function bigMoment() {
  if (state.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const card = $('.score-card');
  card.classList.remove('celebrate');
  void card.offsetWidth;
  card.classList.add('celebrate');
}

function updateUndoButton() {
  $('#undo-button').disabled = state.undoStack.length === 0 || state.matchFinished;
}

function undo() {
  const previous = state.undoStack.pop();
  if (!previous) return;
  const restored = JSON.parse(previous);
  state.teams = restored.teams;
  state.activeTeam = restored.activeTeam;
  state.currentInnings = restored.currentInnings;
  state.events = restored.events;
  state.playerStats = restored.playerStats || state.playerStats;
  state.playerIndexes = restored.playerIndexes || state.playerIndexes;
  updateUndoButton();
  renderScoreboard();
  saveState();
}

function beginMatch() {
  window.clearTimeout(liveSyncTimer);
  liveSyncTimer = 0;
  stopSharedMatchListeners();
  liveRole = 'local';
  activeLiveMatchId = null;
  document.body.classList.remove('watcher');
  state.liveShareId = null;
  state.teams.forEach((team, index) => {
    team.name = $(`#team-${index === 0 ? 'a' : 'b'}-name`).value.trim() || `Team ${index + 1}`;
    team.players = $(`#team-${index === 0 ? 'a' : 'b'}-players`).value.trim();
    team.score = 0;
    team.wickets = 0;
    team.balls = 0;
    team.setsWon = 0;
  });
  document.querySelectorAll('.setup-input').forEach(input => { state.setup[input.dataset.key] = Math.max(Number(input.min), Math.min(Number(input.max), Number(input.value) || Number(input.min))); });
  state.events = [];
  state.undoStack = [];
  state.playerIndexes = [0, 0];
  initializePlayerStats();
  state.matchFinished = false;
  state.mvpVotes = [];
  currentDeviceVoted = false;
  state.sillyAwards = { butterfingers: '', humanWall: '', arguments: '' };
  state.kittyItems = [];
  state.currentArchiveId = null;
  $('#finish-match').disabled = false;
  $('#post-match-panel').classList.add('hidden');
  state.activeTeam = 0;
  state.currentInnings = 1;
  state.matchActive = true;
  renderTossControls();
  setupView.classList.add('hidden');
  liveView.classList.remove('hidden');
  renderScoreboard();
  updateUndoButton();
  renderClipUploadState();
  saveState();
  window.scrollTo({ top: 0, behavior: state.reducedMotion ? 'instant' : 'smooth' });
}

function showSetup() {
  liveView.classList.add('hidden');
  setupView.classList.remove('hidden');
  state.matchActive = false;
  hydrateSetup();
  saveState();
  window.scrollTo({ top: 0, behavior: state.reducedMotion ? 'instant' : 'smooth' });
}

function hydrateSetup() {
  $('#team-a-name').value = state.teams[0].name;
  $('#team-b-name').value = state.teams[1].name;
  $('#team-a-players').value = state.teams[0].players;
  $('#team-b-players').value = state.teams[1].players;
  document.querySelectorAll('.sport-choice').forEach(button => button.classList.toggle('selected', button.dataset.sport === state.sport));
  renderFormatFields();
  renderRules();
}

function addCustomRule() {
  const input = $('#custom-rule-input');
  const label = input.value.trim();
  if (!label) return;
  state.customRules.push({ id: `custom-${Date.now()}`, label, enabled: true, sport: 'any' });
  input.value = '';
  renderRules();
  saveState();
}

function randomTeams() {
  const names = [...$('#team-a-players').value.split(','), ...$('#team-b-players').value.split(',')].map(name => name.trim()).filter(Boolean);
  if (names.length < 2) {
    $('#team-a-players').focus();
    return;
  }
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  const a = [], b = [];
  names.forEach((name, i) => (i % 2 ? b : a).push(name));
  $('#team-a-players').value = a.join(', ');
  $('#team-b-players').value = b.join(', ');
}

function getSetupParticipants() {
  return [0, 1].flatMap(teamIndex => {
    const suffix = teamIndex === 0 ? 'a' : 'b';
    const teamName = $(`#team-${suffix}-name`).value.trim() || `Team ${teamIndex + 1}`;
    const names = $(`#team-${suffix}-players`).value.split(',').map(name => name.trim()).filter(Boolean);
    return (names.length ? names : [`${teamName} player`]).map(name => ({ id: `${teamIndex}:${name}`, name, teamIndex }));
  });
}

function renderSchedule() {
  const list = $('#scheduled-list');
  if (!state.scheduledMatches.length) {
    list.innerHTML = '<p class="rsvp-empty">No games on the calendar yet.</p>';
    return;
  }
  const events = state.scheduledMatches.slice().sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  list.innerHTML = events.map(match => {
    const sharedRsvps = Array.isArray(match.sharedRsvps) ? match.sharedRsvps : [];
    const rsvpContent = match.firebaseId
      ? sharedRsvps.length
        ? `<div class="shared-rsvp-people"><span><b>YES</b> ${sharedRsvps.filter(item => item.answer === 'yes').map(item => escapeHtml(item.playerName)).join(', ') || '—'}</span><span><b>NO</b> ${sharedRsvps.filter(item => item.answer === 'no').map(item => escapeHtml(item.playerName)).join(', ') || '—'}</span></div>`
        : '<p class="rsvp-empty">No shared replies yet.</p>'
      : `<div class="rsvp-list">${match.players.map(player => {
        const answer = match.rsvps[player.id];
        return `<div class="rsvp-row"><span>${escapeHtml(player.name)}</span><button type="button" class="${answer === 'yes' ? 'selected-yes' : ''}" data-rsvp="yes" data-event="${escapeHtml(match.id)}" data-player="${escapeHtml(player.id)}">Aa raha hoon</button><button type="button" class="${answer === 'no' ? 'selected-no' : ''}" data-rsvp="no" data-event="${escapeHtml(match.id)}" data-player="${escapeHtml(player.id)}">Nahi aa paunga</button></div>`;
      }).join('')}</div>`;
    return `<article class="scheduled-event">
      <h4>${escapeHtml(match.ground)}</h4>
      <p>${escapeHtml(match.date)} · ${escapeHtml(match.time)}</p>
      ${rsvpContent}
      <div class="schedule-share-row">
        ${match.firebaseId ? `<input class="text-field schedule-link-field" type="url" readonly aria-label="RSVP link" value="${escapeHtml(makeShareUrl('rsvp', match.firebaseId))}">` : ''}
        <button type="button" class="text-action" data-share-schedule="${escapeHtml(match.id)}">${match.firebaseId ? 'COPY RSVP LINK' : 'CREATE RSVP LINK'}</button>
      </div>
    </article>`;
  }).join('');
}

function createScheduledMatch(event) {
  event.preventDefault();
  const date = $('#schedule-date').value;
  const time = $('#schedule-time').value;
  const ground = $('#schedule-ground').value.trim();
  if (!date || !time || !ground) return;
  state.scheduledMatches.push({
    id: `scheduled-${Date.now()}`,
    date,
    time,
    ground,
    players: getSetupParticipants(),
    rsvps: {}
  });
  saveState();
  renderSchedule();
  $('#schedule-form').reset();
}

function attachScheduleListener(match) {
  if (!match.firebaseId || scheduleUnsubscribes.has(match.firebaseId)) return;
  window.GullyCloud.listenSharedSchedule(match.firebaseId, data => {
    if (!data) return;
    match.sharedRsvps = Object.values(data.rsvps || {});
    renderSchedule();
    saveState();
  }, error => {
    console.error('Shared RSVP listener failed:', error);
    $('#schedule-cloud-status').textContent = `Shared RSVPs unavailable: ${error.message}`;
  }).then(unsubscribe => scheduleUnsubscribes.set(match.firebaseId, unsubscribe)).catch(error => {
    console.error('Could not connect to shared RSVPs:', error);
    $('#schedule-cloud-status').textContent = error.message || 'Could not connect to shared RSVPs.';
  });
}

async function shareScheduledMatch(matchId) {
  const match = state.scheduledMatches.find(item => item.id === matchId);
  if (!match || scheduleShareBusy.has(matchId)) return;
  scheduleShareBusy.add(matchId);
  const status = $('#schedule-cloud-status');
  status.textContent = 'Preparing the RSVP link…';
  try {
    if (!match.firebaseId) {
      match.firebaseId = await window.GullyCloud.createSharedSchedule({
        date: match.date,
        time: match.time,
        ground: match.ground,
        players: match.players,
        teams: state.teams.map(team => team.name)
      });
      saveState();
    }
    attachScheduleListener(match);
    renderSchedule();
    await copyText(makeShareUrl('rsvp', match.firebaseId));
    status.textContent = 'RSVP link copied. Anyone with the link can respond.';
  } catch (error) {
    console.error('Could not create the RSVP link:', error);
    status.textContent = error.message || 'Could not create the RSVP link.';
  } finally {
    scheduleShareBusy.delete(matchId);
  }
}

function renderSharedRsvpResults(rsvps) {
  const yes = rsvps.filter(item => item.answer === 'yes').map(item => item.playerName);
  const no = rsvps.filter(item => item.answer === 'no').map(item => item.playerName);
  $('#shared-rsvp-results').innerHTML = `<p class="shared-rsvp-result"><b>Aa raha hoon:</b> ${yes.length ? yes.map(escapeHtml).join(', ') : 'no replies yet'}</p><p class="shared-rsvp-result"><b>Nahi aa paunga:</b> ${no.length ? no.map(escapeHtml).join(', ') : 'no replies yet'}</p>`;
}

function renderSharedSchedule(data, uid) {
  if (!data || !data.event) {
    $('#shared-rsvp-title').textContent = 'Invite not found';
    $('#shared-rsvp-details').textContent = 'Ask the scorer for a fresh RSVP link.';
    $('#shared-rsvp-status').textContent = '';
    return;
  }
  activeSharedScheduleData = data;
  const game = data.event;
  $('#shared-rsvp-title').textContent = game.ground || 'Gully game';
  $('#shared-rsvp-details').textContent = `${game.date || ''} · ${game.time || ''}`;
  const players = Array.isArray(game.players) ? game.players : [];
  $('#shared-rsvp-player').innerHTML = players.map(player =>
    `<option value="${escapeHtml(player.id)}">${escapeHtml(player.name)} · ${escapeHtml(game.teams && game.teams[player.teamIndex] ? game.teams[player.teamIndex].name : `Team ${Number(player.teamIndex) + 1}`)}</option>`
  ).join('');
  const ownResponse = data.rsvps && uid ? data.rsvps[uid] : null;
  if (ownResponse && players.some(player => player.id === ownResponse.playerId)) {
    $('#shared-rsvp-player').value = ownResponse.playerId;
  }
  renderSharedRsvpResults(Object.values(data.rsvps || {}));
  $('#shared-rsvp-status').textContent = ownResponse ? `Your RSVP: ${ownResponse.answer === 'yes' ? 'Aa raha hoon' : 'Nahi aa paunga'}. You can change it here.` : 'Choose your name and let the scorer know.';
}

function renderClipEventOptions() {
  const select = $('#clip-event');
  if (!select) return;
  const events = state.events.map((event, index) => ({ event, index })).slice(-80);
  select.innerHTML = `<option value="-1">General match moment</option>${events.map(({ event, index }) =>
    `<option value="${index}">${escapeHtml(event.team)} · ${escapeHtml(event.label)}</option>`
  ).join('')}`;
}

function renderClipUploadState() {
  const canUpload = Boolean(activeLiveMatchId && liveRole === 'host');
  $('#clip-upload-controls').classList.toggle('hidden', !canUpload);
  renderClipEventOptions();
  if (!activeLiveMatchId) $('#clip-status').textContent = 'Create a live link to attach shareable clips.';
  else if (canUpload && !$('#clip-status').textContent) $('#clip-status').textContent = 'Tag a scoring moment and choose a short clip.';
}

async function startLiveSharing() {
  const button = $('#start-live-sharing');
  const status = $('#live-sharing-status');
  if (!state.matchActive) {
    status.textContent = 'Start a match before creating a watch link.';
    return;
  }
  button.disabled = true;
  status.textContent = 'Creating a private live match…';
  try {
    if (state.liveShareId && liveRole === 'host') {
      renderLiveShareLink(state.liveShareId);
      status.textContent = 'This match already has a live link.';
      return;
    }
    const matchId = await window.GullyCloud.createLiveMatch(getSharedMatchState());
    state.liveShareId = matchId;
    activeLiveMatchId = matchId;
    liveRole = 'host';
    renderLiveShareLink(matchId);
    saveState();
    status.textContent = 'Live link created. Share it so friends can watch.';
    await attachSharedMatch(matchId);
    renderClipUploadState();
  } catch (error) {
    console.error('Could not create the live match:', error);
    status.textContent = error.message || 'Could not create the live match.';
  } finally {
    button.disabled = false;
  }
}

async function copyLiveWatchLink() {
  const status = $('#live-sharing-status');
  const value = $('#live-link-output').value;
  if (!value) return;
  try {
    await copyText(value);
    status.textContent = 'Watch link copied. Only the scorer can change the score.';
  } catch (error) {
    status.textContent = error.message;
  }
}

async function uploadMatchClip() {
  const status = $('#clip-status');
  const file = $('#clip-file').files[0];
  if (!activeLiveMatchId || liveRole !== 'host') {
    status.textContent = 'Only the scorer of a live match can upload clips.';
    return;
  }
  if (!file || !file.type.startsWith('video/')) {
    status.textContent = 'Choose a video clip first.';
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    status.textContent = 'That clip is over 20 MB. Choose a smaller video.';
    return;
  }
  if (clipUploadBusy) return;
  clipUploadBusy = true;
  $('#upload-clip').disabled = true;
  const previewUrl = URL.createObjectURL(file);
  try {
    const duration = await new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => resolve(video.duration);
      video.onerror = () => reject(new Error('This video could not be opened.'));
      video.src = previewUrl;
    });
    if (!Number.isFinite(duration) || duration < 10 || duration > 15) {
      throw new Error('Clips must be between 10 and 15 seconds long.');
    }
    const eventIndex = Number($('#clip-event').value);
    const event = state.events[eventIndex];
    const label = event ? `${event.team} · ${event.label}` : 'Gully match moment';
    status.textContent = 'Uploading clip… keep this page open.';
    await window.GullyCloud.uploadMatchClip(activeLiveMatchId, file, {
      label,
      eventIndex,
      duration: Math.round(duration * 10) / 10
    });
    status.textContent = 'Clip uploaded and shared with match viewers.';
    $('#clip-file').value = '';
  } catch (error) {
    console.error('Could not upload match clip:', error);
    status.textContent = error.message || 'Could not upload the clip.';
  } finally {
    URL.revokeObjectURL(previewUrl);
    clipUploadBusy = false;
    $('#upload-clip').disabled = false;
  }
}

async function loadSharedRsvp(scheduleId) {
  document.body.classList.add('rsvp-visitor');
  $('#shared-rsvp-view').classList.remove('hidden');
  $('#shared-rsvp-status').textContent = 'Loading this invite…';
  try {
    activeSharedSchedule = scheduleId;
    await window.GullyCloud.listenSharedSchedule(scheduleId, renderSharedSchedule, error => {
      console.error('Could not read the shared invite:', error);
      $('#shared-rsvp-status').textContent = `Could not load RSVP: ${error.message}`;
    }).then(unsubscribe => scheduleUnsubscribes.set(`visitor-${scheduleId}`, unsubscribe));
  } catch (error) {
    console.error('Could not connect to the shared invite:', error);
    $('#shared-rsvp-status').textContent = error.message || 'Could not connect to the shared invite.';
  }
}

async function respondToSharedRsvp(answer) {
  const status = $('#shared-rsvp-status');
  const playerId = $('#shared-rsvp-player').value;
  const players = activeSharedScheduleData && activeSharedScheduleData.event.players;
  const player = Array.isArray(players) ? players.find(item => item.id === playerId) : null;
  if (!activeSharedSchedule || !player) {
    status.textContent = 'Choose a player before replying.';
    return;
  }
  status.textContent = 'Sending your RSVP…';
  try {
    await window.GullyCloud.respondToSchedule(activeSharedSchedule, {
      playerId: player.id,
      playerName: player.name,
      answer
    });
    status.textContent = 'RSVP sent.';
  } catch (error) {
    console.error('Could not send RSVP:', error);
    status.textContent = error.message || 'Could not send your RSVP.';
  }
}

function getArchivedPlayers() {
  const totals = new Map();
  state.archive.forEach(match => (match.playerStats || []).forEach(player => {
    const teamName = match.teams[player.teamIndex] ? match.teams[player.teamIndex].name : '';
    const key = `${player.name} · ${teamName}`;
    const total = totals.get(key) || { name: player.name, team: teamName, runs: 0, wickets: 0, catches: 0, goals: 0 };
    ['runs', 'wickets', 'catches', 'goals'].forEach(stat => { total[stat] += Number(player[stat]) || 0; });
    totals.set(key, total);
  }));
  return [...totals.values()].sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name));
}

function renderPlayerStats() {
  const players = getArchivedPlayers();
  if (!players.length) {
    $('#player-stat-table').innerHTML = '<p class="empty-data">Player stats will show up after your first match.</p>';
    $('#orange-cap').textContent = '🧢 Orange Cap: waiting for runs';
    return;
  }
  const topRunScorer = players.find(player => player.runs > 0);
  $('#orange-cap').textContent = topRunScorer ? `🧢 ORANGE CAP · ${topRunScorer.name} · ${topRunScorer.runs} runs` : '🧢 Orange Cap: waiting for runs';
  $('#player-stat-table').innerHTML = `<div class="data-table-wrap"><table class="data-table">
    <thead><tr><th>PLAYER</th><th>TEAM</th><th>RUNS</th><th>WICKETS</th><th>GOALS</th><th>CATCHES</th></tr></thead>
    <tbody>${players.map(player => `<tr><td>${escapeHtml(player.name)}</td><td>${escapeHtml(player.team)}</td><td>${player.runs}</td><td>${player.wickets}</td><td>${player.goals}</td><td>${player.catches}</td></tr>`).join('')}</tbody>
  </table></div>`;
}

function getCurrentArchive() {
  return state.archive.find(match => match.id === state.currentArchiveId);
}

function saveCurrentArchiveExtras() {
  const match = getCurrentArchive();
  if (!match) return;
  match.mvpVotes = state.mvpVotes;
  match.sillyAwards = state.sillyAwards;
  match.kittyItems = state.kittyItems;
  saveState();
}

function renderMvpControls() {
  const voter = $('#mvp-voter');
  const candidate = $('#mvp-candidate');
  const players = state.playerStats;
  const oldVoter = voter.value;
  const oldCandidate = candidate.value;
  voter.innerHTML = players.map(player => `<option value="${escapeHtml(player.id)}">${escapeHtml(player.name)} · ${escapeHtml(state.teams[player.teamIndex].name)}</option>`).join('');
  if (players.some(player => player.id === oldVoter)) voter.value = oldVoter;
  const voters = new Set(state.mvpVotes.map(vote => vote.voter));
  const eligibleVoters = players.filter(player => !voters.has(player.id));
  if (eligibleVoters.length && !eligibleVoters.some(player => player.id === voter.value)) voter.value = eligibleVoters[0].id;
  const currentVoter = voter.value;
  const nominees = players.filter(player => player.id !== currentVoter);
  candidate.innerHTML = nominees.map(player => `<option value="${escapeHtml(player.id)}">${escapeHtml(player.name)} · ${escapeHtml(state.teams[player.teamIndex].name)}</option>`).join('');
  if (nominees.some(player => player.id === oldCandidate)) candidate.value = oldCandidate;
  $('#cast-mvp-vote').disabled = players.length < 2 || eligibleVoters.length === 0 || currentDeviceVoted;
  voter.disabled = eligibleVoters.length === 0 || currentDeviceVoted;
  candidate.disabled = nominees.length === 0 || currentDeviceVoted;
}

function renderMvpResults() {
  const votes = new Map();
  state.mvpVotes.forEach(vote => votes.set(vote.nominee, (votes.get(vote.nominee) || 0) + 1));
  const results = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  $('#mvp-results').innerHTML = results.length
    ? results.map(([id, count]) => {
      const nominee = state.playerStats.find(player => player.id === id);
      return nominee ? `<p>${escapeHtml(nominee.name)} · ${count} vote${count === 1 ? '' : 's'}</p>` : '';
    }).join('')
    : '<p class="empty-data">No MVP votes yet. Pick someone else, not yourself.</p>';
}

function renderAwardControls() {
  const players = state.playerStats;
  const fields = [
    ['#award-butterfingers', 'butterfingers'],
    ['#award-human-wall', 'humanWall'],
    ['#award-arguments', 'arguments']
  ];
  fields.forEach(([selector, award]) => {
    const select = $(selector);
    select.innerHTML = `<option value="">Pick a player…</option>${players.map(player => `<option value="${escapeHtml(player.id)}">${escapeHtml(player.name)} · ${escapeHtml(state.teams[player.teamIndex].name)}</option>`).join('')}`;
    select.value = state.sillyAwards[award] || '';
  });
}

function getMonthlyPoints(month) {
  const points = new Map();
  state.archive.filter(match => match.month === month).forEach(match => {
    match.teams.forEach((team, index) => {
      const total = points.get(team.name) || { name: team.name, played: 0, wins: 0, draws: 0, points: 0 };
      total.played++;
      if (match.winnerIndex === null) {
        total.draws++;
        total.points++;
      } else if (match.winnerIndex === index) {
        total.wins++;
        total.points += 3;
      }
      points.set(team.name, total);
    });
  });
  return [...points.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name));
}

function renderMonthlyTable() {
  const select = $('#points-month');
  const months = [...new Set(state.archive.map(match => match.month).filter(Boolean))].sort().reverse();
  if (!months.length) {
    select.innerHTML = '<option value="">No months yet</option>';
    $('#points-table').innerHTML = '<p class="empty-data">Finish a match to start the table.</p>';
    $('#rivalry-tally').textContent = '';
    return;
  }
  if (!months.includes(state.tableMonth)) state.tableMonth = months[0];
  select.innerHTML = months.map(month => `<option value="${escapeHtml(month)}">${escapeHtml(month)}</option>`).join('');
  select.value = state.tableMonth;
  const table = getMonthlyPoints(state.tableMonth);
  $('#points-table').innerHTML = `<div class="data-table-wrap"><table class="data-table">
    <thead><tr><th>TEAM</th><th>PLAYED</th><th>W</th><th>D</th><th>PTS</th></tr></thead>
    <tbody>${table.map((team, index) => `<tr class="${index === 0 ? 'table-champion' : index === table.length - 1 && table.length > 1 ? 'table-spoon' : ''}"><td>${escapeHtml(team.name)}</td><td>${team.played}</td><td>${team.wins}</td><td>${team.draws}</td><td>${team.points}</td></tr>`).join('')}</tbody>
  </table></div>`;
  const [first, second] = state.teams.map(team => team.name);
  const records = state.archive.filter(match => match.teams.some(team => team.name === first) && match.teams.some(team => team.name === second));
  let firstWins = 0, secondWins = 0, draws = 0;
  records.forEach(match => {
    if (match.winnerIndex === null) draws++;
    else if (match.teams[match.winnerIndex].name === first) firstWins++;
    else secondWins++;
  });
  $('#rivalry-tally').textContent = records.length ? `${first} ${firstWins} · ${draws} draw${draws === 1 ? '' : 's'} · ${second} ${secondWins}` : 'This rivalry starts with today’s match.';
}

function getKittyParticipants() {
  return state.playerStats.map(player => ({ id: player.id, name: player.name }));
}

function renderKitty() {
  const totals = { ground: 0, ball: 0, snacks: 0 };
  const participants = new Map();
  state.kittyItems.forEach(item => {
    totals[item.category] = (totals[item.category] || 0) + Number(item.amount || 0);
    item.players.forEach(player => participants.set(player.id, player.name));
  });
  const dueByPlayer = new Map([...participants.keys()].map(id => [id, 0]));
  state.kittyItems.forEach(item => {
    const paid = new Set(item.paidBy);
    const share = Number(item.amount) / Math.max(item.players.length, 1);
    item.players.forEach(player => {
      if (!paid.has(player.id)) dueByPlayer.set(player.id, (dueByPlayer.get(player.id) || 0) + share);
    });
  });
  const totalDue = [...dueByPlayer.values()].reduce((sum, amount) => sum + amount, 0);
  $('#kitty-status').classList.toggle('all-paid', totalDue === 0 && state.kittyItems.length > 0);
  $('#kitty-status').textContent = !state.kittyItems.length
    ? 'No costs added yet.'
    : totalDue > 0
      ? `Udhaar band hai! ₹${totalDue.toFixed(2)} still due.`
      : 'Sab hisaab clear! Kitty settled.';
  $('#kitty-ledger').innerHTML = state.kittyItems.length
    ? `<p class="upload-hint">Ground ₹${totals.ground.toFixed(2)} · Ball ₹${totals.ball.toFixed(2)} · Snacks ₹${totals.snacks.toFixed(2)}</p>${[...participants.entries()].map(([id, name]) => {
      const due = dueByPlayer.get(id) || 0;
      return `<div class="kitty-row"><span>${escapeHtml(name)}</span><strong>₹${due.toFixed(2)}</strong><button type="button" data-kitty-player="${escapeHtml(id)}" ${due <= 0 ? 'disabled' : ''}>${due <= 0 ? 'PAID ✓' : 'MARK PAID'}</button></div>`;
    }).join('')}`
    : '<p class="empty-data">Add ground, ball or snack costs to split them fairly.</p>';
}

function renderPostMatch() {
  $('#post-match-panel').classList.remove('hidden');
  renderPlayerStats();
  renderMvpControls();
  renderMvpResults();
  renderAwardControls();
  renderMonthlyTable();
  renderKitty();
}

function finishMatch() {
  if (state.matchFinished) return;
  let winnerIndex = getWinner();
  if (winnerIndex === null) {
    if (state.sport === 'badminton' && state.teams[0].setsWon !== state.teams[1].setsWon) {
      winnerIndex = state.teams[0].setsWon > state.teams[1].setsWon ? 0 : 1;
    } else if (state.teams[0].score !== state.teams[1].score) {
      winnerIndex = state.teams[0].score > state.teams[1].score ? 0 : 1;
    }
  }
  state.matchFinished = true;
  state.mvpVotes = [];
  currentDeviceVoted = false;
  state.sillyAwards = { butterfingers: '', humanWall: '', arguments: '' };
  const date = new Date();
  const record = {
    id: `match-${Date.now()}`,
    date: date.toISOString(),
    month: date.toISOString().slice(0, 7),
    sport: state.sport,
    teams: state.teams.map(team => ({ name: team.name, score: team.score, wickets: team.wickets, balls: team.balls, setsWon: team.setsWon })),
    winnerIndex,
    playerStats: state.playerStats.map(player => ({ ...player })),
    mvpVotes: [],
    sillyAwards: { ...state.sillyAwards },
    kittyItems: []
  };
  state.archive = [...state.archive, record].slice(-180);
  state.currentArchiveId = record.id;
  $('#finish-match').disabled = true;
  renderScoreboard();
  updateUndoButton();
  renderPostMatch();
  saveState();
}

async function recordMvpVote() {
  const voter = $('#mvp-voter').value;
  const nominee = $('#mvp-candidate').value;
  const status = $('#mvp-status');
  if (!voter || !nominee) {
    status.textContent = 'At least two players are needed to vote.';
    return;
  }
  if (voter === nominee) {
    status.textContent = 'No self-votes — pick another player.';
    return;
  }
  if (state.mvpVotes.some(vote => vote.voter === voter)) {
    status.textContent = 'That player has already voted.';
    return;
  }
  if (activeLiveMatchId) {
    const voteButton = $('#cast-mvp-vote');
    if (voteButton.disabled) return;
    voteButton.disabled = true;
    status.textContent = 'Sending your shared vote…';
    try {
      await window.GullyCloud.castSharedVote(activeLiveMatchId, { voter, nominee });
      currentDeviceVoted = true;
      renderMvpControls();
      status.textContent = 'Vote counted. One per anonymous device identity.';
    } catch (error) {
      console.error('Could not cast shared MVP vote:', error);
      renderMvpControls();
      status.textContent = error.message || 'Could not cast the shared vote.';
    }
    return;
  }
  state.mvpVotes.push({ voter, nominee });
  saveCurrentArchiveExtras();
  status.textContent = 'Vote counted. No take-backs!';
  renderMvpControls();
  renderMvpResults();
}

function saveSillyAwards() {
  state.sillyAwards = {
    butterfingers: $('#award-butterfingers').value,
    humanWall: $('#award-human-wall').value,
    arguments: $('#award-arguments').value
  };
  saveCurrentArchiveExtras();
  $('#mvp-status').textContent = 'Silly awards saved. No arguments… unless you won Most Arguments.';
}

function addKittyExpenses() {
  const categories = [
    ['ground', 'kitty-ground'],
    ['ball', 'kitty-ball'],
    ['snacks', 'kitty-snacks']
  ];
  const players = getKittyParticipants();
  const added = [];
  categories.forEach(([category, id]) => {
    const amount = Number($(`#${id}`).value);
    if (Number.isFinite(amount) && amount > 0) {
      added.push({ id: `cost-${Date.now()}-${category}`, category, amount, players, paidBy: [] });
    }
  });
  if (!added.length) {
    $('#kitty-status').textContent = 'Enter at least one cost above ₹0.';
    return;
  }
  state.kittyItems = [...state.kittyItems, ...added];
  added.forEach(item => { $(`#kitty-${item.category}`).value = '0'; });
  saveCurrentArchiveExtras();
  renderKitty();
}

function markKittyPaid(playerId) {
  state.kittyItems.forEach(item => {
    if (item.players.some(player => player.id === playerId) && !item.paidBy.includes(playerId)) item.paidBy.push(playerId);
  });
  saveCurrentArchiveExtras();
  renderKitty();
}

function makeScorecardCanvas() {
  const match = getCurrentArchive();
  if (!match) throw new Error('Finish the match before making a scorecard.');
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas images are not available in this browser.');
  context.fillStyle = '#11120f';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#d7ff3f';
  context.font = '800 30px Arial';
  context.fillText('GULLY SCOREBOARD', 70, 72);
  context.fillStyle = '#9c9e90';
  context.font = '600 18px Arial';
  context.fillText(`${sportMeta[match.sport].name}  ·  ${new Date(match.date).toLocaleDateString()}`, 72, 108);
  context.fillStyle = '#20211c';
  context.fillRect(60, 140, 1080, 250);
  context.textAlign = 'center';
  context.fillStyle = '#f5f2e7';
  context.font = '700 24px Arial';
  context.fillText(match.teams[0].name.slice(0, 30), 340, 205);
  context.fillText(match.teams[1].name.slice(0, 30), 860, 205);
  context.fillStyle = '#d7ff3f';
  context.font = '900 112px Arial';
  context.fillText(String(match.teams[0].score), 340, 330);
  context.fillStyle = '#f5f2e7';
  context.fillText('—', 600, 324);
  context.fillStyle = '#d7ff3f';
  context.fillText(String(match.teams[1].score), 860, 330);
  context.fillStyle = '#ff6938';
  context.font = '800 22px Arial';
  context.fillText(match.winnerIndex === null ? 'IT’S A DRAW!' : `${match.teams[match.winnerIndex].name} TAKE THE WIN!`, 600, 370);
  const topPlayers = match.playerStats.slice().sort((a, b) => b.runs - a.runs || b.goals - a.goals).slice(0, 4);
  context.textAlign = 'left';
  context.fillStyle = '#d7ff3f';
  context.font = '800 20px Arial';
  context.fillText('GULLY PLAYER CARD', 75, 440);
  context.fillStyle = '#f5f2e7';
  context.font = '600 18px Arial';
  topPlayers.forEach((player, index) => {
    const teamName = match.teams[player.teamIndex].name;
    context.fillText(`${player.name} · ${teamName}  |  ${player.runs} runs  ·  ${player.wickets} wkts  ·  ${player.goals} goals  ·  ${player.catches} catches`, 78, 485 + index * 36, 1040);
  });
  context.fillStyle = '#9c9e90';
  context.font = '600 14px Arial';
  context.fillText('PLAY HARD. STAY FRIENDS.', 78, 635);
  return canvas;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not render the scorecard image.')), 'image/png'));
}

async function downloadScorecard() {
  const status = $('#scorecard-status');
  try {
    const blob = await canvasToBlob(makeScorecardCanvas());
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gully-scorecard.png';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Scorecard image downloaded.';
  } catch (error) {
    console.error('Could not create scorecard:', error);
    status.textContent = error.message || 'Could not create the scorecard image.';
  }
}

async function shareScorecard() {
  const status = $('#scorecard-status');
  try {
    const blob = await canvasToBlob(makeScorecardCanvas());
    const file = new File([blob], 'gully-scorecard.png', { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: 'Gully Scorecard', text: 'Paisa vasool match!', files: [file] });
      status.textContent = 'Scorecard shared.';
    } else {
      await downloadScorecard();
      status.textContent = 'Share sheet unavailable; scorecard downloaded instead.';
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    console.error('Could not share scorecard:', error);
    status.textContent = error.message || 'Could not share the scorecard.';
  }
}

async function uploadSticker(file) {
  const status = $('#sticker-upload-status');
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    status.textContent = 'Choose an image file.';
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    status.textContent = 'That image is over 2 MB. Pick a smaller one.';
    return;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image editing is unavailable in this browser.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const image = canvas.toDataURL('image/webp', 0.72);
    if (image.length > 180000) throw new Error('This image could not be compressed small enough.');
    const fallbackCaption = file.name.replace(/\.[^.]+$/, '').slice(0, 60);
    const sticker = {
      id: `upload-${Date.now()}`,
      image,
      emoji: '',
      caption: $('#custom-sticker-caption').value.trim() || fallbackCaption || 'My sticker'
    };
    state.customStickers = [...state.customStickers, sticker].slice(-8);
    const saved = saveState();
    renderStickerShelf();
    showSticker(sticker);
    status.textContent = saved ? 'Sticker saved on this device.' : 'Sticker added for this session, but device storage is full.';
    $('#custom-sticker-caption').value = '';
  } catch (error) {
    console.error('Could not add that sticker:', error);
    status.textContent = error.message || 'Could not load that image.';
  }
  $('#sticker-upload').value = '';
}

function flipCoin() {
  const coin = $('#coin');
  coin.classList.remove('coin-flipping');
  if (!state.reducedMotion) {
    void coin.offsetWidth;
    coin.classList.add('coin-flipping');
  }
  const face = Math.random() < 0.5 ? 'Heads' : 'Tails';
  const callerIndex = Number($('#toss-caller').value);
  const winnerIndex = face === $('#toss-call').value ? callerIndex : 1 - callerIndex;
  const team = state.teams[winnerIndex];
  const captain = team.players.split(',').map(name => name.trim()).filter(Boolean)[0] || `${team.name} captain`;
  coin.querySelector('span').textContent = face === 'Heads' ? 'H' : 'T';
  $('#coin-result').textContent = `${face} — ${captain} (${team.name}) wins the toss!`;
  state.tossingTeam = callerIndex;
  state.tossCall = $('#toss-call').value;
  saveState();
}

function spinWheel(wheel, resultElement, options, emptyMessage) {
  const choices = options.map(option => option.trim()).filter(Boolean).slice(0, 12);
  if (!choices.length) {
    resultElement.textContent = emptyMessage;
    return;
  }
  const result = choices[Math.floor(Math.random() * choices.length)];
  const spinToken = String((Number(wheel.dataset.spinToken) || 0) + 1);
  wheel.dataset.spinToken = spinToken;
  wheel.classList.remove('spinning');
  if (state.reducedMotion) {
    resultElement.textContent = result;
    return;
  }
  void wheel.offsetWidth;
  wheel.classList.add('spinning');
  const rotation = (Number(wheel.dataset.rotation) || 0) + 1080 + Math.floor(Math.random() * 720);
  wheel.dataset.rotation = String(rotation);
  wheel.style.transform = `rotate(${rotation}deg)`;
  resultElement.textContent = 'And the gully decides…';
  window.setTimeout(() => {
    if (wheel.dataset.spinToken === spinToken) resultElement.textContent = result;
  }, 1800);
}

let audioContext;

function playTone(context, frequency, startDelay, duration, type = 'sine', volume = 0.2, endFrequency = frequency) {
  const start = context.currentTime + startDelay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.linearRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.025, duration / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playCrowd(context) {
  const duration = 0.8;
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = 850;
  filter.Q.value = 0.6;
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.linearRampToValueAtTime(0.18, context.currentTime + 0.15);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
}

async function playSound(name) {
  const status = $('#sound-status');
  if (state.muted) {
    status.textContent = 'Unmute with the top button to hear the soundboard.';
    return;
  }
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) {
    status.textContent = 'This browser does not support generated sound.';
    return;
  }
  try {
    audioContext = audioContext || new AudioContextType();
    if (audioContext.state === 'suspended') await audioContext.resume();
    if (name === 'dhol') {
      for (let i = 0; i < 4; i++) {
        playTone(audioContext, 130, i * 0.18, 0.14, 'triangle', 0.32, 48);
        playTone(audioContext, 230, i * 0.18 + 0.08, 0.07, 'square', 0.12, 120);
      }
    } else if (name === 'whistle') {
      playTone(audioContext, 1500, 0, 0.48, 'sine', 0.16, 2300);
      playTone(audioContext, 1850, 0.12, 0.4, 'sine', 0.12, 2400);
    } else if (name === 'crowd') {
      playCrowd(audioContext);
    } else if (name === 'horn') {
      [220, 277, 330].forEach(frequency => playTone(audioContext, frequency, 0, 0.58, 'sawtooth', 0.12));
    } else if (name === 'trombone') {
      [392, 370, 349, 330].forEach((frequency, index) => playTone(audioContext, frequency, index * 0.28, 0.33, 'triangle', 0.22, frequency - 18));
    } else if (name === 'howzaat') {
      [660, 880, 990].forEach((frequency, index) => playTone(audioContext, frequency, index * 0.12, 0.17, 'square', 0.12));
      speakCommentary('Howzaat!');
    }
    status.textContent = 'Sound played.';
  } catch (error) {
    console.error('Could not play the sound:', error);
    status.textContent = 'Sound could not play. Try tapping again.';
  }
}

document.querySelectorAll('.sport-choice').forEach(button => button.addEventListener('click', () => switchSport(button.dataset.sport)));
$('#format-fields').addEventListener('input', event => {
  if (event.target.matches('.setup-input')) {
    state.setup[event.target.dataset.key] = Number(event.target.value);
    saveState();
  }
});
$('#rule-list').addEventListener('change', event => {
  const rule = [...state.rules, ...state.customRules].find(item => item.id === event.target.dataset.rule);
  if (rule) rule.enabled = event.target.checked;
  renderScoreActions();
  saveState();
});
$('#rule-list').addEventListener('click', event => {
  const id = event.target.dataset.removeRule;
  if (id) {
    event.preventDefault();
    event.stopPropagation();
    state.customRules = state.customRules.filter(rule => rule.id !== id);
    renderRules();
    saveState();
  }
});
$('#add-rule').addEventListener('click', addCustomRule);
$('#custom-rule-input').addEventListener('keydown', event => { if (event.key === 'Enter') addCustomRule(); });
$('#random-teams').addEventListener('click', randomTeams);
$('#start-match').addEventListener('click', beginMatch);
$('#back-to-setup').addEventListener('click', showSetup);
$('#undo-button').addEventListener('click', undo);
$('#score-actions').addEventListener('click', event => {
  const button = event.target.closest('[data-kind]');
  if (button) addScore(button.dataset.kind, Number(button.dataset.value));
});
$('#special-actions').addEventListener('click', event => {
  const button = event.target.closest('[data-kind]');
  if (button) addScore(button.dataset.kind, 0);
});
$('#innings-controls').addEventListener('click', event => {
  const button = event.target.closest('[data-innings]');
  if (!button) return;
  state.currentInnings = Number(button.dataset.innings);
  state.activeTeam = (state.currentInnings - 1) % 2;
  renderScoreboard();
  saveState();
});
$('#active-player').addEventListener('change', event => {
  state.playerIndexes[state.activeTeam] = Number(event.target.value) || 0;
  saveState();
});
$('#fielding-player').addEventListener('change', event => {
  state.playerIndexes[1 - state.activeTeam] = Number(event.target.value) || 0;
  saveState();
});
$('#finish-match').addEventListener('click', finishMatch);
$('#schedule-form').addEventListener('submit', createScheduledMatch);
$('#scheduled-list').addEventListener('click', event => {
  const shareButton = event.target.closest('[data-share-schedule]');
  if (shareButton) {
    shareScheduledMatch(shareButton.dataset.shareSchedule);
    return;
  }
  const button = event.target.closest('[data-rsvp]');
  if (!button) return;
  const match = state.scheduledMatches.find(item => item.id === button.dataset.event);
  if (!match) return;
  match.rsvps[button.dataset.player] = button.dataset.rsvp;
  saveState();
  renderSchedule();
});
$('#start-live-sharing').addEventListener('click', startLiveSharing);
$('#copy-live-link').addEventListener('click', copyLiveWatchLink);
$('#shared-rsvp-yes').addEventListener('click', () => respondToSharedRsvp('yes'));
$('#shared-rsvp-no').addEventListener('click', () => respondToSharedRsvp('no'));
$('#upload-clip').addEventListener('click', uploadMatchClip);
$('#mvp-voter').addEventListener('change', renderMvpControls);
$('#cast-mvp-vote').addEventListener('click', recordMvpVote);
$('#save-awards').addEventListener('click', saveSillyAwards);
$('#points-month').addEventListener('change', event => {
  state.tableMonth = event.target.value;
  renderMonthlyTable();
  saveState();
});
$('#add-kitty-expenses').addEventListener('click', addKittyExpenses);
$('#kitty-ledger').addEventListener('click', event => {
  const button = event.target.closest('[data-kitty-player]');
  if (button) markKittyPaid(button.dataset.kittyPlayer);
});
$('#download-scorecard').addEventListener('click', downloadScorecard);
$('#share-scorecard').addEventListener('click', shareScorecard);
$('#mute-toggle').addEventListener('click', event => {
  state.muted = !state.muted;
  event.currentTarget.textContent = state.muted ? '🔇' : '🔊';
  event.currentTarget.setAttribute('aria-pressed', String(state.muted));
  if (state.muted) {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (audioContext && audioContext.state === 'running') {
      audioContext.suspend().catch(error => console.error('Could not mute sound:', error));
    }
    $('#sound-status').textContent = 'Sound is muted.';
  } else if (audioContext && audioContext.state === 'suspended') {
    audioContext.resume().catch(error => console.error('Could not resume sound:', error));
  }
  saveState();
});
$('#motion-toggle').addEventListener('click', event => {
  state.reducedMotion = !state.reducedMotion;
  document.body.classList.toggle('reduce-motion', state.reducedMotion);
  event.currentTarget.setAttribute('aria-pressed', String(state.reducedMotion));
  saveState();
});
$('#voice-toggle').addEventListener('change', event => {
  state.voiceCommentary = event.target.checked;
  if (!state.voiceCommentary && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  saveState();
});
$('#sticker-shelf').addEventListener('click', event => {
  const button = event.target.closest('[data-sticker-id]');
  if (!button) return;
  const sticker = [...builtInStickers, ...state.customStickers].find(item => item.id === button.dataset.stickerId);
  if (sticker) showSticker(sticker);
});
$('#sticker-upload').addEventListener('change', event => uploadSticker(event.target.files[0]));
$('#sound-buttons').addEventListener('click', event => {
  const button = event.target.closest('[data-sound]');
  if (button) playSound(button.dataset.sound);
});
$('#coin-flip').addEventListener('click', flipCoin);
$('#toss-caller').addEventListener('change', event => {
  state.tossingTeam = Number(event.target.value);
  saveState();
});
$('#toss-call').addEventListener('change', event => {
  state.tossCall = event.target.value;
  saveState();
});
$('#spin-dispute').addEventListener('click', () => {
  const options = $('#wheel-options').value.split(',');
  spinWheel($('#dispute-wheel'), $('#dispute-result'), options, 'Add options to the wheel.');
});
$('#spin-forfeit').addEventListener('click', () => {
  spinWheel($('.forfeit-icon'), $('#forfeit-result'), harmlessForfeits, 'No forfeit this time.');
});
$('#wheel-options').addEventListener('input', event => {
  state.disputeOptions = event.target.value;
  saveState();
});
window.addEventListener('online', updateConnection);
window.addEventListener('offline', updateConnection);
function updateConnection() {
  const pill = $('.offline-pill');
  pill.classList.toggle('offline', !navigator.onLine);
  $('#connection-label').textContent = navigator.onLine ? 'OFFLINE READY' : 'OFFLINE MODE';
}

function renderCloudSetupStatus() {
  const status = $('#schedule-cloud-status');
  const config = window.GULLY_FIREBASE_CONFIG;
  const ready = config && config.apiKey && config.authDomain && config.databaseURL && config.projectId && config.storageBucket && config.appId;
  status.replaceChildren(document.createTextNode(ready ? 'Firebase config found. Create an RSVP link to share a game.' : 'Cloud sharing is not configured. See '));
  if (!ready) {
    const link = document.createElement('a');
    link.href = 'FIREBASE_SETUP.md';
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Firebase setup';
    status.append(link, document.createTextNode('.'));
  }
}

function restoreApp() {
  $('#mute-toggle').textContent = state.muted ? '🔇' : '🔊';
  $('#mute-toggle').setAttribute('aria-pressed', String(state.muted));
  $('#motion-toggle').setAttribute('aria-pressed', String(state.reducedMotion));
  $('#voice-toggle').checked = state.voiceCommentary;
  $('#wheel-options').value = state.disputeOptions;
  document.body.classList.toggle('reduce-motion', state.reducedMotion);
  hydrateSetup();
  renderStickerShelf();
  renderTossControls();
  renderSchedule();
  renderClipUploadState();
  renderCloudSetupStatus();
  updateConnection();
  state.scheduledMatches.forEach(attachScheduleListener);
  if (state.matchActive) {
    setupView.classList.add('hidden');
    liveView.classList.remove('hidden');
    renderScoreboard();
    updateUndoButton();
    $('#finish-match').disabled = state.matchFinished;
    if (state.matchFinished) renderPostMatch();
  }
}
restoreApp();

if (sharedWatchId) {
  document.body.classList.add('watcher');
  setupView.classList.add('hidden');
  liveView.classList.remove('hidden');
  $('#live-sharing-status').textContent = 'Connecting to the live match…';
  attachSharedMatch(sharedWatchId, true);
} else if (state.liveShareId) {
  renderLiveShareLink(state.liveShareId);
  attachSharedMatch(state.liveShareId);
}
if (sharedRsvpId) {
  liveView.classList.add('hidden');
  setupView.classList.remove('hidden');
  loadSharedRsvp(sharedRsvpId);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(error => console.error('Offline support could not start:', error)));
}
