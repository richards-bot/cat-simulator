import { RIVAL, ROUND } from '../game/config.js';
import { comboMultiplier } from '../game/scoring.js';
import { actionContext, formatTime, nearestScent, promptText, questHint, relativeBearing } from './feedback.js';

const TOAST_LIFE = 3.6;
const MAX_TOASTS = 2;
const MAX_POPUPS = 4;
const LEVEL_HINT = { up: ' ⬆ up high', down: ' ⬇ below', level: '' };
const RIVAL_TRACKED_STATES = new Set(['entering', 'waiting', 'choice', 'fight', 'friend']);
const ACTION_BUTTON = {
  eat: { label: 'Eat', icon: '🍽️' },
  bat: { label: 'Bat', icon: '🐾' },
  pickup: { label: 'Pick up', icon: '🎁' },
  give: { label: 'Give', icon: '🎁' },
  nudge: { label: 'Nudge', icon: '🐾' },
  knock: { label: 'Knock off', icon: '🐾' },
  scratch: { label: 'Scratch', icon: '🐾' },
  pounce: { label: 'Pounce', icon: '🐾' },
};

const byId = (id) => document.getElementById(id);

/** Writes to the DOM only when a value actually changes; the HUD updates every frame. */
function cached(apply) {
  let last;
  return (value) => {
    if (value === last) return;
    last = value;
    apply(value);
  };
}

function restartAnimation(element, className) {
  element.classList.remove(className);
  // Reading layout forces the browser to notice the class was removed.
  void element.offsetWidth;
  element.classList.add(className);
}

export function createHud() {
  const el = {
    score: byId('score'),
    goalBar: byId('goal-bar'),
    goalFill: byId('goal-fill'),
    goalText: byId('goal-text'),
    timer: byId('timer'),
    timerPanel: byId('timer-panel'),
    food: byId('food-count'),
    mice: byId('mouse-count'),
    puzzles: byId('puzzle-count'),
    naps: byId('nap-count'),
    knocks: byId('knock-count'),
    zoomies: byId('zoomies'),
    coach: byId('coach'),
    quest: byId('quest'),
    questArrow: byId('quest-arrow'),
    questLabel: byId('quest-label'),
    hud: byId('hud'),
    napButton: byId('btn-nap'),
    combo: byId('combo'),
    boost: byId('boost'),
    friend: byId('friend'),
    carry: byId('carry'),
    scent: byId('scent'),
    scentArrow: byId('scent-arrow'),
    scentLabel: byId('scent-label'),
    rival: byId('rival-tracker'),
    rivalArrow: byId('rival-arrow'),
    rivalLabel: byId('rival-label'),
    fight: byId('fight-hud'),
    fightHearts: byId('fight-hearts'),
    fightTimer: byId('fight-timer-fill'),
    prompt: byId('prompt'),
    popups: byId('popups'),
    toasts: byId('toasts'),
    paws: byId('paws'),
    flash: byId('hit-flash'),
    actionButton: byId('btn-action'),
    actionIcon: byId('action-icon'),
    actionText: byId('action-text'),
  };
  let touchMode = false;
  let pawPhase = 0;

  const set = {
    score: cached((value) => {
      el.score.textContent = value;
      if (value > 0) restartAnimation(el.score, 'is-bumped');
    }),
    goal: cached((text) => {
      el.goalText.textContent = text;
    }),
    goalPercent: cached((percent) => {
      el.goalFill.style.width = `${percent}%`;
      el.goalFill.classList.toggle('is-complete', percent >= 100);
    }),
    goalNow: cached((value) => el.goalBar.setAttribute('aria-valuenow', value)),
    timer: cached((text) => {
      el.timer.textContent = text;
    }),
    urgent: cached((urgent) => el.timerPanel.classList.toggle('is-urgent', urgent)),
    food: cached((text) => {
      el.food.textContent = text;
    }),
    mice: cached((text) => {
      el.mice.textContent = text;
    }),
    puzzles: cached((text) => {
      el.puzzles.textContent = text;
    }),
    naps: cached((text) => {
      el.naps.textContent = text;
    }),
    knocks: cached((text) => {
      el.knocks.textContent = text;
    }),
    zoomies: cached((text) => {
      el.zoomies.hidden = !text;
      el.zoomies.textContent = text;
    }),
    zooming: cached((zooming) => el.hud.classList.toggle('is-zooming', zooming)),
    coach: cached((text) => {
      el.coach.hidden = !text;
      el.coach.textContent = text;
    }),
    questLabel: cached((text) => {
      el.quest.hidden = !text;
      el.questLabel.textContent = text;
    }),
    questArrow: cached((visible) => {
      el.questArrow.hidden = !visible;
    }),
    napping: cached((napping) => el.hud.classList.toggle('is-napping', napping)),
    napReady: cached((ready) => el.napButton.classList.toggle('is-ready', ready)),
    combo: cached((text) => {
      el.combo.hidden = !text;
      el.combo.textContent = text;
    }),
    boost: cached((text) => {
      el.boost.hidden = !text;
      el.boost.textContent = text;
    }),
    friend: cached((visible) => {
      el.friend.hidden = !visible;
    }),
    carry: cached((text) => {
      el.carry.hidden = !text;
      el.carry.textContent = text;
    }),
    scentLabel: cached((text) => {
      el.scent.hidden = !text;
      el.scentLabel.textContent = text;
    }),
    rivalLabel: cached((text) => {
      el.rival.hidden = !text;
      el.rivalLabel.textContent = text;
    }),
    rivalFriendly: cached((friendly) => el.rival.classList.toggle('is-friend', friendly)),
    fightVisible: cached((visible) => {
      el.fight.hidden = !visible;
    }),
    hearts: cached((text) => {
      el.fightHearts.textContent = text;
    }),
    prompt: cached((text) => {
      el.prompt.hidden = !text;
      el.prompt.textContent = text;
    }),
    action: cached((kind) => {
      const { label, icon } = ACTION_BUTTON[kind];
      el.actionButton.classList.toggle('is-eat', kind !== 'pounce');
      el.actionButton.setAttribute('aria-label', label);
      el.actionIcon.textContent = icon;
      el.actionText.textContent = label;
    }),
    airborne: cached((airborne) => el.paws.classList.toggle('is-airborne', airborne)),
  };

  const arrowTurn = (bearing) => `rotate(${(bearing - Math.PI / 2).toFixed(2)}rad)`;

  function updateScore(game) {
    const { score } = game;
    set.score(score.total);
    set.goalPercent(Math.min(100, Math.round((score.total / score.target) * 100)));
    set.goalNow(Math.min(score.total, score.target));
    set.goal(score.goalReached ? 'Goal reached! ✓' : `Goal ${score.target}`);
    set.timer(formatTime(game.remaining));
    set.urgent(game.remaining <= ROUND.warningTime);
    set.food(`${game.stats.foodsEaten}/${game.foods.length}`);
    set.mice(String(game.stats.miceCaught));
    set.puzzles(`${game.stats.puzzlesSolved}/4`);
    set.naps(`${game.stats.napsTaken}/${game.naps.spots.length}`);
    set.knocks(`${game.mischief.knocked}/${game.mischief.items.length}`);
    set.zoomies(game.zoomies > 0 ? `💨 Zoomies ${Math.ceil(game.zoomies)}s` : '');
    set.zooming(game.zoomies > 0);
    set.combo(score.combo >= 1 ? `🔥 Next ×${comboMultiplier(score.combo + 1)}` : '');
    set.boost(game.boost > 0 ? `👑 Double points ${Math.ceil(game.boost)}s` : '');
    set.friend(game.rival.state === 'friend');
    const gift = game.gary.carrying;
    set.carry(gift ? `${gift.emoji} Carrying the ${gift.name}` : '');
  }

  function updateTrackers(game) {
    const { player, rival } = game;
    // Mid-fight the snack compass is noise; the space goes to the fight meter instead.
    const scent = rival.state === 'fight' ? null : nearestScent(game);
    if (scent) {
      set.scentLabel(`${scent.food.emoji} ${scent.food.name} · ${Math.max(1, Math.round(scent.distance))} m${LEVEL_HINT[scent.level]}`);
      el.scentArrow.style.transform = arrowTurn(scent.bearing);
    } else {
      set.scentLabel('');
    }
    if (RIVAL_TRACKED_STATES.has(rival.state)) {
      const distance = Math.max(1, Math.round(Math.hypot(rival.x - player.x, rival.z - player.z)));
      set.rivalLabel(`🐈 ${RIVAL.name} · ${distance} m`);
      set.rivalFriendly(rival.state === 'friend');
      el.rivalArrow.style.transform = arrowTurn(relativeBearing(player, rival));
    } else {
      set.rivalLabel('');
    }
    // The quest line names the puzzle the cat is standing at, or else points at the red dot.
    const quest = rival.state === 'fight' ? null : questHint(game);
    set.questLabel(quest ? quest.text : '');
    set.questArrow(Boolean(quest?.target));
    if (quest?.target) el.questArrow.style.transform = arrowTurn(relativeBearing(player, quest.target));
    const fighting = rival.state === 'fight';
    set.fightVisible(fighting);
    if (fighting) {
      set.hearts('♥'.repeat(Math.max(0, rival.hp)) + '♡'.repeat(RIVAL.fightHp - Math.max(0, rival.hp)));
      el.fightTimer.style.width = `${Math.max(0, (rival.fightTimer / RIVAL.fightTimeout) * 100)}%`;
    }
  }

  function updateAction(game) {
    const context = actionContext(game);
    set.action(ACTION_BUTTON[context.kind] ? context.kind : 'pounce');
    set.prompt(promptText(context, touchMode));
    set.napping(context.kind === 'napping');
    set.napReady(context.kind === 'nap');
  }

  function updatePaws(game, dt) {
    const { player } = game;
    const speed = Math.hypot(player.vx, player.vz);
    set.airborne(!player.onGround);
    if (!player.onGround || speed < 0.3) return;
    pawPhase += speed * dt * 3.4;
    el.paws.style.setProperty('--paw-left', `${(Math.sin(pawPhase) * 12).toFixed(1)}px`);
    el.paws.style.setProperty('--paw-right', `${(-Math.sin(pawPhase) * 12).toFixed(1)}px`);
  }

  return {
    update(game, dt) {
      updateScore(game);
      updateTrackers(game);
      updateAction(game);
      updatePaws(game, dt);
    },
    popup(text, tone = 'good') {
      const popup = document.createElement('div');
      popup.className = `popup popup-${tone}`;
      popup.textContent = text;
      popup.style.top = `${(el.popups.childElementCount % MAX_POPUPS) * 34}px`;
      popup.addEventListener('animationend', () => popup.remove());
      el.popups.append(popup);
      while (el.popups.childElementCount > MAX_POPUPS) el.popups.firstElementChild.remove();
    },
    toast(text) {
      const toast = document.createElement('div');
      toast.className = 'toast';
      toast.textContent = text;
      toast.style.setProperty('--toast-life', `${TOAST_LIFE}s`);
      toast.addEventListener('animationend', (event) => {
        if (event.animationName === 'toast-out') toast.remove();
      });
      el.toasts.append(toast);
      while (el.toasts.childElementCount > MAX_TOASTS) el.toasts.firstElementChild.remove();
    },
    flash() {
      restartAnimation(el.flash, 'is-active');
    },
    paws(kind) {
      restartAnimation(el.paws, kind === 'munch' ? 'is-munching' : 'is-swiping');
      el.paws.classList.remove(kind === 'munch' ? 'is-swiping' : 'is-munching');
    },
    setTouchMode(enabled) {
      touchMode = enabled;
    },
    /** The first-play tip line; '' hides it. */
    coach(text) {
      set.coach(text);
    },
    reset() {
      el.popups.replaceChildren();
      el.toasts.replaceChildren();
      el.paws.classList.remove('is-swiping', 'is-munching');
      set.napping(false);
      set.zooming(false);
    },
  };
}
