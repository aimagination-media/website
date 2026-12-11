# Configuration
VAULT_PATH = '/mnt/ssd4k/Obsidian/Youtube/md_vault'
OUTPUT_DIR = 'assets/data'
LANGS = ('en', 'es', 'de', 'fr', 'it')
CACHE_PATH = 'assets/data/playlist_cache.json'
# Local only (gitignored): oEmbed answers, so each publish run re-asks YouTube only for stale ids
EMBED_CACHE_PATH = 'scripts/.embed_cache.json'

# Mappings for UI display (channels that appear in generated JSON)
CHANNEL_INFO = {
    'gallery': {
        'color': '#ec4899',
        'en': {'title': 'AI Vivid Dreams', 'description': 'Journey into the boundless imagination of AI art'},
        'es': {'title': 'Sueños Vívidos de IA', 'description': 'Viaje a la imaginación ilimitada del arte de la IA'},
        'de': {'title': 'KI Lebendige Träume', 'description': 'Reise in die grenzenlose Fantasie der KI-Kunst'},
        'fr': {'title': "Rêves Éclatants d'IA", 'description': "Voyage dans l'imagination sans limites de l'art IA"},
        'it': {'title': "Sogni Vividi dell'IA", 'description': "Viaggia nell'imaginazione senza limiti dell'arte IA"},
    },
    'world_in_numbers': {
        'color': '#2EC4B6',
        'en': {
            'title': 'Per Capita',
            'description': (
                'How a country or company really works — one person at a time. '
                'Big GDP, revenue, and budgets divided by every resident or employee. '
                'Data-led, calm, no hype.'
            ),
        },
        'es': {
            'title': 'Per Capita',
            'description': (
                'Cómo funciona de verdad un país o una empresa — persona a persona. '
                'PIB, ingresos y presupuestos grandes divididos entre cada habitante o empleado. '
                'Con datos, tranquilo, sin exagerar.'
            ),
        },
        'de': {
            'title': 'Per Capita',
            'description': (
                'Wie ein Land oder Unternehmen wirklich funktioniert — pro Kopf. '
                'Große BIP-, Umsatz- und Budgetzahlen geteilt durch jede Person. '
                'Datenbasiert, ruhig, ohne Hype.'
            ),
        },
        'fr': {
            'title': 'Per Capita',
            'description': (
                "Comment un pays ou une entreprise fonctionne vraiment — par personne. "
                "PIB, revenus et budgets divisés par chaque habitant ou salarié. "
                'Factuel, posé, sans hype.'
            ),
        },
        'it': {
            'title': 'Per Capita',
            'description': (
                'Come funziona davvero un paese o un\'azienda — a testa. '
                'PIL, ricavi e bilanci divisi per ogni abitante o dipendente. '
                'Basato sui dati, calmo, senza hype.'
            ),
        },
    },
}

CHANNEL_NAME_MAPPING = {}

# Fields kept in each video object for the public site
VIDEO_CARD_FIELDS = (
    'title',
    'video_id',
    'thumbnail',
    'published_at',
    'state',
    'serie',
    'playlist_id',
    'video_type',
    'embed',
)
# Channels kept out of the public hub (legacy). Owner 2026-12-11: Imagination Station and AI Vivid Dreams.
HIDDEN_CHANNELS = {'book', 'stories', 'gallery', 'ai_gallery'}
