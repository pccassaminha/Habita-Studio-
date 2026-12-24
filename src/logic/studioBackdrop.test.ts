import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBackgroundPreset,
  resolveStudioBackdropState,
} from './studioBackdrop.ts';

describe('studioBackdrop', () => {
  it('normalizes unknown presets back to padrao', () => {
    assert.equal(normalizeBackgroundPreset('branco'), 'branco');
    assert.equal(normalizeBackgroundPreset('preto'), 'preto');
    assert.equal(normalizeBackgroundPreset('padrao'), 'padrao');
    assert.equal(normalizeBackgroundPreset('azul'), 'padrao');
    assert.equal(normalizeBackgroundPreset(null), 'padrao');
  });

  it('enables opaque white studio backdrop dome and hides simulator living room for branco', () => {
    const state = resolveStudioBackdropState({
      backgroundPreset: 'branco',
      lightingPreset: 'manha',
      sceneVisible: true,
      isXrPresenting: false,
    });
    assert.equal(state.useBackdropDome, true);
    assert.equal(state.showSimulatorRoom, false);
    assert.equal(state.colorHex, 0xffffff);
    assert.equal(state.cssColor, '#ffffff');
    assert.equal(state.fogDensity, null);
  });

  it('enables opaque dark studio backdrop dome and hides simulator living room for preto', () => {
    const state = resolveStudioBackdropState({
      backgroundPreset: 'preto',
      lightingPreset: 'por_do_sol',
      sceneVisible: true,
      isXrPresenting: false,
    });
    assert.equal(state.useBackdropDome, true);
    assert.equal(state.showSimulatorRoom, false);
    assert.equal(state.colorHex, 0x090b0e);
    assert.equal(state.cssColor, '#090b0e');
    assert.equal(state.fogDensity, null);
  });

  it('keeps default simulator living room visible and disables backdrop dome for padrao', () => {
    const state = resolveStudioBackdropState({
      backgroundPreset: 'padrao',
      lightingPreset: 'noite',
      sceneVisible: true,
      isXrPresenting: false,
    });
    assert.equal(state.useBackdropDome, false);
    assert.equal(state.showSimulatorRoom, true);
    assert.equal(state.colorHex, 0x161d25);
    assert.ok(typeof state.fogDensity === 'number' && state.fogDensity > 0);
  });

  it('disables studio dome during active headset AR presentation or when 3D scene is hidden', () => {
    const xrActive = resolveStudioBackdropState({
      backgroundPreset: 'branco',
      lightingPreset: 'manha',
      sceneVisible: true,
      isXrPresenting: true,
    });
    assert.equal(xrActive.useBackdropDome, false);
    assert.equal(xrActive.showSimulatorRoom, true);

    const hidden = resolveStudioBackdropState({
      backgroundPreset: 'preto',
      lightingPreset: 'manha',
      sceneVisible: false,
      isXrPresenting: false,
    });
    assert.equal(hidden.useBackdropDome, false);
    assert.equal(hidden.showSimulatorRoom, true);
  });
});
