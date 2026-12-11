import { state, domElements } from './modules/state.js';
import { detectLanguage } from './modules/utils.js';
import { translations } from './modules/translations.js';
import { fetchContent } from './modules/api.js';
import { updateUIText } from './modules/render.js';
import { refreshContent, setupSearch, setupFilters, setupFilterPanel } from './modules/filter.js';
import { setupLanguageSelector, setupHeroActions, setupPlaylistShowAll } from './modules/events.js';
import { initBranding } from './modules/branding.js';
import { showVideoSkeleton } from './modules/skeleton.js';

function setActiveLanguageOption(lang) {
    domElements.langOptions?.forEach(opt => {
        opt.classList.toggle('active', opt.dataset.value === lang);
    });
    document.querySelectorAll('.lang-chip').forEach(chip => {
        const on = chip.dataset.value === lang;
        chip.classList.toggle('active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
}

async function initPortfolio() {
    try {
        state.currentLanguage = detectLanguage();
        setActiveLanguageOption(state.currentLanguage);
        updateUIText();
        initBranding();

        showVideoSkeleton(domElements.videoGrid, 8);

        await fetchContent(state.currentLanguage);

        state.fuse = new Fuse(state.allVideos, {
            keys: ['title', 'channelName', 'language', 'serie', 'searchStr'],
            threshold: 0.3,
        });

        setupSearch();
        setupFilters();
        setupFilterPanel();
        setupLanguageSelector();
        setupPlaylistShowAll();
        setupHeroActions();

        const backToTopBtn = document.getElementById('backToTop');
        backToTopBtn?.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        await refreshContent();
    } catch (error) {
        console.error('Init Error:', error);
        if (domElements.videoGrid) {
            const t = translations[state.currentLanguage] || translations.en;
            domElements.videoGrid.innerHTML = `
                <div class="loading-state">
                    <p>⚠️ ${t.loadError || 'Unable to load content.'}</p>
                    <p class="text-muted text-sm">${error.message}</p>
                </div>
            `;
        }
    }
}

document.addEventListener('DOMContentLoaded', initPortfolio);