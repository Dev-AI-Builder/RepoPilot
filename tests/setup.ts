import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { clearGitHubCache } from '../src/services/github/cache';

beforeEach(() => {
  clearGitHubCache();
  window.localStorage.clear();
});

if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
}
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
window.scrollTo = () => {};
