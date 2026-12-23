import DOMPurify from 'dompurify';

export interface EditableLayerInfo {
  id: string;
  label: string;
  visible: boolean;
}

export interface EditableTextInfo {
  index: number;
  roomId: string | null;
  text: string;
}

export type TapTargetKind = 'door' | 'window' | 'furniture' | 'electrical';

export class LayeredSvgController {
  private container: HTMLElement;
  private svgEl: SVGSVGElement | null = null;
  private onElementTap: ((kind: TapTargetKind, id: string) => void) | null = null;
  private onCanvasTap: (() => void) | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  public setOnElementTap(cb: ((kind: TapTargetKind, id: string) => void) | null): void {
    this.onElementTap = cb;
  }

  public setOnCanvasTap(cb: (() => void) | null): void {
    this.onCanvasTap = cb;
  }

  public mountSvg(rawSvg: string): void {
    const clean = DOMPurify.sanitize(rawSvg, {
      USE_PROFILES: { svg: true },
      ADD_ATTR: [
        'data-layer-name',
        'data-editable-text',
        'data-room-id',
        'data-room-floor',
        'data-habita-svg',
        'data-opening-id',
        'data-furniture-id',
        'data-electrical-id',
        'data-electrical-mode',
        'data-element-kind',
        'pointer-events',
        'transform',
        'style',
      ],
    });
    this.container.innerHTML = clean;
    this.svgEl = this.container.querySelector('svg');
    if (this.svgEl) {
      this.svgEl.setAttribute('width', '100%');
      this.svgEl.setAttribute('height', '100%');
      this.svgEl.style.maxHeight = '560px';
      this.svgEl.style.display = 'block';
      this.svgEl.style.touchAction = 'manipulation';
      if (this.onCanvasTap) {
        this.svgEl.style.cursor = 'zoom-in';
      }

      this.svgEl.addEventListener('click', (ev) => {
        const target = ev.target as Element | null;
        if (!target) return;
        const hit = target.closest('[data-electrical-id], [data-opening-id], [data-furniture-id]');
        if (hit && this.onElementTap) {
          const elecId = hit.getAttribute('data-electrical-id');
          const openingId = hit.getAttribute('data-opening-id');
          const furnId = hit.getAttribute('data-furniture-id');
          const kindAttr = hit.getAttribute('data-element-kind');
          if (elecId) {
            ev.stopPropagation();
            this.onElementTap('electrical', elecId);
            return;
          } else if (openingId && (kindAttr === 'door' || kindAttr === 'window')) {
            ev.stopPropagation();
            this.onElementTap(kindAttr, openingId);
            return;
          } else if (furnId) {
            ev.stopPropagation();
            this.onElementTap('furniture', furnId);
            return;
          }
        }
        if (this.onCanvasTap) {
          this.onCanvasTap();
        }
      });
    }
  }

  public getLayers(): EditableLayerInfo[] {
    if (!this.svgEl) return [];
    const groups = Array.from(this.svgEl.children).filter(
      (el): el is SVGGElement => el.tagName.toLowerCase() === 'g',
    );
    return groups.map((g, idx) => ({
      id: g.id || `layer-${idx + 1}`,
      label: g.getAttribute('data-layer-name') || g.id || `Camada ${idx + 1}`,
      visible: g.style.display !== 'none',
    }));
  }

  public toggleLayer(layerId: string, visible: boolean): void {
    if (!this.svgEl) return;
    const g = this.svgEl.querySelector(`g#${CSS.escape(layerId)}`) as SVGGElement | null;
    if (g) {
      g.style.display = visible ? 'inline' : 'none';
    }
  }

  public moveLayer(layerId: string, direction: 'up' | 'down'): void {
    if (!this.svgEl) return;
    const groups = Array.from(this.svgEl.children).filter(
      (el): el is SVGGElement => el.tagName.toLowerCase() === 'g',
    );
    const idx = groups.findIndex((g) => g.id === layerId);
    if (idx < 0) return;

    if (direction === 'up' && idx < groups.length - 1) {
      const next = groups[idx + 1];
      this.svgEl.insertBefore(next, groups[idx]);
    } else if (direction === 'down' && idx > 0) {
      const prev = groups[idx - 1];
      this.svgEl.insertBefore(groups[idx], prev);
    }
  }

  public getEditableTexts(): EditableTextInfo[] {
    if (!this.svgEl) return [];
    const nodes = Array.from(this.svgEl.querySelectorAll('text[data-editable-text="true"]'));
    return nodes.map((node, index) => ({
      index,
      roomId: node.getAttribute('data-room-id'),
      text: node.textContent ?? '',
    }));
  }

  public updateEditableText(index: number, nextValue: string): void {
    if (!this.svgEl) return;
    const nodes = Array.from(this.svgEl.querySelectorAll('text[data-editable-text="true"]'));
    const target = nodes[index];
    if (target) {
      target.textContent = nextValue;
    }
  }

  public restyleColors(wallStrokeColor: string, accentColor: string): void {
    if (!this.svgEl) return;
    const structureGroup = this.svgEl.querySelector('g#layer-estrutura');
    if (structureGroup) {
      structureGroup.querySelectorAll('rect').forEach((rect) => {
        rect.setAttribute('stroke', wallStrokeColor);
      });
    }
    const openingsGroup = this.svgEl.querySelector('g#layer-esquadrias');
    if (openingsGroup) {
      openingsGroup.querySelectorAll('line').forEach((line) => {
        if (line.getAttribute('stroke') !== '#FFFFFF' && line.getAttribute('stroke') !== 'transparent') {
          line.setAttribute('stroke', accentColor);
        }
      });
    }
  }

  public serializeSvg(): string {
    if (!this.svgEl) return '';
    return new XMLSerializer().serializeToString(this.svgEl);
  }
}
