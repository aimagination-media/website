# AImagination Studio Portfolio Website - Makefile

.PHONY: help serve test build-check clean

PORT := 8000

help:
	@echo "AImagination Studio — make serve | test | build-check"

serve:
	@python3 -m http.server $(PORT)

test:
	@echo "🧪 Running website validation tests..."
	@test -f index.html || (echo "❌ Missing index.html" && exit 1)
	@test -f assets/css/hub.css || (echo "❌ Missing hub.css" && exit 1)
	@test -f assets/favicon.svg || (echo "❌ Missing favicon" && exit 1)
	@test -f assets/js/app.js || (echo "❌ Missing app.js" && exit 1)
	@test -f en/index.html || (echo "❌ Missing en redirect stub" && exit 1)
	@test -f es/index.html || (echo "❌ Missing es redirect stub" && exit 1)
	@test -f de/index.html || (echo "❌ Missing de redirect stub" && exit 1)
	@test -f assets/data/content-en.json || (echo "❌ Missing content-en.json" && exit 1)
	@test ! -f assets/data/content.json || (echo "❌ Legacy content.json should be removed" && exit 1)
	@test -f .nojekyll && test -f CNAME
	@echo "✅ Required files present"
	@echo ""
	@echo "🔍 node --check (all JS)..."
	@find assets/js -name '*.js' -print0 | xargs -0 -n1 node --check
	@echo "✅ JavaScript syntax OK"
	@echo ""
	@echo "📊 JSON data files..."
	@python3 -c "import json,glob; [json.load(open(p)) for p in glob.glob('assets/data/*.json')]"
	@echo "✅ JSON parse OK"
	@echo ""
	@echo "📦 Content payload (per language):"
	@du -h assets/data/content-*.json
	@echo ""
	@grep -q 'aimagination.media@gmail.com' index.html && echo "✅ Contact email in hub"
	@grep -q 'hreflang="fr"' index.html && echo "✅ hreflang fr"
	@echo "✅ Basic validation complete!"

build-check:
	@echo "🏗️  Production build check..."
	@test -f .nojekyll && echo "✅ .nojekyll present"
	@test -f CNAME && echo "✅ CNAME present"
	@test -f index.html && echo "✅ Root index.html present"
	@test -f assets/favicon.svg && echo "✅ Favicon present"
	@grep -q 'application/ld+json' index.html && echo "✅ JSON-LD present"
	@grep -q 'og:title' index.html && echo "✅ Open Graph present"
	@grep -q 'id="channels"' index.html && echo "✅ Hub sections present"
	@echo "✅ Production build check complete!"

clean:
	@find . -name ".DS_Store" -delete 2>/dev/null || true