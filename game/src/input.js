// input.js — mouse and keyboard, translated into plain intentions.
// The controller in main.js decides what each intention means; this file
// only knows where clicks landed and which keys were pressed.

export function bindInput(stage, handlers) {
  stage.addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-action]');
    if (actionButton) {
      handlers.onAction(actionButton.dataset.action, actionButton.dataset);
      return;
    }
    const handCard = event.target.closest('[data-hand-index]');
    if (handCard) {
      handlers.onHandCard(Number(handCard.dataset.handIndex));
      return;
    }
    const target = event.target.closest('[data-target]');
    if (target) {
      handlers.onTarget(target.dataset.target);
      return;
    }
    const board = event.target.closest('[data-board]');
    if (board) handlers.onBoard(board.dataset.board);
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key >= '1' && key <= '7') handlers.onHandCard(Number(key) - 1);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      handlers.onAim(key === 'ArrowRight' ? 1 : -1);
    } else if (key === 'Enter') handlers.onConfirm();
    else if (key === ' ') {
      event.preventDefault();
      handlers.onAction('end-turn', {});
    } else if (key === 'Escape') handlers.onCancel();
    else if (key.toLowerCase() === 'p') handlers.onAction('pause', {});
    else if (key.toLowerCase() === 'm') handlers.onAction('mute', {});
    else if (key.toLowerCase() === 'r') handlers.onAction('restart', {});
  });
}
