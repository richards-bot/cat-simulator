import { SCORE } from '../game/config.js';
import { describeProgress, describeSummary } from './feedback.js';

const CHOICE_ARM_DELAY_MS = 700;
const byId = (id) => document.getElementById(id);

/**
 * Start, pause, encounter and game-over overlays.
 * handlers: { onPlay, onResume, onRestart, onChoice(choice) }.
 */
export function createScreens(handlers) {
  const screens = {
    menu: byId('screen-start'),
    paused: byId('screen-pause'),
    choice: byId('screen-choice'),
    over: byId('screen-over'),
  };
  const choiceButtons = [byId('btn-befriend'), byId('btn-fight')];
  let choiceArmed = false;
  let armTimer = 0;

  for (const node of document.querySelectorAll('.js-target')) node.textContent = SCORE.target;
  byId('btn-play').addEventListener('click', handlers.onPlay);
  byId('btn-again').addEventListener('click', handlers.onPlay);
  byId('btn-resume').addEventListener('click', handlers.onResume);
  byId('btn-restart').addEventListener('click', handlers.onRestart);

  function choose(choice) {
    if (!choiceArmed) return;
    choiceArmed = false;
    handlers.onChoice(choice);
  }
  choiceButtons[0].addEventListener('click', () => choose('befriend'));
  choiceButtons[1].addEventListener('click', () => choose('fight'));

  function armChoice() {
    // The dialog can pop up mid-chase; a short lock stops a stray jump or
    // pounce press from picking an option by accident.
    choiceArmed = false;
    for (const button of choiceButtons) button.disabled = true;
    byId('choice-dialog').focus();
    window.clearTimeout(armTimer);
    armTimer = window.setTimeout(() => {
      choiceArmed = true;
      for (const button of choiceButtons) button.disabled = false;
    }, CHOICE_ARM_DELAY_MS);
  }

  return {
    /** Shows the overlay for an app state ('menu' | 'paused' | 'choice' | 'over'), or none. */
    show(state) {
      for (const [name, element] of Object.entries(screens)) element.hidden = name !== state;
      if (state === 'choice') armChoice();
      if (state === 'paused') byId('btn-resume').focus();
      if (state === 'over') byId('btn-again').focus();
      if (state === 'menu') byId('btn-play').focus();
    },
    choose,
    setTouchMode(enabled) {
      byId('help-desktop').classList.toggle('is-secondary', enabled);
      document.querySelector('.controls-grid').classList.toggle('is-single', enabled);
    },
    /** Fills in the pause screen's notebook: what is solved, what is found, what is left. */
    showProgress(game) {
      const progress = describeProgress(game);
      byId('pause-progress').textContent = progress.heading;
      byId('pause-hints').replaceChildren(
        ...progress.lines.map((line) => {
          const item = document.createElement('li');
          item.textContent = line;
          return item;
        }),
      );
    },
    setBest(best) {
      const line = byId('start-best');
      line.hidden = !best;
      line.textContent = `🏆 Best score: ${best}`;
    },
    showSummary(summary, best, isNewBest) {
      const text = describeSummary(summary);
      byId('over-title').textContent = text.heading;
      byId('over-verdict').textContent = text.verdict;
      byId('over-score').textContent = summary.score;
      byId('over-rank').textContent = text.rank;
      byId('over-food').textContent = `${summary.foodsEaten}/${summary.foodsTotal}`;
      byId('over-mice').textContent = summary.miceCaught;
      byId('over-combo').textContent = `×${summary.bestCombo}`;
      byId('over-puzzles').textContent = `${summary.puzzlesSolved}/${summary.puzzlesTotal}`;
      byId('over-naps').textContent = `${summary.napsTaken}/${summary.napsTotal}`;
      byId('over-knocked').textContent = `${summary.knockedOff}/${summary.knockTotal}`;
      byId('over-rival').textContent = text.rival;
      byId('over-gary').textContent = text.gary;
      byId('over-litter').textContent = text.litter;
      byId('over-best').textContent = isNewBest ? `🏆 New best score: ${best}!` : `🏆 Best score: ${best}`;
    },
    fatal(message) {
      for (const element of Object.values(screens)) element.hidden = true;
      byId('fatal-text').textContent = message;
      byId('fatal').hidden = false;
    },
  };
}
