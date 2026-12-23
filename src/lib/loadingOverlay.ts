interface ActiveProcessingTask {
  id: number;
  label: string;
  subtitle?: string;
}

let nextTaskId = 1;
const activeTasks: ActiveProcessingTask[] = [];
let overlayEl: HTMLDivElement | null = null;
let labelEl: HTMLDivElement | null = null;
let subtitleEl: HTMLDivElement | null = null;

function ensureOverlayElement(): void {
  if (typeof document === 'undefined' || !document.body) return;
  if (overlayEl && document.body.contains(overlayEl)) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'habita-processing-overlay';
  backdrop.className = 'habita-processing-overlay hidden';
  backdrop.setAttribute('role', 'status');
  backdrop.setAttribute('aria-live', 'polite');
  backdrop.setAttribute('aria-busy', 'true');

  const card = document.createElement('div');
  card.className = 'habita-processing-card';

  const spinner = document.createElement('div');
  spinner.className = 'habita-spinner-ring';
  spinner.setAttribute('aria-hidden', 'true');

  const title = document.createElement('div');
  title.className = 'habita-processing-label';
  title.textContent = 'A processar...';

  const sub = document.createElement('div');
  sub.className = 'habita-processing-sub';
  sub.textContent = 'Aguarde um instante';

  card.append(spinner, title, sub);
  backdrop.append(card);
  document.body.append(backdrop);

  overlayEl = backdrop;
  labelEl = title;
  subtitleEl = sub;
}

function syncOverlayState(): void {
  if (typeof document === 'undefined' || !document.body) return;
  if (activeTasks.length === 0) {
    if (overlayEl) {
      overlayEl.classList.add('hidden');
      overlayEl.setAttribute('aria-busy', 'false');
    }
    return;
  }

  ensureOverlayElement();
  const current = activeTasks[activeTasks.length - 1];
  if (labelEl) {
    labelEl.textContent = current.label || 'A processar...';
  }
  if (subtitleEl) {
    subtitleEl.textContent = current.subtitle || 'Aguarde um instante';
  }
  if (overlayEl) {
    overlayEl.classList.remove('hidden');
    overlayEl.setAttribute('aria-busy', 'true');
  }
}

export function beginProcessing(label = 'A processar...', subtitle?: string): () => void {
  const id = nextTaskId++;
  activeTasks.push({ id, label, subtitle });
  syncOverlayState();

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const idx = activeTasks.findIndex((t) => t.id === id);
    if (idx >= 0) {
      activeTasks.splice(idx, 1);
    }
    syncOverlayState();
  };
}

export async function withProcessing<T>(
  label: string,
  task: () => Promise<T>,
  subtitle?: string,
): Promise<T> {
  const done = beginProcessing(label, subtitle);
  try {
    return await task();
  } finally {
    done();
  }
}
