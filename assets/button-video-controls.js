import { Component } from '@theme/component';

/** @extends {Component<{toggle: HTMLButtonElement, status: HTMLElement}>} */
class ButtonVideoControls extends Component {
  /** @type {HTMLVideoElement | undefined} */
  #video;
  /** @type {AbortController | undefined} */
  #events;
  /** @type {MutationObserver | undefined} */
  #observer;
  #pending = false;
  #request = 0;
  #viewport = window.matchMedia('(max-width: 749px)');
  #viewportEvents;

  connectedCallback() {
    super.connectedCallback();
    this.#connect();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#connect();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#observer?.disconnect();
    this.#viewportEvents?.abort();
    this.#releaseVideo();
  }

  #connect() {
    this.#observer?.disconnect();
    this.#viewportEvents?.abort();
    this.#viewportEvents = new AbortController();
    this.#viewport.addEventListener('change', () => this.#bindVideo(), { signal: this.#viewportEvents.signal });
    this.#releaseVideo();
    const slide = this.closest('[data-hero-image-banner], slideshow-slide');
    this.#bindVideo();
    if (!slide) return;

    // Media can change while section rendering leaves this component unchanged.
    this.#observer = new MutationObserver(() => {
      this.#bindVideo();
      if (slide.getAttribute('aria-hidden') === 'true') {
        this.#request++;
        this.#pending = false;
        this.#video?.pause();
      }
    });
    this.#observer.observe(slide, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden'] });
  }

  #releaseVideo() {
    this.#request++;
    this.#pending = false;
    this.#events?.abort();
    if (this.#video) {
      this.#video.pause();
      this.#video.controls = true;
    }
    this.#video = undefined;
  }

  #bindVideo() {
    const videos = this.closest('[data-hero-image-banner], slideshow-slide')?.querySelectorAll(
      ':scope > video.hero-image__video, :scope > .slide__image-container > video.slide__video'
    );
    const video = Array.from(videos || []).find((candidate) => {
      const container = candidate.parentElement;
      if (container?.classList.contains('container-background-image__media--mobile')) return this.#viewport.matches;
      if (container?.classList.contains('container-background-image__media--desktop')) return !this.#viewport.matches;
      return true;
    });
    const { toggle } = this.refs;
    if (!toggle || video === this.#video) return;
    this.#releaseVideo();
    toggle.hidden = !(video instanceof HTMLVideoElement);
    if (!(video instanceof HTMLVideoElement)) return;

    this.#video = video;
    video.controls = false;
    toggle.setAttribute('aria-controls', video.id);
    this.#events = new AbortController();
    const { signal } = this.#events;
    for (const event of ['playing', 'pause', 'ended', 'emptied']) {
      video.addEventListener(event, this.#syncState, { signal });
    }
    video.addEventListener('error', this.#showError, { signal });
    // Keep the slideshow's mouse drag handler from consuming this control's press.
    toggle.addEventListener('mousedown', (event) => event.stopPropagation(), { signal });
    this.#syncState();
  }

  #syncState = () => {
    const { toggle } = this.refs;
    const playing = Boolean(this.#video && !this.#video.paused && !this.#video.ended && !this.#video.error);
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.setAttribute('aria-label', (playing ? toggle.dataset.pauseLabel : toggle.dataset.playLabel) || '');
    if (playing) this.#video?.parentElement?.setAttribute('data-video-started', '');
  };

  #showError = () => {
    this.#pending = false;
    this.#syncState();
    const { status } = this.refs;
    if (status) status.textContent = status.dataset.error || '';
  };

  /** @param {Event} event - Pointer or keyboard activation of the native button. */
  async toggleVideo(event) {
    event.preventDefault();
    event.stopPropagation();
    const video = this.#video;
    if (!video) return;
    const request = ++this.#request;
    if (this.refs.status) this.refs.status.textContent = '';
    if (!video.paused || this.#pending) {
      this.#pending = false;
      video.pause();
      this.#syncState();
      return;
    }

    this.#pending = true;
    const slideshow = this.closest('slideshow-component');
    if (slideshow && typeof slideshow.pause === 'function') slideshow.pause();
    try {
      await video.play();
    } catch (error) {
      if (request === this.#request && error?.name !== 'AbortError') this.#showError();
    } finally {
      if (request === this.#request) {
        this.#pending = false;
        this.#syncState();
      }
    }
  }
}

if (!customElements.get('button-video-controls-component')) {
  customElements.define('button-video-controls-component', ButtonVideoControls);
}
