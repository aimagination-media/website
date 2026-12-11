import os
import json
import datetime
from .config import (
    VAULT_PATH,
    OUTPUT_DIR,
    LANGS,
    CHANNEL_INFO,
    CHANNEL_NAME_MAPPING,
    VIDEO_CARD_FIELDS,
    HIDDEN_CHANNELS,
)
from .utils import load_cache, save_cache
from .youtube import fetch_playlist_title
from .embed import embed_status
from .parser import parse_frontmatter

def _parse_publish_date(publish_date):
    """Return a datetime, or None when the value cannot be read."""
    if isinstance(publish_date, datetime.datetime):
        return publish_date
    if isinstance(publish_date, datetime.date):
        return datetime.datetime.combine(publish_date, datetime.time.min)
    if not isinstance(publish_date, str):
        return None

    text = publish_date.strip()
    if text.endswith('Z'):
        text = text[:-1] + '+00:00'
    for fmt in ('%Y-%m-%d %H:%M:%S', '%Y-%m-%d'):
        try:
            return datetime.datetime.strptime(text, fmt)
        except ValueError:
            continue
    try:
        return datetime.datetime.fromisoformat(text)
    except ValueError:
        return None


def _clean_title(value):
    text = str(value).strip() if value is not None else ''
    if not text or text.lower() in ('na', 'untitled playlist'):
        return ''
    return text


def _publish_date_has_passed(publish_date):
    pub_dt = _parse_publish_date(publish_date)
    if pub_dt is None:
        return False
    now = datetime.datetime.now(pub_dt.tzinfo) if pub_dt.tzinfo else datetime.datetime.now()
    return pub_dt <= now


def _trim_video(video):
    return {key: video[key] for key in VIDEO_CARD_FIELDS if key in video}


def _prune_lang_payload(lang_data):
    """Drop empty channels and trim video objects for the public JSON."""
    pruned = {}
    for channel_key, channel in lang_data.items():
        if not channel.get('videos'):
            continue
        trimmed_videos = [_trim_video(v) for v in channel['videos']]
        playlists = {}
        for playlist_id, playlist in channel.get('playlists', {}).items():
            pub = [_trim_video(v) for v in playlist.get('videos', []) if v.get('state') == 'published']
            if not pub:
                continue
            playlists[playlist_id] = {
                'id': playlist['id'],
                'title': playlist.get('title') or 'Untitled Playlist',
                'videos': pub,
            }
        pruned[channel_key] = {
            'title': channel['title'],
            'description': channel.get('description', ''),
            'color': channel.get('color', '#71717a'),
            'videos': trimmed_videos,
            'playlists': playlists,
        }
    return pruned


_FEED_STATES = ('published', 'scheduled', 'uploaded')


def _apply_embed_status(data):
    """Tag feed videos with YouTube's embed answer; drop past-dated ones YouTube no longer serves."""
    feed = [
        v
        for lang in data.values()
        for channel in lang.values()
        for v in channel['videos']
        if str(v.get('state', '')).lower() in _FEED_STATES and len(str(v.get('video_id') or '')) == 11
    ]
    status = embed_status(v['video_id'] for v in feed)
    for v in feed:
        s = status.get(v['video_id'])
        if s:
            v['embed'] = s
    for lang in data.values():
        for channel in lang.values():
            keep = lambda v: not (v.get('embed') == 'gone' and _publish_date_has_passed(v.get('release_date')))
            channel['videos'] = [v for v in channel['videos'] if keep(v)]
            for playlist in channel['playlists'].values():
                playlist['videos'] = [v for v in playlist['videos'] if keep(v)]


def scan_vault():
    data = {lang: {} for lang in LANGS}

    playlist_cache = load_cache()
    cache_updated = False
    _failed_playlists = set()  # run-local: don't refetch an unreachable ID per-video

    print(f"Scanning vault at: {VAULT_PATH}")
    
    for root, dirs, files in os.walk(VAULT_PATH):
        for file in files:
            if not file.endswith('.md'):
                continue
                
            file_path = os.path.join(root, file)
            
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    content = f.read()
                    
                meta, _ = parse_frontmatter(content)
                
                if not meta:
                    continue
                
                # Check required fields
                if 'video_id' not in meta or 'language' not in meta or 'channel' not in meta:
                    continue
                
                # Normalize language
                lang_map = {'spanish': 'es', 'english': 'en', 'german': 'de', 'french': 'fr', 'italian': 'it'}
                lang = meta['language'].lower()
                lang = lang_map.get(lang, lang)
                
                if lang not in data:
                    continue
                    
                # Determine Channel Display Name
                # Priority: frontmatter channel_public_name > CHANNEL_NAME_MAPPING > CHANNEL_INFO > fallback
                channel_key = meta['channel'].lower()
                if channel_key in HIDDEN_CHANNELS:
                    continue
                channel_display_name = (
                    meta.get('channel_public_name') or 
                    CHANNEL_NAME_MAPPING.get(channel_key, {}).get(lang) or
                    CHANNEL_INFO.get(channel_key, {}).get(lang, {}).get('title') or 
                    channel_key.capitalize()
                )

                if channel_key not in data[lang]:
                    # Create channel entry if it doesn't exist
                    # Try to get info from CHANNEL_INFO, fallback to defaults
                    info = CHANNEL_INFO.get(channel_key, {})
                    lang_info = info.get(lang, {})
                    
                    data[lang][channel_key] = {
                        'title': channel_display_name,
                        'description': lang_info.get('description', ''),
                        'color': info.get('color', '#71717a'), # Default Zinc
                        'videos': [],
                        'playlists': {}
                    }
                else:
                    # Update title if public name is present (priority)
                    if meta.get('channel_public_name'):
                        data[lang][channel_key]['title'] = meta['channel_public_name']
                
                # Process State and Date
                state = meta.get('state', 'draft')
                publish_date = meta.get('publish_date')
                
                # Past-due scheduled videos are published on the site. Vault notes
                # stay as written — rewriting them would reformat production frontmatter.
                video_id = meta.get('video_id')
                has_youtube_id = bool(video_id) and str(video_id).lower() not in ('na', 'none', 'null')
                if str(state).lower() == 'scheduled' and publish_date and has_youtube_id:
                    if _publish_date_has_passed(publish_date):
                        state = 'published'
                
                # Construct Video Object
                video = {
                    'title': meta.get('title', 'Untitled'),
                    'video_id': meta['video_id'],
                    'thumbnail': f"https://img.youtube.com/vi/{meta['video_id']}/hqdefault.jpg", # hqdefault is more reliable than maxres
                    'duration': meta.get('video_duration', '00:00'),
                    'published_at': str(publish_date) if publish_date else 'TBA',
                    'state': state,
                    'release_date': str(publish_date) if publish_date else None,
                    'serie': meta.get('serie', 'na'),
                    'sub_serie': meta.get('sub_serie', 'na'),
                    'playlist_id': meta.get('playlist_id'),
                    'video_type': meta.get('video_type', 'unknown')
                }
                
                # Add to Channel Videos
                data[lang][channel_key]['videos'].append(video)
                
                # Add to Playlists
                playlist_id = meta.get('playlist_id')
                playlist_title = (
                    _clean_title(meta.get('playlist_name'))
                    or _clean_title(meta.get('playlist'))
                    or _clean_title(meta.get('serie'))
                )

                if playlist_id:
                    # Auto-fetch title if the note does not carry one
                    if not playlist_title:
                        if playlist_id in playlist_cache:
                            playlist_title = playlist_cache[playlist_id]
                        elif playlist_id in _failed_playlists:
                            playlist_title = ''  # already failed this run, skip
                        else:
                            print(f"Fetching title for playlist: {playlist_id}")
                            fetched_title = fetch_playlist_title(playlist_id)
                            if fetched_title:
                                playlist_title = fetched_title
                                playlist_cache[playlist_id] = fetched_title
                                cache_updated = True
                            else:
                                _failed_playlists.add(playlist_id)
                    
                    playlists = data[lang][channel_key]['playlists']
                    if playlist_id not in playlists:
                        playlists[playlist_id] = {
                            'id': playlist_id,
                            'title': playlist_title or 'Untitled Playlist',
                            'videos': []
                        }
                    elif playlist_title and playlists[playlist_id]['title'] == 'Untitled Playlist':
                        playlists[playlist_id]['title'] = playlist_title
                    playlists[playlist_id]['videos'].append(video)
                    
            except Exception as e:
                print(f"Error processing file {file_path}: {e}")

    # Save cache if updated
    if cache_updated:
        save_cache(playlist_cache)

    # Sort videos by date
    for lang in data:
        for channel in data[lang]:
            # Sort all videos
            data[lang][channel]['videos'].sort(
                key=lambda x: x['published_at'] if x['published_at'] != 'TBA' else '9999-99-99', 
                reverse=True
            )
            # Sort playlists videos
            for playlist_id in data[lang][channel]['playlists']:
                data[lang][channel]['playlists'][playlist_id]['videos'].sort(
                    key=lambda x: x['published_at'] if x['published_at'] != 'TBA' else '9999-99-99'
                )

    _apply_embed_status(data)

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    for lang in LANGS:
        payload = _prune_lang_payload(data[lang])
        out_path = os.path.join(OUTPUT_DIR, f'content-{lang}.json')
        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump(payload, f, indent=2, ensure_ascii=False)
        print(f"Successfully generated {out_path} ({len(payload)} channels)")
