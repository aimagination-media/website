import { state } from './state.js';
import { translations } from './translations.js';

const LANG_TO_NAME = {
    en: 'English',
    es: 'Spanish',
    de: 'German',
    fr: 'French',
    it: 'Italian',
};

function localizedText(value, lang) {
    if (value && typeof value === 'object') return value[lang] || value.en || '';
    return value || '';
}

function matchesLanguageFilter(item, filterLang) {
    if (filterLang === 'all') return true;
    if (item.lang_code) return item.lang_code === filterLang;
    const name = LANG_TO_NAME[filterLang];
    return item.language === name;
}

function channelTitle(item, lang) {
    if (item.display_name) return item.display_name;
    return localizedText(item.handle, lang);
}

function channelMonogram(item, lang) {
    const name = channelTitle(item, lang);
    if (name === 'Per Capita') return 'PC';
    const words = name.split(/\s+/).filter(w => w.length > 0);
    if (words.length >= 2) {
        return (words[0][0] + words[1][0]).toUpperCase();
    }
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return 'AI';
}

export function renderChannelDirectory() {
    const grid = document.getElementById('channelsGrid');
    if (!grid || !state.socialsData?.youtube?.items) return;

    const lang = state.currentLanguage === 'all' ? 'en' : state.currentLanguage;
    const t = translations[lang] || translations.en;

    const items = state.socialsData.youtube.items.filter(item => matchesLanguageFilter(item, state.currentLanguage));

    grid.innerHTML = '';

    if (items.length === 0) {
        grid.innerHTML = `<p class="hub-empty">${t.noChannels || 'No channels for this language yet.'}</p>`;
        return;
    }

    items.forEach(item => {
        const accent = item.accent || '#a855f7';
        const card = document.createElement('article');
        card.className = 'channel-card';
        card.style.setProperty('--channel-accent', accent);

        const logoHtml = item.logo
            ? `<img src="${item.logo}" alt="" class="channel-card__logo" loading="lazy" width="48" height="48">`
            : `<div class="channel-card__logo channel-card__monogram" aria-hidden="true">${channelMonogram(item, lang)}</div>`;

        card.innerHTML = `
            ${logoHtml}
            <div class="channel-card__body">
                <p class="channel-card__lang">${item.language}</p>
                <h3 class="channel-card__title">${channelTitle(item, lang)}</h3>
                <p class="channel-card__desc">${localizedText(item.description, lang)}</p>
                <a class="channel-card__cta" href="${item.url}" target="_blank" rel="noopener noreferrer">${t.subscribe}</a>
            </div>
        `;
        grid.appendChild(card);
    });
}