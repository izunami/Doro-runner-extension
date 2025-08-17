const STORAGE_KEY='doroEnabled';
const checkbox = document.getElementById('toggle');
const statusEl = document.getElementById('status');

chrome.storage.sync.get({[STORAGE_KEY]: true}, v => {
  const enabled = !!v[STORAGE_KEY];
  checkbox.checked = enabled;
  statusEl.textContent = enabled ? 'Enabled' : 'Disabled';
});

checkbox.addEventListener('change', () => {
  const enabled = checkbox.checked;
  chrome.storage.sync.set({[STORAGE_KEY]: enabled});
  statusEl.textContent = enabled ? 'Enabled' : 'Disabled';
});
