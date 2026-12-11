import { state, domElements } from './state.js';
import { translations, langNames } from './translations.js';
import {
    getPlaylistTitle,
    getChannelDisplayName,
    getChannelUrl,
    isYoutubeVideoId,
    youtubeThumbnailImgHtml,
} from './utils.js';
import { filterByPlaylist } from './filter.js';
import { updateTimeline, setMonthReveal, updateActiveState } from './timeline.js';

export function updateUIText() {
    const t = translations[state.currentLanguage] || translations['en'];

    if (domElements.featuredTitle) domElements.featuredTitle.textContent = t.featured;
    if (domElements.latestTitle) domElements.latestTitle.textContent = t.latest;
    if (domElements.comingSoonTitle) domElements.comingSoonTitle.textContent = t.comingSoon;
    if (domElements.channelsTitle) domElements.channelsTitle.textContent = t.channels;
    if (domElements.connectTitle) domElements.connectTitle.textContent = t.connect;
    if (domElements.heroMission) domElements.heroMission.textContent = t.heroMission;
    if (domElements.searchInput) domElements.searchInput.placeholder = t.searchPlaceholder;

    const allChip = document.querySelector('.chip[data-channel="all"]');
    if (allChip) allChip.textContent = t.all;

    const langLabel = document.querySelector('#langBtn span');
    if (langLabel) langLabel.textContent = langNames[state.currentLanguage] || 'English';

    const filterToggleLabel = document.getElementById('filterToggleLabel');
    if (filterToggleLabel) filterToggleLabel.textContent = t.filterLabel;

    const showAllBtn = document.getElementById('showAllPlaylists');
    if (showAllBtn && !showAllBtn.hidden) {
        showAllBtn.textContent = t.showAllPlaylists || 'Show all playlists';
    }
}

const PLAYLIST_PREVIEW_LIMIT = 6;
let playlistsExpanded = false;
let lastPlaylistList = [];

export function resetPlaylistPreview() {
    playlistsExpanded = false;
}

function appendPlaylistCard(playlist) {
        const card = document.createElement('div');
        card.className = `series-card accent-${playlist.channelId}`;

        card.onclick = (e) => {
            if (e.target.closest('.series-link')) return;
            filterByPlaylist(playlist.id, playlist.title);
        };

        const linkHtml = playlist.id
            ? `<a href="https://www.youtube.com/playlist?list=${playlist.id}" target="_blank" class="series-link" title="Open in YouTube">
                 <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
               </a>`
            : '';

        const channelDisplayName = getChannelDisplayName(playlist.channelId, state.currentLanguage, state.socialsData);

        card.innerHTML = `
            <div class="series-thumbnail-stack">
                ${youtubeThumbnailImgHtml({ videoId: playlist.videos?.[0]?.video_id, thumbnail: playlist.thumbnail, alt: playlist.title })}
                <div class="series-count-badge">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                    </svg>
                    ${playlist.videoCount}
                </div>
                ${linkHtml}
            </div>
            <div class="series-content">
                <span class="channel-tag">${channelDisplayName}</span>
                <h3 class="series-title">${playlist.title}</h3>
                <div class="series-meta">${playlist.videoCount} Videos</div>
            </div>
        `;
    domElements.seriesGrid.appendChild(card);
}

export function renderPlaylists(playlistList) {
    if (!domElements.seriesGrid) return;

    lastPlaylistList = playlistList;
    domElements.seriesGrid.innerHTML = '';
    domElements.seriesGrid.classList.toggle('playlists-grid--strip', playlistList.length > 0);

    const block = document.getElementById('playlistsBlock');
    if (block) block.hidden = playlistList.length === 0;

  const showAll = playlistsExpanded || playlistList.length <= PLAYLIST_PREVIEW_LIMIT
        ? playlistList
        : playlistList.slice(0, PLAYLIST_PREVIEW_LIMIT);

    showAll.forEach(playlist => appendPlaylistCard(playlist));

    const showAllBtn = document.getElementById('showAllPlaylists');
    if (showAllBtn) {
        const hasMore = playlistList.length > PLAYLIST_PREVIEW_LIMIT;
        showAllBtn.hidden = !hasMore || playlistsExpanded;
        const t = translations[state.currentLanguage] || translations.en;
        showAllBtn.textContent = t.showAllPlaylists || 'Show all playlists';
    }
}

export function expandAllPlaylists() {
    playlistsExpanded = true;
    renderPlaylists(lastPlaylistList);
}

const PAGE_SIZE = 24;

let pendingVideos = [];
let renderedCount = 0;
let lastMonthLabel = null;
let gridIsFiltered = false;
let appending = false;
let sentinel = null;
let sentinelObserver = null;
let headerObserver = null;

function videoDateParts(dateStr) {
    if (!dateStr || dateStr === 'TBA') return null;
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    return {
        year: String(date.getFullYear()),
        month: date.toLocaleString('default', { month: 'short' }),
        label: date.toLocaleString('default', { month: 'long', year: 'numeric' }),
        display: date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }),
    };
}

function buildVideoCard(video, index) {
    const parts = videoDateParts(video.date);
    const isFeatured = (!gridIsFiltered && index < 2) ? 'featured' : '';
    const isScheduled = video.isScheduled ? 'scheduled' : '';
    const card = document.createElement('article');
    card.className = `video-card ${isFeatured} ${isScheduled} accent-${video.channelId}`;
    if (parts) {
        card.dataset.year = parts.year;
        card.dataset.month = parts.month;
    }

    const dateStr = parts ? parts.display : '';
    const thumbHtml = youtubeThumbnailImgHtml({ videoId: video.id, thumbnail: video.thumbnail, alt: video.title });
    const shortAttr = video.videoType && video.videoType.includes('short') ? ' short' : '';
    const mediaContent = video.isScheduled
        ? `<div class="scheduled-thumbnail">
             ${thumbHtml}
             <div class="scheduled-overlay">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
             </div>
           </div>`
        : (isYoutubeVideoId(video.id) && video.embed === 'off'
            ? `<a class="watch-on-youtube" href="https://www.youtube.com/${shortAttr ? 'shorts/' : 'watch?v='}${video.id}" target="_blank" rel="noopener" aria-label="Watch on YouTube: ${video.title}">
                 ${thumbHtml}
                 <span class="watch-on-youtube__play" aria-hidden="true"><svg viewBox="0 0 68 48"><path d="M66.52 7.74a8.6 8.6 0 0 0-6-6.06C55.27.3 34 .3 34 .3s-21.27 0-26.52 1.38a8.6 8.6 0 0 0-6 6.06A89.6 89.6 0 0 0 0 24a89.6 89.6 0 0 0 1.48 16.26 8.6 8.6 0 0 0 6 6.06C12.73 47.7 34 47.7 34 47.7s21.27 0 26.52-1.38a8.6 8.6 0 0 0 6-6.06A89.6 89.6 0 0 0 68 24a89.6 89.6 0 0 0-1.48-16.26z" fill="#f00"/><path d="M45 24 27 14v20" fill="#fff"/></svg></span>
               </a>`
            : isYoutubeVideoId(video.id)
            ? `<lite-youtube videoid="${video.id}" posterquality="hqdefault"${shortAttr} playlabel="Play: ${video.title}" params="controls=1&modestbranding=1&rel=0"></lite-youtube>`
            : `<div class="scheduled-thumbnail">${thumbHtml}</div>`);

    const channelDisplayName = getChannelDisplayName(video.channelId, video.language, state.socialsData);
    const channelUrl = getChannelUrl(video.channelId, video.language, state.socialsData);
    const channelLinkHtml = channelUrl
        ? `<a href="${channelUrl}" target="_blank" class="channel-link-icon" title="Visit Channel">
             <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
           </a>`
        : '';

    card.innerHTML = `
        ${mediaContent}
        <div class="card-content">
            <div class="card-meta">
                <span class="channel-tag">
                    ${channelDisplayName}
                    ${channelLinkHtml}
                </span>
                ${dateStr ? `<span class="video-date">${dateStr}</span>` : ''}
                ${video.isScheduled ? '<span class="scheduled-badge">Scheduled</span>' : ''}
            </div>
            <h3 class="card-title">${video.title}</h3>
            ${video.playlistId ? `<div class="series-meta">Playlist: <a href="https://www.youtube.com/playlist?list=${video.playlistId}" target="_blank" class="playlist-link">${getPlaylistTitle(video.playlistId, state.allPlaylists) || 'Unknown Playlist'}</a></div>` : ''}
        </div>
    `;
    return { card, parts };
}

function ensureObservers() {
    if (!sentinel) {
        sentinel = document.createElement('button');
        sentinel.type = 'button';
        sentinel.className = 'grid-sentinel';
        sentinel.addEventListener('click', () => appendChunk());
    }
    if (!sentinelObserver) {
        sentinelObserver = new IntersectionObserver((entries) => {
            if (entries.some(entry => entry.isIntersecting)) appendChunk();
        }, { rootMargin: '600px 0px' });
    }
    if (!headerObserver) {
        headerObserver = new IntersectionObserver((entries) => {
            const hit = entries
                .filter(entry => entry.isIntersecting)
                .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
            if (!hit) return;
            updateActiveState(hit.target.dataset.year, hit.target.dataset.month);
        }, { rootMargin: '-90px 0px -65% 0px', threshold: 0 });
    }
}

function updateSentinelText() {
    if (!sentinel) return;
    const t = translations[state.currentLanguage] || translations['en'];
    const pattern = t.showingCount || 'Showing {shown} of {total}';
    sentinel.textContent = pattern
        .replace('{shown}', String(renderedCount))
        .replace('{total}', String(pendingVideos.length));
}

function sentinelNeedsMore() {
    if (!sentinel || !sentinel.isConnected) return false;
    if (!domElements.videoGrid) return false;
    return sentinel.getBoundingClientRect().top < window.innerHeight + 600;
}

function observeNewHeaders() {
    ensureObservers();
    domElements.videoGrid.querySelectorAll('.grid-header:not([data-watched])').forEach(header => {
        header.dataset.watched = '1';
        headerObserver.observe(header);
    });
}

function retireSentinel() {
    if (sentinelObserver && sentinel) sentinelObserver.unobserve(sentinel);
    if (sentinel && sentinel.isConnected) sentinel.remove();
}

function appendChunk() {
    if (appending || renderedCount >= pendingVideos.length) {
        if (renderedCount >= pendingVideos.length) retireSentinel();
        return;
    }
    appending = true;
    const firstPage = renderedCount === 0;
    try {
        do {
            const end = Math.min(renderedCount + PAGE_SIZE, pendingVideos.length);
            const fragment = document.createDocumentFragment();
            for (let index = renderedCount; index < end; index++) {
                const { card, parts } = buildVideoCard(pendingVideos[index], index);
                if (parts && parts.label !== lastMonthLabel) {
                    lastMonthLabel = parts.label;
                    const header = document.createElement('div');
                    header.className = 'grid-header';
                    header.dataset.year = parts.year;
                    header.dataset.month = parts.month;
                    header.innerHTML = `<h3>${parts.label}</h3>`;
                    fragment.appendChild(header);
                }
                fragment.appendChild(card);
            }
            renderedCount = end;
            if (!sentinel.isConnected) domElements.videoGrid.appendChild(sentinel);
            domElements.videoGrid.insertBefore(fragment, sentinel);
            updateSentinelText();
            if (renderedCount >= pendingVideos.length) {
                retireSentinel();
                break;
            }
        } while (sentinelNeedsMore());
    } finally {
        appending = false;
    }
    observeNewHeaders();
    if (firstPage) {
        const first = domElements.videoGrid.querySelector('.grid-header');
        if (first) updateActiveState(first.dataset.year, first.dataset.month);
    }
}

function revealMonth(year, month) {
    const selector = `.grid-header[data-year="${year}"][data-month="${month}"]`;
    let hops = 0;
    while (!domElements.videoGrid.querySelector(selector) && renderedCount < pendingVideos.length && hops < 80) {
        const before = renderedCount;
        appendChunk();
        if (renderedCount === before) break;
        hops++;
    }
}

setMonthReveal(revealMonth);

export function renderGrid(videos, isFiltered = false) {
    pendingVideos = videos;
    renderedCount = 0;
    lastMonthLabel = null;
    gridIsFiltered = isFiltered;
    domElements.videoGrid.innerHTML = '';
    if (window.scrollY > 240) window.scrollTo({ top: 0 });

    if (videos.length === 0) {
        domElements.videoGrid.innerHTML = `
            <div class="loading-state">
                <p>${(translations[state.currentLanguage] || translations['en']).noVideos}</p>
            </div>
        `;
        updateTimeline([]);
        retireSentinel();
        return;
    }

    ensureObservers();
    updateTimeline(videos);
    sentinelObserver.observe(sentinel);
    appendChunk();
}

function socialItemMatchesLang(item, filterLang) {
    if (filterLang === 'all' || !item.language) return true;
    return item.language === filterLang;
}

export function renderComingSoon(videos) {
    const grid = domElements.comingSoonGrid;
    const section = document.getElementById('comingSoon');
    if (!grid || !section) return;

    const scheduled = videos.filter(v => v.isScheduled);
    grid.innerHTML = '';

    if (scheduled.length === 0) {
        section.hidden = true;
        return;
    }

    section.hidden = false;
    scheduled.forEach(video => {
        const card = document.createElement('article');
        card.className = `coming-card accent-${video.channelId}`;
        const dateStr = video.date && video.date !== 'TBA'
            ? new Date(video.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
            : 'TBA';
        const channelName = getChannelDisplayName(video.channelId, video.language, state.socialsData);

        card.innerHTML = `
            <div class="coming-card__thumb">
                ${youtubeThumbnailImgHtml({ videoId: video.id, thumbnail: video.thumbnail, alt: '', width: 320, height: 180 })}
            </div>
            <div class="coming-card__body">
                <p class="coming-card__meta"><span>${channelName}</span> · <time>${dateStr}</time></p>
                <h3 class="coming-card__title">${video.title}</h3>
            </div>
        `;
        grid.appendChild(card);
    });
}

export function renderConnect() {
    const target = domElements.connectGrid;
    if (!target) return;
    target.innerHTML = '';
    renderSocialsInto(target);
}

export function renderSocials() {
    if (!domElements.socialsGrid) return;
    domElements.socialsGrid.innerHTML = '';
    renderSocialsInto(domElements.socialsGrid);
}

function renderSocialsInto(container) {
    const t = translations[state.currentLanguage] || translations['en'];

    // Icons
    const icons = {
        patreon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>',
        youtube: '<path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"></path><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>',
        instagram: '<rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>',
        tiktok: '<path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"></path>'
    };

    const createHeader = (sectionTitle, type) => {
        const header = document.createElement('h3');
        header.className = `social-group-header accent-${type}`;
        header.innerHTML = `
            <span class="icon-wrapper icon-${type}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="24" height="24">
                    ${icons[type]}
                </svg>
            </span>
            ${sectionTitle}
        `;
        return header;
    };

    const createCard = (item, type) => {
        const card = document.createElement('a');
        card.href = item.url;
        card.target = '_blank';
        card.className = `social-card card-${type} accent-${type}`;

        // Create Banner (like video thumbnail)
        const banner = document.createElement('div');
        banner.className = 'social-banner';
        if (item.logo) {
            const logo = document.createElement('img');
            logo.className = 'social-logo';
            logo.src = item.logo;
            logo.alt = '';
            banner.appendChild(logo);
        } else {
            banner.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                ${icons[type]}
            </svg>
        `;
        }

        // Create Card Content (like video card content)
        const content = document.createElement('div');
        content.className = 'card-content';

        // Card Meta (platform tag + language if applicable)
        const meta = document.createElement('div');
        meta.className = 'card-meta';

        const platformTag = document.createElement('span');
        platformTag.className = `social-platform-tag tag-${type}`;
        platformTag.textContent = type.toUpperCase();
        meta.appendChild(platformTag);

        if (item.language) {
            const langBadge = document.createElement('span');
            langBadge.className = 'lang-badge';
            langBadge.textContent = item.language.toUpperCase();
            meta.appendChild(langBadge);
        }

        content.appendChild(meta);

        // Handle (like video title)
        const handle = document.createElement('h3');
        handle.className = 'social-handle';
        const handleText = typeof item.handle === 'object' ? item.handle[state.currentLanguage] || item.handle.en : item.handle;
        handle.textContent = handleText;
        content.appendChild(handle);

        // Description (if available)
        if (item.description) {
            const desc = document.createElement('p');
            desc.className = 'social-desc';
            const descText = typeof item.description === 'object' ? item.description[state.currentLanguage] || item.description.en : item.description;
            desc.textContent = descText;
            content.appendChild(desc);
        }

        // CTA for Patreon
        if (type === 'patreon' && item.cta) {
            const cta = document.createElement('div');
            cta.className = 'social-cta';
            const ctaText = typeof item.cta === 'object' ? item.cta[state.currentLanguage] || item.cta.en : item.cta;
            cta.textContent = `→ ${ctaText}`;
            content.appendChild(cta);
        }

        card.appendChild(banner);
        card.appendChild(content);
        return card;
    };

    // Helper to create section wrapper with independent grid
    const createSectionWrapper = (sectionTitle, type, items) => {
        const section = document.createElement('div');
        section.className = 'social-section';

        // Add header
        section.appendChild(createHeader(sectionTitle, type));

        // Create grid container for cards
        const grid = document.createElement('div');
        grid.className = 'social-section-grid';

        // Add all cards to this section's grid
        items.forEach(item => {
            grid.appendChild(createCard(item, type));
        });

        section.appendChild(grid);
        return section;
    };

    // Render each section with its own independent grid
    const lang = state.currentLanguage;

    const filterItems = items => items.filter(item => socialItemMatchesLang(item, lang));

    if (state.socialsData.patreon?.items?.length) {
        container.appendChild(createSectionWrapper(t.patreonTitle || 'Support Us', 'patreon', state.socialsData.patreon.items));
    }

    if (state.socialsData.youtube?.items?.length) {
        const items = filterItems(state.socialsData.youtube.items);
        if (items.length) container.appendChild(createSectionWrapper(t.youtubeTitle, 'youtube', items));
    }

    if (state.socialsData.tiktok?.items?.length) {
        const items = filterItems(state.socialsData.tiktok.items);
        if (items.length) container.appendChild(createSectionWrapper(t.tiktokTitle, 'tiktok', items));
    }

    if (state.socialsData.instagram?.items?.length) {
        const items = filterItems(state.socialsData.instagram.items);
        if (items.length) container.appendChild(createSectionWrapper(t.instagramTitle, 'instagram', items));
    }

    const emailCard = document.createElement('a');
    emailCard.href = 'mailto:aimagination.media@gmail.com';
    emailCard.className = 'connect-email';
    emailCard.innerHTML = `<span>${t.contactEmailLabel}</span><strong>aimagination.media@gmail.com</strong>`;
    container.appendChild(emailCard);
}

export function updateChannelFilters(videos) {
    // Collect unique channel IDs
    const channelIds = new Set();
    videos.forEach(v => channelIds.add(v.channelId));

    const allBtn = document.createElement('button');
    allBtn.className = `chip${state.currentChannel === 'all' ? ' active' : ''}`;
    const t = translations[state.currentLanguage] || translations['en'];
    allBtn.textContent = t.all;
    allBtn.dataset.channel = 'all';

    domElements.channelFilters.innerHTML = '';
    domElements.channelFilters.appendChild(allBtn);

    // Build a map from channelId to display name
    const channelDisplayMap = {};
    channelIds.forEach(channelId => {
        channelDisplayMap[channelId] = getChannelDisplayName(channelId, state.currentLanguage, state.socialsData);
    });

    // Sort by display name and create buttons
    Array.from(channelIds).sort((a, b) =>
        channelDisplayMap[a].localeCompare(channelDisplayMap[b])
    ).forEach(channelId => {
        const btn = document.createElement('button');
        btn.className = `chip accent-${channelId}${state.currentChannel === channelId ? ' active' : ''}`;
        btn.textContent = channelDisplayMap[channelId];
        btn.dataset.channel = channelId;
        domElements.channelFilters.appendChild(btn);
    });
}

export function updateVideoTypeFilters() {
    if (!domElements.videoTypeFilters) return;

    const t = translations[state.currentLanguage] || translations['en'];

    // Counts follow the selected channel so the chip matches the grid.
    const langVideos = (state.currentLanguage === 'all' ? state.allVideos : state.allVideos.filter(v => v.language === state.currentLanguage))
        .filter(v => state.currentChannel === 'all' || v.channelId === state.currentChannel);
    const allCount = langVideos.filter(v => !v.isScheduled).length;
    const longCount = langVideos.filter(v => v.videoType && v.videoType.includes('4k') && !v.isScheduled).length;
    const shortsCount = langVideos.filter(v => v.videoType && v.videoType.includes('short') && !v.isScheduled).length;

    domElements.videoTypeFilters.innerHTML = '';

    const types = [
        { value: 'all', label: `${t.allVideos} (${allCount})` },
        { value: 'long', label: `${t.videosLongFormat} (${longCount})` },
        { value: 'shorts', label: `${t.shorts} (${shortsCount})` },
    ];

    types.forEach(type => {
        const btn = document.createElement('button');
        btn.className = `chip ${state.currentVideoType === type.value ? 'active' : ''}`;
        btn.textContent = type.label;
        btn.dataset.videoType = type.value;
        domElements.videoTypeFilters.appendChild(btn);
    });
}
