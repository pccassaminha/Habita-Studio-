import { HabitaUI } from './ui/HabitaUI.ts';

function startApp() {
  const overlayRoot = document.getElementById('app-overlay-root');
  if (overlayRoot) {
    document.body.appendChild(overlayRoot);
    new HabitaUI(overlayRoot);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp, { once: true });
} else {
  startApp();
}
