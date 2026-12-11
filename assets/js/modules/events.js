import { state, domElements } from './state.js';
import { updateUIText, expandAllPlaylists, resetPlaylistPreview } from './render.js';
import { refreshContent } from './filter.js';
import { persistLanguage } from './utils.js';
import { langNames } from './translations.js';

function setLanguageUiActive(lang) {
    domElements.langOptions?.forEach(o => {
        o.classList.toggle('active', o.dataset.value === lang);
    });
    document.querySelectorAll('.lang-chip').forEach(chip => {
        const on = chip.dataset.value === lang;
        chip.classList.toggle('active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const langLabel = document.querySelector('#langBtn span');
    if (langLabel) {
        langLabel.textContent = langNames[lang] || 'English';
    }
}

async function applyLanguage(value) {
    state.currentLanguage = value;
    persistLanguage(value);
    resetPlaylistPreview();
    setLanguageUiActive(value);
    updateUIText();
    await refreshContent();
}

export function setupLanguageSelector() {
    domElements.langBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        domElements.langDropdown?.classList.toggle('show');
        const open = domElements.langDropdown?.classList.contains('show');
        domElements.langBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    document.addEventListener('click', () => {
        domElements.langDropdown?.classList.remove('show');
        domElements.langBtn?.setAttribute('aria-expanded', 'false');
    });

    const onPick = async (e, value) => {
        e.stopPropagation();
        domElements.langDropdown?.classList.remove('show');
        await applyLanguage(value);
    };

    domElements.langOptions?.forEach(opt => {
        opt.addEventListener('click', (e) => onPick(e, opt.dataset.value));
    });

    document.querySelectorAll('.lang-chip').forEach(chip => {
        chip.addEventListener('click', (e) => onPick(e, chip.dataset.value));
    });
}

export function setupPlaylistShowAll() {
    document.getElementById('showAllPlaylists')?.addEventListener('click', () => {
        expandAllPlaylists();
    });
}

export function setupHeroActions() {
    document.getElementById('browseCta')?.addEventListener('click', () => {
        document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' });
    });
    document.getElementById('channelsCta')?.addEventListener('click', () => {
        document.getElementById('channels')?.scrollIntoView({ behavior: 'smooth' });
    });
}

export function setupVideoTypeFilters() {
    /* handled in setupFilters */
}