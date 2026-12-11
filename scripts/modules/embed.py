"""Ask YouTube whether each video can play inside another site.

YouTube's oEmbed endpoint answers 200 for a public, embeddable video, 401 when
the owner switched embedding off, 403 for a private or not-yet-public video and
404 for one that is gone. The hub shows an inline player only for 'ok'; an 'off'
video becomes a thumbnail that opens YouTube, and a 'gone' video whose date has
passed is dropped from the feed.
"""
import json
import os
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from .config import EMBED_CACHE_PATH

_OK_TTL = 24 * 3600
_OTHER_TTL = 3600  # below the 2 h publish timer, so a premiere is re-checked next run
_URL = 'https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={}&format=json'


def _probe(video_id):
    try:
        with urllib.request.urlopen(_URL.format(video_id), timeout=10):
            return 'ok'
    except urllib.error.HTTPError as exc:
        if exc.code == 401:
            return 'off'
        if exc.code in (403, 404):
            return 'gone'
        return None
    except Exception:
        return None


def _load():
    try:
        with open(EMBED_CACHE_PATH, encoding='utf-8') as fh:
            return json.load(fh)
    except Exception:
        return {}


def embed_status(video_ids):
    """Return {video_id: 'ok' | 'off' | 'gone'}; ids YouTube did not answer for are left out."""
    cache = _load()
    now = time.time()
    fresh = {}
    stale = []
    for vid in set(video_ids):
        hit = cache.get(vid)
        if hit and now - hit['t'] < (_OK_TTL if hit['s'] == 'ok' else _OTHER_TTL):
            fresh[vid] = hit['s']
        else:
            stale.append(vid)
    if stale:
        with ThreadPoolExecutor(16) as pool:
            for vid, status in zip(stale, pool.map(_probe, stale)):
                if status:
                    fresh[vid] = status
                    cache[vid] = {'s': status, 't': now}
        os.makedirs(os.path.dirname(EMBED_CACHE_PATH), exist_ok=True)
        with open(EMBED_CACHE_PATH, 'w', encoding='utf-8') as fh:
            json.dump(cache, fh)
    return fresh
