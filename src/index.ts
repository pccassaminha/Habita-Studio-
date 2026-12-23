import * as xb from 'xrblocks';
import { HabitaXRScene } from './scene/HabitaXRScene.ts';
import { HabitaUI } from './ui/HabitaUI.ts';

document.addEventListener('DOMContentLoaded', async () => {
  const scene = new HabitaXRScene();

  xb.add(scene);
  await xb.init(new xb.Options());

  const overlayRoot = document.getElementById('app-overlay-root');
  if (overlayRoot) {
    document.body.appendChild(overlayRoot);
    new HabitaUI(overlayRoot, scene);
  }
});
