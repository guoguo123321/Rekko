import { Component } from '@theme/component';
import { sectionRenderer } from '@theme/section-renderer';

/** Updates only Blog center's articles, retaining tag focus and merchant styling. */
class BlogCenter extends Component {
  #request;

  connectedCallback() {
    super.connectedCallback();
    this.#enhanceTags();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#cancel();
    this.#enhanceTags();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#cancel();
  }

  #enhanceTags() {
    for (const tag of this.querySelectorAll('.blog-center__tag')) {
      tag.setAttribute('role', 'button');
      if (tag.hasAttribute('aria-current') || !tag.hasAttribute('aria-pressed')) {
        tag.setAttribute('aria-pressed', String(tag.hasAttribute('aria-current')));
      }
      // These controls change local content rather than the current page.
      tag.removeAttribute('aria-current');
    }
  }

  #cancel() {
    this.#request?.abort();
    this.#request = undefined;
    this.removeAttribute('aria-busy');
  }

  /** @param {KeyboardEvent} event */
  handleTagKeydown(event) {
    const target = event.composedPath?.()[0] ?? event.target;
    const tag = target instanceof Element ? target.closest('.blog-center__tag') : null;
    if (event.key !== ' ' || !(tag instanceof HTMLAnchorElement)) return;
    event.preventDefault();
    tag.click();
  }

  /** @param {MouseEvent} event */
  async selectTag(event) {
    // Component routes this handler through the nav and proxies event.target to it.
    const target = event.composedPath?.()[0] ?? event.target;
    const tag = target instanceof Element ? target.closest('.blog-center__tag') : null;
    if (!(tag instanceof HTMLAnchorElement) || !this.contains(tag)) return;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();

    this.#cancel();
    const request = new AbortController();
    this.#request = request;
    const status = this.querySelector('[data-blog-center-status]');
    this.setAttribute('aria-busy', 'true');
    if (status) status.textContent = status.dataset.loading;

    try {
      const url = new URL(tag.href);
      let html;
      if (this.dataset.sectionId) {
        html = await sectionRenderer.getSectionHTML(this.dataset.sectionId, false, url, request.signal);
      } else {
        // A homepage instance has a different ID from the blog template's instance.
        const response = await fetch(url, { signal: request.signal });
        if (!response.ok) throw new Error('Blog request failed');
        html = await response.text();
      }
      if (request.signal.aborted || this.#request !== request) return;

      const document = new DOMParser().parseFromString(html, 'text/html');
      const source = [...document.querySelectorAll('blog-center-component')].find(
        (component) => component.dataset.blogUrl === this.dataset.blogUrl
      );
      if (!source) throw new Error('Blog center response missing');

      const feature = this.querySelector('.blog-center__feature');
      const recent = this.querySelector('.blog-center__recent');
      const nextFeature = source.querySelector('.blog-center__feature');
      const nextRecent = source.querySelector('.blog-center__recent');
      if (!feature || !recent) throw new Error('Blog center targets missing');

      // Preserve the current instance's configurable title and reading-time choice.
      const showReadTime = this.dataset.showReadTime === 'true';
      if (nextFeature) {
        if (!showReadTime) nextFeature.querySelector('.blog-center__read-time')?.remove();
        feature.innerHTML = nextFeature.innerHTML;
      } else {
        const empty = document.createElement('p');
        empty.className = 'blog-center__empty';
        empty.textContent = this.dataset.noResults;
        feature.replaceChildren(empty);
      }
      const list = recent.querySelector('.blog-center__list');
      const nextList = nextRecent?.querySelector('.blog-center__list');
      if (list) {
        list.innerHTML = nextList?.innerHTML ?? '';
        list.scrollTop = 0;
      }
      recent.hidden = !nextRecent || nextRecent.hidden;
      for (const button of this.querySelectorAll('.blog-center__tag')) {
        button.setAttribute('aria-pressed', String(button === tag));
      }
      if (status) status.textContent = status.dataset.updated.replace('{{ tag }}', tag.textContent.trim());
    } catch (error) {
      if (!request.signal.aborted && this.#request === request && status) status.textContent = status.dataset.error;
    } finally {
      if (this.#request === request) {
        this.#request = undefined;
        this.removeAttribute('aria-busy');
      }
    }
  }
}

if (!customElements.get('blog-center-component')) customElements.define('blog-center-component', BlogCenter);
