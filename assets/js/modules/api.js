import { state } from './state.js';
import {
    classifyVideoForHub,
    isYoutubeVideoId,
    normalizeThumbnailUrl,
    parsePublishDate,
} from './utils.js';

const ALL_LANGS = ['en', 'es', 'de', 'fr', 'it'];

function contentUrl(lang) {
    return `assets/data/content-${lang}.json`;
}

function ingestChannel(lang, channelKey, channel, buckets) {
    const channelName = channel.title;
    const channelColor = channel.color || '#71717a';
    const now = new Date();

    const pushVideo = (video, isScheduled, sortTs) => {
        buckets.allVideos.push({
            id: video.video_id,
            title: video.title,
            thumbnail: normalizeThumbnailUrl(video.thumbnail, video.video_id),
            date: video.published_at,
            channelName,
            channelId: channelKey,
            channelColor,
            language: lang,
            serie: video.serie,
            playlistId: video.playlist_id,
            videoType: video.video_type,
            embed: video.embed,
            searchStr: `${video.title} ${channelName} ${lang} ${video.serie || ''}`,
            isScheduled,
            sortTs,
        });
    };

    channel.videos.forEach(video => {
        const classification = classifyVideoForHub(video, now);
        if (!classification) return;
        pushVideo(video, classification.isScheduled, classification.sortTs);
    });

    if (channel.playlists) {
        Object.keys(channel.playlists).forEach(playlistId => {
            const playlistData = channel.playlists[playlistId];
            const playlistVideos = playlistData?.videos;
            const publishedInPlaylist = playlistVideos
                ? playlistVideos.filter(v => {
                    if (String(v.state || '').toLowerCase() !== 'published') return false;
                    const date = parsePublishDate(v.published_at);
                    return date && date <= now;
                })
                : [];

            if (publishedInPlaylist.length > 0) {
                const lead = publishedInPlaylist[0];
                const thumb = normalizeThumbnailUrl(lead.thumbnail, lead.video_id)
                    || (isYoutubeVideoId(lead.video_id)
                        ? `https://i.ytimg.com/vi/${encodeURIComponent(lead.video_id)}/hqdefault.jpg`
                        : lead.thumbnail);

                buckets.allPlaylists.push({
                    id: playlistData.id,
                    title: playlistData.title,
                    channelName,
                    channelId: channelKey,
                    channelColor,
                    videoCount: publishedInPlaylist.length,
                    thumbnail: thumb,
                    videos: publishedInPlaylist,
                    language: lang,
                    playlistId: playlistData.id,
                });
            }
        });
    }
}

function sortVideos() {
    state.allVideos.sort((a, b) => {
        if (a.isScheduled !== b.isScheduled) {
            return a.isScheduled ? 1 : -1;
        }
        if (a.isScheduled && b.isScheduled) {
            return a.sortTs - b.sortTs;
        }
        return b.sortTs - a.sortTs;
    });
}

async function loadLanguageData(lang) {
    if (state.loadedLangs.has(lang)) return;

    const response = await fetch(contentUrl(lang));
    if (!response.ok) throw new Error(`Failed to load content for ${lang}`);

    const data = await response.json();
    const buckets = { allVideos: state.allVideos, allPlaylists: state.allPlaylists };

    Object.keys(data).forEach(channelKey => {
        ingestChannel(lang, channelKey, data[channelKey], buckets);
    });

    state.loadedLangs.add(lang);
}

export async function fetchContent(initialLang) {
    state.allVideos = [];
    state.allPlaylists = [];
    state.loadedLangs = new Set();

    const socialsResponse = await fetch(state.SOCIALS_URL);
    state.socialsData = socialsResponse.ok ? await socialsResponse.json() : {};

    const primary = initialLang === 'all' ? 'en' : initialLang;
    await loadLanguageData(primary);

    if (initialLang === 'all') {
        await Promise.all(
            ALL_LANGS.filter(lang => lang !== primary).map(lang => loadLanguageData(lang))
        );
    }

    sortVideos();
}

export async function ensureLanguageLoaded(lang) {
    if (lang === 'all') {
        await Promise.all(ALL_LANGS.map(loadLanguageData));
        sortVideos();
        return;
    }
    await loadLanguageData(lang);
    sortVideos();
}