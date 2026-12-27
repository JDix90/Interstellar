import { formatAgo } from './format.ts';
import type { GameStore } from './store.ts';

/** Shows what happened while the player was away, the latest first, once they are back. */
export function setupMissed(store: GameStore): void {
  const dialog = document.getElementById('missed') as HTMLDialogElement;
  const list = document.getElementById('missedList')!;
  for (const button of dialog.querySelectorAll('button')) button.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => event.target === dialog && dialog.close());
  const render = () => {
    if (store.missed.length === 0 || dialog.open) return;
    const rows = store.missed.map(({ text, at, times }) => {
      const row = document.createElement('li');
      const when = document.createElement('small');
      when.textContent = `${formatAgo(store.now() - at)}${times > 1 ? ` · the last of ${times} like it` : ''}`;
      row.append(text, when);
      return row;
    });
    list.replaceChildren(...rows.reverse());
    store.missed = [];
    dialog.showModal();
    list.scrollTop = 0;
  };
  store.subscribe(render);
  render();
}
