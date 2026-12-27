import { KINDS, readFind, type Find } from './finds';
import type { Renderer } from './renderer';

const KEY = 'tide-found';

/** One of everything you have touched. */
export class Collection {
  private readonly found = new Map<number, Find>();
  private readonly renderer: Renderer;

  constructor(renderer: Renderer) {
    this.renderer = renderer;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(saved)) for (const find of saved.map(readFind)) if (find) this.found.set(find.kind, find);
    } catch {
      // Start again with an empty one.
    }
  }

  get count() {
    return this.found.size;
  }

  /** Keep the first of each kind. Returns true if this is one. */
  add(find: Find): boolean {
    if (this.found.has(find.kind)) return false;
    this.found.set(find.kind, { ...find, note: find.note && '-' });
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.found.values()]));
    } catch {
      // It lasts until the page closes.
    }
    return true;
  }

  /** Lay everything out in `list`. */
  show(list: HTMLElement) {
    list.replaceChildren(
      ...KINDS.map(({ name, about, often }, kind) => {
        const find = this.found.get(kind);
        const item = document.createElement('li');
        const picture = this.renderer.picture(kind, find?.seed ?? 3, 0.25);
        picture.setAttribute('aria-hidden', 'true');
        const title = document.createElement('strong');
        title.textContent = find ? name : 'Not found yet';
        const text = document.createElement('span');
        text.textContent = find ? about : !often ? 'Only a friend can send you one.' : often <= 1 ? 'Very few wash up.' : 'It will come.';
        if (!find) item.dataset.missing = '';
        item.append(picture, title, text);
        return item;
      }),
    );
  }
}
