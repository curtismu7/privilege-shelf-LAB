// The lines the Real-or-mock modal shows (shared mode-modal; it replaces the old simulation banner). This lab is Mock only: it has no live mode,
// POST /api/mode refuses it, so the modal is given the fixed mode "mock" and no REAL line.
export const MODE_LINES = {
  mock: 'Index only: this page links to other local labs and summarizes documentation and owner tests. No tenant is connected, nothing leaves this machine and no link is opened for you; anything marked "Not verified" is UNVERIFIED, so check it before you present it.',
};
