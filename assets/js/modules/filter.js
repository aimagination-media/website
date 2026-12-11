import { state, domElements } from './state.js';
import { translations } from './translations.js';
import {
    renderGrid,
    renderPlaylists,
    updateChannelFilters,
    updateVideoTypeFilters,
    renderConnect,
    renderComingSoon,
} from './render.js';
import { renderChannelDirectory } from './channels.js';
import {
    saveRecentSearch,
    showSearchDropdown,
    hideSearchDropdown,
    showResultCount,
    updateClearButton,
} from './searchEnhance.js';
import { getChannelDisplayName } from './utils.js';
import { ensureLanguageLoaded } from './api.js';

function videosInLanguage() {
    if (state.currentLanguage === 'all') return state.allVideos;
    return state.allVideos.filter(v => v.language === state.currentLanguage);
}

function applyChannel(items) {
    if (!state.currentChannel || state.currentChannel === 'all') return items;
    return items.filter(item => item.channelId === state.currentChannel);
}

function applyVideoType(videos) {
    if (state.currentVideoType === 'long') {
        return videos.filter(v => v.videoType && v.videoType.includes('4k') && !v.isScheduled);
    }
    if (state.currentVideoType === 'shorts') {
        return videos.filter(v => v.videoType && v.videoType.includes('short') && !v.isScheduled);
    }
    return videos.filter(v => !v.isScheduled);
}

export async function refreshContent() {
    if (state.currentLanguage !== 'all') {
        await ensureLanguageLoaded(state.currentLanguage);
    } else {
        await ensureLanguageLoaded('all');
    }

    renderChannelDirectory();

    const langVideos = videosInLanguage();
    const langPlaylists = state.currentLanguage === 'all'
        ? state.allPlaylists
        : state.allPlaylists.filter(p => p.language === state.currentLanguage);

    const channelIds = new Set(langVideos.map(v => v.channelId));
    if (state.currentChannel !== 'all' && !channelIds.has(state.currentChannel)) {
        state.currentChannel = 'all';
    }

    updateChannelFilters(langVideos);
    updateVideoTypeFilters();

    const typePool = applyVideoType(applyChannel(langVideos));
    const scheduledForLang = langVideos.filter(v => v.isScheduled);

    const t = translations[state.currentLanguage] || translations.en;

    if (state.currentChannel !== 'all') {
        const name = getChannelDisplayName(state.currentChannel, state.currentLanguage, state.socialsData);
        domElements.latestTitle.textContent = name;
    } else {
        domElements.latestTitle.textContent = t.latest;
    }

    renderGrid(typePool);
    renderPlaylists(applyChannel(langPlaylists));
    renderComingSoon(scheduledForLang);
    renderConnect();

    if (state.fuse && typeof state.fuse.setCollection === 'function') {
        state.fuse.setCollection(state.allVideos);
    }
}

export function filterByPlaylist(playlistId, playlistTitle) {
    document.querySelectorAll('#channelFilters .chip').forEach(c => c.classList.remove('active'));

    const langVideos = state.currentLanguage === 'all'
        ? state.allVideos
        : state.allVideos.filter(v => v.language === state.currentLanguage);
    const filtered = langVideos.filter(v => v.playlistId === playlistId);

    const t = translations[state.currentLanguage] || translations.en;
    domElements.latestTitle.textContent = `${t.playlist}: ${playlistTitle}`;
    document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' });
    renderGrid(filtered, true);
}

export function setupSearch() {
    if (!domElements.searchInput) return;

    let searchTimeout;

    domElements.searchInput.addEventListener('input', (e) => {
        const query = e.target.value;
        updateClearButton(query.length > 0);
        clearTimeout(searchTimeout);

        state.currentChannel = 'all';
        document.querySelectorAll('#channelFilters .chip').forEach(c => c.classList.remove('active'));
        const allChip = document.querySelector('#channelFilters [data-channel="all"]');
        if (allChip) allChip.classList.add('active');

        const t = translations[state.currentLanguage] || translations.en;

        if (!query) {
            domElements.latestTitle.textContent = t.latest;
            hideSearchDropdown();
            refreshContent();
            return;
        }

        showSearchDropdown(query);

        searchTimeout = setTimeout(() => {
            const results = state.fuse.search(query).map(result => result.item);
            if (query.trim().length >= 2) saveRecentSearch(query.trim());
            showResultCount(results.length);
            domElements.latestTitle.textContent = t.searchResults;
            document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' });
            renderGrid(results, true);
        }, 300);
    });

    domElements.searchInput.addEventListener('focus', () => {
        if (!domElements.searchInput.value) showSearchDropdown('');
    });

    document.addEventListener('click', (e) => {
        if (!domElements.searchInput.contains(e.target) && !domElements.searchDropdown.contains(e.target)) {
            hideSearchDropdown();
        }
    });

    domElements.searchClearBtn?.addEventListener('click', () => {
        domElements.searchInput.value = '';
        domElements.searchInput.dispatchEvent(new Event('input', { bubbles: true }));
        domElements.searchInput.focus();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === '/' && document.activeElement !== domElements.searchInput) {
            e.preventDefault();
            domElements.searchInput.focus();
        }
    });
}

export function setupFilters() {
    domElements.channelFilters?.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip || !chip.dataset.channel) return;
        state.currentChannel = chip.dataset.channel;
        domElements.searchInput.value = '';
        refreshContent();
    });

    domElements.videoTypeFilters?.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip || !chip.dataset.videoType) return;
        state.currentVideoType = chip.dataset.videoType;
        refreshContent();
    });
}

export function setupFilterPanel() {
    if (!domElements.filterToggle || !domElements.filterPanel) return;

    domElements.filterToggle.addEventListener('click', () => {
        const open = !state.filterPanelOpen;
        state.filterPanelOpen = open;
        domElements.filterPanel.hidden = !open;
        domElements.filterPanel.classList.toggle('is-open', open);
        domElements.filterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
}