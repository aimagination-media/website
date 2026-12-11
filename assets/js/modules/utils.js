export function detectLanguage() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('lang');
    if (fromQuery && ['en', 'es', 'de', 'fr', 'it', 'all'].includes(fromQuery)) {
        return fromQuery;
    }

    const storedLang = localStorage.getItem('preferredLanguage');
    if (storedLang) return storedLang;

    const browserLang = navigator.language.slice(0, 2);
    if (['es', 'de', 'fr', 'it'].includes(browserLang)) return browserLang;

    return 'en';
}

export function persistLanguage(lang) {
    if (lang && lang !== 'all') {
        localStorage.setItem('preferredLanguage', lang);
    }
    const url = new URL(window.location.href);
    if (lang === 'all') {
        url.searchParams.delete('lang');
    } else {
        url.searchParams.set('lang', lang);
    }
    window.history.replaceState({}, '', url);
}

export function getPlaylistTitle(playlistId, allPlaylists) {
    if (!playlistId) return null;
    const playlist = allPlaylists.find(p => p.id === playlistId);
    return playlist ? playlist.title : null;
}

const CHANNEL_DEV_MAP = {
    book: 'Stories',
    audiobook: 'Stories',
    gallery: 'ai_gallery',
    quiz: 'quiz',
    world_in_numbers: 'world_in_numbers',
};

const LANG_MAP = {
    en: 'English',
    es: 'Spanish',
    de: 'German',
    fr: 'French',
    it: 'Italian',
};

function findYoutubeChannel(channelId, currentLang, socialsData) {
    if (!socialsData?.youtube?.items) return null;

    const mappedDevId = CHANNEL_DEV_MAP[channelId] || channelId;
    const targetLanguage = LANG_MAP[currentLang] || 'English';

    return socialsData.youtube.items.find(item => {
        if (item.channel_dev_id !== mappedDevId) return false;
        if (item.multi_lang_channel === 'false') return true;
        return item.language === targetLanguage;
    }) || null;
}

export function getChannelDisplayName(channelId, currentLang, socialsData) {
    const channel = findYoutubeChannel(channelId, currentLang, socialsData);
    if (!channel) {
        if (channelId === 'world_in_numbers') return 'Per Capita';
        return channelId.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    }

    if (channel.display_name) return channel.display_name;

    const handle = channel.handle;
    return typeof handle === 'object' ? (handle[currentLang] || handle.en) : handle;
}

export function getChannelUrl(channelId, currentLang, socialsData) {
    const channel = findYoutubeChannel(channelId, currentLang, socialsData);
    return channel ? channel.url : null;
}

const INVALID_YT_IDS = new Set(['na', 'none', 'null']);

export function isYoutubeVideoId(videoId) {
    if (!videoId) return false;
    return !INVALID_YT_IDS.has(String(videoId).toLowerCase());
}

export function parsePublishDate(publishedAt) {
    if (!publishedAt || publishedAt === 'TBA') return null;
    const date = new Date(publishedAt);
    return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Hub feed classification: latest (published, date ≤ now or no date) vs coming soon (future).
 */
export function classifyVideoForHub(video, now = new Date()) {
    if (!isYoutubeVideoId(video.video_id)) return null;

    let state = String(video.state || '').toLowerCase();
    const date = parsePublishDate(video.published_at);

    if (state === 'scheduled' && date) {
        if (date > now) {
            return { isScheduled: true, sortTs: date.getTime() };
        }
        state = 'published';
    }

    if (state === 'uploaded' && date && date > now) {
        return { isScheduled: true, sortTs: date.getTime() };
    }

    if (state !== 'published') return null;

    if (date && date > now) {
        return { isScheduled: true, sortTs: date.getTime() };
    }

    return {
        isScheduled: false,
        sortTs: date ? date.getTime() : 0,
    };
}

export function youtubeThumbSources(videoId) {
    if (!isYoutubeVideoId(videoId)) return null;
    const id = encodeURIComponent(String(videoId));
    return {
        hq: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        maxres: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    };
}

export function normalizeThumbnailUrl(thumbnail, videoId) {
    const sources = youtubeThumbSources(videoId);
    if (!sources) return thumbnail || '';
    if (!thumbnail || /\/vi\/(na|none|null)\//i.test(thumbnail)) return sources.hq;
    return String(thumbnail).replace(/maxresdefault\.(jpg|webp)/gi, 'hqdefault.jpg');
}

export function youtubeThumbnailImgHtml({
    videoId,
    thumbnail,
    alt = '',
    className = '',
    width,
    height,
    loading = 'lazy',
}) {
    const sources = youtubeThumbSources(videoId);
    const hq = sources?.hq || normalizeThumbnailUrl(thumbnail, videoId);
    const src = normalizeThumbnailUrl(thumbnail, videoId) || hq;
    const maxres = sources?.maxres;
    const safeAlt = String(alt).replace(/"/g, '&quot;');
    const onerror = hq
        ? `this.onerror=null;if(!this.dataset.fellback){this.dataset.fellback='1';this.src='${hq}';}`
        : 'this.onerror=null;';

    const parts = [
        `src="${src}"`,
        maxres ? `srcset="${maxres} 2x"` : '',
        `alt="${safeAlt}"`,
        `loading="${loading}"`,
        `onerror="${onerror}"`,
        className ? `class="${className}"` : '',
        width ? `width="${width}"` : '',
        height ? `height="${height}"` : '',
    ].filter(Boolean);

    return `<img ${parts.join(' ')}>`;
}