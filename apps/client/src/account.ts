import { NAME_MAX_LENGTH, PASSWORD_MAX, PASSWORD_MIN } from '@galaxy/shared';
import type { Answer, GameLink } from './net.ts';
import type { GameStore, Shut } from './store.ts';

// Who is playing: the card that is there before anybody is, where a pilot is
// started or opened, and the one where a pilot is saved under a name and
// password so that they can be opened on another device.

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

type View = 'start' | 'code' | 'signin' | 'recover';

/** What the first card says for each reason to be there. */
const WORDS: Record<Shut, { title: string; text: string; fresh?: string }> = {
  new: { title: 'The Long Tide', text: 'Start a pilot of your own, or sign in to one you have saved.', fresh: 'New pilot' },
  switch: { title: 'Sign in', text: '' },
  invite: { title: 'This galaxy is by invitation', text: 'Enter the code you were given to start playing. If you have saved a pilot here, sign in instead.' },
  lost: { title: 'Your pilot is not here', text: 'This game server does not know the pilot this browser has. It may be running with another save, or have been started afresh. If you changed your password on another device, sign in again. Nothing has been thrown away: your pilot opens again as soon as the server has them.', fresh: 'New pilot' },
  'signed-out': { title: 'Signed out', text: 'Sign in to carry on, on this device or any other.', fresh: 'New pilot' },
  removed: { title: 'You are not in the game', text: '', fresh: 'New pilot' },
  busy: { title: 'Not just now', text: '' },
  moved: { title: 'A new galaxy', text: '' },
};

/** Whether what is typed could be read on its way: at home that is as good as nobody, but it should be known. */
const inTheOpen = (): boolean => location.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

/** Runs a form that asks the server something, with its button resting and its answer below it. */
function asks(form: HTMLFormElement, why: HTMLElement, ask: () => Promise<Answer>, then: (answer: Extract<Answer, { ok: true }>) => void): void {
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    why.hidden = true;
    const answer = await ask();
    button.disabled = false;
    if (answer.ok) return then(answer);
    why.textContent = answer.message;
    why.hidden = false;
  });
}

/** Shows a recovery code, with a button that copies it where the browser lets it. */
function showCode(code: string, at: HTMLElement, copy: HTMLButtonElement): void {
  at.textContent = code;
  copy.hidden = !navigator.clipboard;
  copy.textContent = 'Copy';
  copy.onclick = () => void navigator.clipboard.writeText(code).then(() => (copy.textContent = 'Copied'), () => (copy.hidden = true));
}

/** The card that starts or opens a pilot while there is none. */
export function setupGate(store: GameStore, link: GameLink): void {
  const card = el('gate');
  const why = el('gateWhy');
  const code = el<HTMLInputElement>('gateCode');
  const forms: Record<Exclude<View, 'start'>, HTMLFormElement> = { code: el('gateForm'), signin: el('signForm'), recover: el('recoverForm') };
  let view: View = 'start';
  /** The reason the card last showed, and whether it is showing a new recovery code, which must not be lost. */
  let was: Shut | null = null;
  let telling = false;

  for (const id of ['signName', 'recoverName']) el<HTMLInputElement>(id).maxLength = NAME_MAX_LENGTH;
  for (const id of ['signPassword', 'recoverPassword']) el<HTMLInputElement>(id).maxLength = PASSWORD_MAX;
  el<HTMLInputElement>('recoverPassword').minLength = PASSWORD_MIN;

  const turnTo = (to: View) => {
    view = to;
    why.hidden = true;
    render();
    if (to !== 'start') forms[to].querySelector('input')!.focus();
  };

  function render(): void {
    // It stays while something is being tried, so that it does not flicker.
    if (store.link === 'connecting' && !telling) return;
    const { shut } = store;
    const open = telling || store.link === 'barred';
    document.body.classList.toggle('barred', open);
    card.hidden = !open;
    if (!open) return void (was = null);
    if (shut && shut !== was && !telling) {
      was = shut;
      view = shut === 'invite' ? 'code' : shut === 'switch' ? 'signin' : 'start';
      why.textContent = store.barred;
      why.hidden = store.barred === '';
    }
    const words = WORDS[was ?? 'new'];
    const entering = view === 'signin' || view === 'recover';
    el('gateTitle').textContent = telling ? 'Your new recovery code' : view === 'signin' ? 'Sign in' : view === 'recover' ? 'Set a new password' : words.title;
    const text = telling ? 'Your new password is set, and every other device has been signed out. The old code no longer works. Keep this one: it is shown only now.'
      : view === 'signin' ? (link.leaves() ?? '')
      : view === 'recover' ? 'The recovery code was shown when the pilot was saved. It works once, and you are given a new one.'
      : words.text;
    el('gateText').textContent = text;
    el('gateText').hidden = text === '';
    el('gateOpen').hidden = telling || !entering || !inTheOpen();
    el('gateTold').hidden = !telling;
    for (const [name, form] of Object.entries(forms)) form.hidden = telling || name !== view;
    el('gateActs').hidden = telling || entering;
    el('gateNew').hidden = !words.fresh || view !== 'start';
    el('gateNew').textContent = words.fresh ?? '';
    el('gateSign').hidden = was === 'moved';
    el('gateEarlier').hidden = was !== 'new' && was !== 'signed-out' || !link.earlier();
    el('gateAgain').hidden = was !== 'lost' && was !== 'busy';
  }

  el('gateNew').addEventListener('click', () => link.start());
  el('gateSign').addEventListener('click', () => turnTo('signin'));
  el('gateEarlier').addEventListener('click', () => link.resume());
  el('gateAgain').addEventListener('click', () => {
    was = null;
    link.resume();
  });
  el('signForgot').addEventListener('click', () => {
    el<HTMLInputElement>('recoverName').value = el<HTMLInputElement>('signName').value;
    turnTo('recover');
  });
  el('recoverBack').addEventListener('click', () => turnTo('signin'));
  el('signBack').addEventListener('click', () => (was === 'switch' ? link.resume() : turnTo(was === 'invite' ? 'code' : 'start')));
  forms.code.addEventListener('submit', (event) => {
    event.preventDefault();
    was = null;
    link.enter(code.value);
  });
  asks(forms.signin, why, () => link.signIn(el<HTMLInputElement>('signName').value, el<HTMLInputElement>('signPassword').value), () => location.reload());
  asks(forms.recover, why, () => link.recover(el<HTMLInputElement>('recoverName').value, el<HTMLInputElement>('recoverCode').value, el<HTMLInputElement>('recoverPassword').value), ({ recovery }) => {
    if (!recovery) return location.reload();
    telling = true;
    showCode(recovery, el('gateRecovery'), el('gateCopy'));
    render();
  });
  el('gateOn').addEventListener('click', () => location.reload());
  store.subscribe(render);
  render();
}

/** The card where a pilot is saved, and what can be done once they are. Returns what opens it. */
export function setupAccount(store: GameStore, link: GameLink): () => void {
  const card = el<HTMLDialogElement>('account');
  const why = el('accountWhy');
  const name = el<HTMLInputElement>('saveName');
  let recovery: string | null = null;
  let changing = false;
  let claiming = false;
  let said = '';
  name.maxLength = NAME_MAX_LENGTH;
  for (const id of ['savePassword', 'oldPassword', 'newPassword']) el<HTMLInputElement>(id).maxLength = PASSWORD_MAX;
  for (const id of ['savePassword', 'newPassword']) el<HTMLInputElement>(id).minLength = PASSWORD_MIN;

  function render(): void {
    const saved = store.login !== null;
    el('empireSaved').textContent = saved ? `Saved as ${store.login}. Sign in with that name on any device.` : 'Not saved yet: only this browser can open this pilot.';
    el('accountBtn').textContent = saved ? 'Account' : 'Save your pilot';
    el('accountBtn').classList.toggle('primary', !saved);
    el('empireBtn').classList.toggle('unsaved', !saved);
    if (!card.open) return;
    const telling = recovery !== null;
    if (store.admin !== 'open') claiming = false;
    const idle = !changing && !claiming;
    el('accountTitle').textContent = telling ? `Saved as ${store.login}` : !saved ? 'Save your pilot' : changing ? 'Change your password' : claiming ? 'Run this game' : 'Your account';
    el('accountText').textContent = telling ? 'Keep this recovery code somewhere safe. If you forget your password it is the only way back in, and it is shown only now.'
      : !saved ? 'Choose a name and password to sign in with. They open this pilot, with everything you have, on any computer or phone.'
      : changing ? 'Every other device will be signed out.'
      : claiming ? 'Enter the admin code from the window the game server runs in. Whoever has it looks after this galaxy and its pilots.'
      : `${said}You sign in as ${store.login}. Use that name and your password on another device to play this same pilot there.`;
    el('accountTold').hidden = !telling;
    el('saveForm').hidden = telling || saved;
    el('changeForm').hidden = telling || !saved || !changing;
    el('claimForm').hidden = telling || !saved || !claiming;
    el('accountActs').hidden = telling || !saved || !idle;
    el('claimBtn').hidden = store.admin !== 'open';
    el('adminLink').hidden = store.admin !== 'yes';
    el('accountElse').hidden = telling || saved;
    el('accountOpen').hidden = telling || (saved && !changing) || !inTheOpen();
  }

  function open(): void {
    recovery = null;
    changing = false;
    claiming = false;
    said = '';
    why.hidden = true;
    name.value = store.me?.name ?? '';
    for (const id of ['savePassword', 'oldPassword', 'newPassword']) el<HTMLInputElement>(id).value = '';
    if (!card.open) card.showModal();
    render();
  }

  asks(el('saveForm'), why, () => link.secure(name.value, el<HTMLInputElement>('savePassword').value), (answer) => {
    recovery = answer.recovery;
    if (recovery) showCode(recovery, el('accountRecovery'), el('accountCopy'));
    render();
  });
  asks(el('changeForm'), why, () => link.password(el<HTMLInputElement>('oldPassword').value, el<HTMLInputElement>('newPassword').value), () => {
    changing = false;
    said = 'Your password is changed. ';
    render();
  });
  el('changeBtn').addEventListener('click', () => {
    changing = true;
    said = '';
    el<HTMLInputElement>('changeName').value = store.login ?? '';
    render();
    el('oldPassword').focus();
  });
  asks(el('claimForm'), why, () => link.claim(el<HTMLInputElement>('claimCode').value), () => {
    claiming = false;
    el<HTMLInputElement>('claimCode').value = '';
    said = 'You look after this galaxy now. ';
    render();
  });
  el('claimBtn').addEventListener('click', () => {
    claiming = true;
    said = '';
    render();
    el('claimCode').focus();
  });
  el('claimBack').addEventListener('click', open);
  el('changeBack').addEventListener('click', open);
  el('signOut').addEventListener('click', () => {
    card.close();
    link.signOut();
  });
  el('otherPilot').addEventListener('click', () => {
    card.close();
    link.leave();
  });
  el('accountDone').addEventListener('click', () => card.close());
  el('accountBtn').addEventListener('click', open);
  card.querySelector('.icon')!.addEventListener('click', () => card.close());
  // A click outside closes it, but never on a code that is shown only once.
  card.addEventListener('click', (event) => event.target === card && recovery === null && card.close());
  card.addEventListener('cancel', (event) => recovery !== null && event.preventDefault());
  store.subscribe(() => {
    if (card.open && store.link === 'barred') card.close();
    render();
  });
  render();
  return open;
}
