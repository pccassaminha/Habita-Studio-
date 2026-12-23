import * as xb from 'xrblocks';
import {
  HabitaXRScene,
  type BackgroundPreset,
  type LightingPreset,
  type MaquetteViewMode,
} from './HabitaXRScene.ts';
import type { FloorPlanSpec } from '../logic/floorplan.ts';

export interface XRRuntimeInitialState {
  floorPlan: FloorPlanSpec;
  activeFloorIndex: number;
  lighting: LightingPreset;
  background: BackgroundPreset;
  cameraView: MaquetteViewMode;
  sceneVisible: boolean;
  overlayRoot: HTMLElement | null;
  onWalkRoomChanged: (roomId: string | null) => void;
}

export async function bootHabitaXRRuntime(
  initialState: XRRuntimeInitialState,
): Promise<HabitaXRScene> {
  const scene = new HabitaXRScene();
  scene.setWalkRoomChangedListener(initialState.onWalkRoomChanged);
  scene.updateFloorPlan(initialState.floorPlan);
  scene.setLightingPreset(initialState.lighting);
  scene.setBackgroundPreset(initialState.background);
  scene.setCameraView(initialState.cameraView);
  scene.setActiveFloor(initialState.activeFloorIndex);
  scene.setSceneVisible(initialState.sceneVisible);

  xb.add(scene);
  await xb.init(new xb.Options());

  if (initialState.overlayRoot && initialState.overlayRoot.parentElement === document.body) {
    document.body.appendChild(initialState.overlayRoot);
  }

  return scene;
}
