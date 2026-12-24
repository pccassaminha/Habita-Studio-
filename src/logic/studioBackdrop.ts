export type LightingPreset = 'manha' | 'por_do_sol' | 'noite';
export type BackgroundPreset = 'padrao' | 'branco' | 'preto';

export interface StudioBackdropInput {
  backgroundPreset: BackgroundPreset;
  lightingPreset: LightingPreset;
  sceneVisible: boolean;
  isXrPresenting: boolean;
}

export interface StudioBackdropState {
  useBackdropDome: boolean;
  showSimulatorRoom: boolean;
  colorHex: number;
  cssColor: string;
  fogDensity: number | null;
}

export function normalizeBackgroundPreset(value: unknown): BackgroundPreset {
  if (value === 'branco' || value === 'preto' || value === 'padrao') {
    return value;
  }
  return 'padrao';
}

export function resolveStudioBackdropState(input: StudioBackdropInput): StudioBackdropState {
  const defaultHex =
    input.lightingPreset === 'por_do_sol'
      ? 0xdecbb8
      : input.lightingPreset === 'noite'
        ? 0x161d25
        : 0xe3ded4;
  const defaultFog =
    input.lightingPreset === 'por_do_sol'
      ? 0.05
      : input.lightingPreset === 'noite'
        ? 0.072
        : 0.042;

  if (!input.sceneVisible || input.isXrPresenting) {
    return {
      useBackdropDome: false,
      showSimulatorRoom: true,
      colorHex: defaultHex,
      cssColor: `#${defaultHex.toString(16).padStart(6, '0')}`,
      fogDensity: defaultFog,
    };
  }

  if (input.backgroundPreset === 'branco') {
    return {
      useBackdropDome: true,
      showSimulatorRoom: false,
      colorHex: 0xffffff,
      cssColor: '#ffffff',
      fogDensity: null,
    };
  }

  if (input.backgroundPreset === 'preto') {
    return {
      useBackdropDome: true,
      showSimulatorRoom: false,
      colorHex: 0x090b0e,
      cssColor: '#090b0e',
      fogDensity: null,
    };
  }

  return {
    useBackdropDome: false,
    showSimulatorRoom: true,
    colorHex: defaultHex,
    cssColor: `#${defaultHex.toString(16).padStart(6, '0')}`,
    fogDensity: defaultFog,
  };
}
