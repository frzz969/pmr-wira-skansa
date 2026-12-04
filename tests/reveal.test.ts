import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeElement {
  isVisible = false;
  attrs: Record<string, string> = {};
  classList = {
    contains: (name: string) => name === 'is-visible' && this.isVisible,
    add: (name: string) => { if (name === 'is-visible') this.isVisible = true; },
    remove: (name: string) => { if (name === 'is-visible') this.isVisible = false; },
  };
  parentNode: unknown = null;
  matches(selector: string) {
    return selector === '[data-reveal]' && this.attrs['data-reveal'] !== undefined;
  }
  querySelectorAll() { return []; }
  setAttribute(name: string, value: string) { this.attrs[name] = value; }
  getAttributeNames() { return Object.keys(this.attrs); }
}

class FakeRoot {
  constructor(private items: FakeElement[]) {}
  querySelectorAll(selector: string) {
    if (selector === '[data-reveal]') return this.items;
    return [];
  }
}

describe('syncReveal', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalIntersectionObserver = (globalThis as any).IntersectionObserver;
  const originalHTMLElement = (globalThis as any).HTMLElement;

  beforeEach(() => {
    vi.resetModules();
    (globalThis as any).HTMLElement = FakeElement;
  });

  afterEach(() => {
    (globalThis as any).window = originalWindow;
    (globalThis as any).document = originalDocument;
    (globalThis as any).IntersectionObserver = originalIntersectionObserver;
    (globalThis as any).HTMLElement = originalHTMLElement;
  });

  it('reveals pending elements immediately when reduced motion is preferred', async () => {
    (globalThis as any).window = {
      __pmrMainLoaded: true,
      matchMedia: () => ({ matches: true }),
    };
    (globalThis as any).document = { body: { dataset: { base: '/' } }, documentElement: { classList: { add() {} } } };
    (globalThis as any).IntersectionObserver = class { observe() {} unobserve() {} };

    const { syncReveal } = await import('../src/scripts/main');
    const el = new FakeElement();
    el.attrs['data-reveal'] = '';
    syncReveal(new FakeRoot([el]) as any);

    expect(el.isVisible).toBe(true);
  });

  it('reveals pending elements when IntersectionObserver is unavailable', async () => {
    (globalThis as any).window = {
      __pmrMainLoaded: true,
      matchMedia: () => ({ matches: false }),
    };
    (globalThis as any).document = { body: { dataset: { base: '/' } }, documentElement: { classList: { add() {} } } };
    delete (globalThis as any).IntersectionObserver;

    const { syncReveal } = await import('../src/scripts/main');
    const el = new FakeElement();
    el.attrs['data-reveal'] = '';
    syncReveal(new FakeRoot([el]) as any);

    expect(el.isVisible).toBe(true);
  });

  it('observes pending elements when observer is available', async () => {
    const observed: unknown[] = [];
    (globalThis as any).window = {
      __pmrMainLoaded: true,
      matchMedia: () => ({ matches: false }),
    };
    (globalThis as any).document = { body: { dataset: { base: '/' } }, documentElement: { classList: { add() {} } } };
    (globalThis as any).IntersectionObserver = class {
      observe(target: unknown) { observed.push(target); }
      unobserve() {}
    };

    const { syncReveal } = await import('../src/scripts/main');
    const el = new FakeElement();
    el.attrs['data-reveal'] = '';
    syncReveal(new FakeRoot([el]) as any);

    expect(observed.length).toBe(1);
    expect(observed[0]).toBe(el);
    expect(el.isVisible).toBe(false);
  });
});
