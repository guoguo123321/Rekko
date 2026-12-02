import { Component } from '@theme/component';

/** @extends {Component<{video: HTMLVideoElement, toggle: HTMLButtonElement, status: HTMLElement}>} */
class JoyoVideo extends Component {
  /** @type {AbortController | undefined} */
  #events;
  /** @type {HTMLVideoElement | undefined} */
  #video;
  #request = 0;
  #pending = false;
  #carouselActive = true;

  /** @param {boolean} active - Whether this video's carousel slide is visible. */
  setCarouselActive(active) {
    if (this.#carouselActive === active) return;
    this.#carouselActive = active;
    if (!active) {
      this.#request++;
      this.#pending = false;
      this.#video?.pause();
      this.#sync();
    } else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void this.#play();
    }
  }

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
    this.#release();
  }

  #release() {
    this.#request++;
    this.#pending = false;
    this.#events?.abort();
    if (this.#video) {
      this.#video.pause();
      this.#video.controls = true;
    }
    this.#video = undefined;
  }

  #connect() {
    this.#release();
    const { video, toggle } = this.refs;
    if (!video || !toggle) return;
    this.#video = video;
    this.#events = new AbortController();
    const { signal } = this.#events;
    const mobile = window.matchMedia('(max-width: 749px)');
    const syncPoster = () => {
      const poster = (mobile.matches && this.dataset.posterMobile) || this.dataset.poster || this.dataset.posterMobile;
      if (poster) video.poster = poster;
    };
    mobile.addEventListener('change', syncPoster, { signal });
    syncPoster();
    video.controls = false;
    video.muted = true;
    toggle.hidden = toggle.dataset.showControl !== 'true';
    for (const name of ['playing', 'pause', 'ended', 'emptied']) {
      video.addEventListener(name, this.#sync, { signal });
    }
    video.addEventListener('error', this.#error, { signal });
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', () => {
      if (motion.matches) {
        this.#request++;
        this.#pending = false;
        video.pause();
        this.#sync();
      }
    }, { signal });
    this.#sync();
    if (!motion.matches && this.#carouselActive) void this.#play();
  }

  #sync = () => {
    const { toggle } = this.refs;
    const playing = Boolean(this.#video && !this.#video.paused && !this.#video.ended && !this.#video.error);
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.setAttribute('aria-label', (playing ? toggle.dataset.pauseLabel : toggle.dataset.playLabel) || '');
    // Allow manual playback when autoplay is blocked or reduced motion is enabled.
    toggle.hidden = playing && toggle.dataset.showControl !== 'true';
  };

  #error = () => {
    this.#sync();
    if (this.refs.status) this.refs.status.textContent = this.refs.status.dataset.error || '';
  };

  async #play() {
    const video = this.#video;
    if (!video) return;
    const request = ++this.#request;
    this.#pending = true;
    try {
      await video.play();
    } catch (error) {
      if (request === this.#request && error?.name !== 'AbortError') this.#error();
    } finally {
      if (request === this.#request) {
        this.#pending = false;
        this.#sync();
      }
    }
  }

  /** @param {Event} event - Native button activation, including keyboard. */
  toggleVideo(event) {
    event.preventDefault();
    if (!this.#video) return;
    if (this.refs.status) this.refs.status.textContent = '';
    if (!this.#video.paused || this.#pending) {
      this.#request++;
      this.#pending = false;
      this.#video.pause();
      this.#sync();
    } else {
      void this.#play();
    }
  }
}

if (!customElements.get('joyo-video-component')) customElements.define('joyo-video-component', JoyoVideo);
