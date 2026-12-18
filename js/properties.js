// Property & Rentals - renders data/properties.json with client-side filters.
// To add a listing, edit data/properties.json only - no code change needed.
(function () {
    var DATA_URL = 'data/properties.json';
    var listings = [];
    var els = {};
    var state = { deal: 'all', type: 'all', query: '' };

    var PLACEHOLDER_ICON = '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.5"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>';

    function escapeHtml(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function formatPrice(n) {
        if (n == null || n === '') return '';
        return '\u20B9' + Number(n).toLocaleString('en-IN');
    }

    function metaChips(item) {
        var bits = [];
        if (item.propertyType) bits.push(item.propertyType);
        if (item.areaSqft) bits.push(item.areaSqft + ' sqft');
        if (item.bedrooms) bits.push(item.bedrooms + ' bed');
        if (item.bathrooms) bits.push(item.bathrooms + ' bath');
        if (item.furnishing) bits.push(item.furnishing);
        if (item.floor) bits.push('Floor ' + item.floor);
        return bits.map(function (b) {
            return '<span class="property-chip-meta">' + escapeHtml(b) + '</span>';
        }).join('');
    }

    function contactButtons(item) {
        if (!item.contact) {
            return '<span class="property-contact-note">Contact details coming soon</span>';
        }
        var num = String(item.contact).replace(/[^0-9]/g, '');
        var wa = 'https://wa.me/' + num + '?text=' + encodeURIComponent('Hi! I am interested in "' + item.title + '" listed on 515001.com');
        return '<a href="' + wa + '" target="_blank" rel="noopener" class="property-contact wa">' +
                '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>WhatsApp</a>' +
            '<a href="tel:+' + num + '" class="property-contact call">Call</a>';
    }

    function card(item) {
        var badges = '';
        if (item.featured) badges += '<span class="property-badge featured">Featured</span>';
        if (item.verified) badges += '<span class="property-badge verified">\u2713 Verified</span>';
        if (item.sample) badges += '<span class="property-badge sample">Sample</span>';

        var priceLine = formatPrice(item.price) + (item.deal === 'rent' ? '<span class="property-price-suffix">/month</span>' : '');
        var deposit = (item.deal === 'rent' && item.deposit) ? '<span class="property-deposit">Deposit ' + formatPrice(item.deposit) + '</span>' : '';
        var avail = item.availableFrom ? '<span class="property-avail">Available ' + escapeHtml(item.availableFrom) + '</span>' : '';
        var amenities = (item.amenities && item.amenities.length)
            ? '<div class="property-amenities">' + item.amenities.map(function (a) { return '<span>' + escapeHtml(a) + '</span>'; }).join('') + '</div>'
            : '';
        var photo = (item.photos && item.photos.length)
            ? '<img class="property-photo" src="' + escapeHtml(item.photos[0]) + '" alt="' + escapeHtml(item.title) + '" loading="lazy">'
            : '<div class="property-photo placeholder">' + PLACEHOLDER_ICON + '</div>';

        return '<article class="property-card' + (item.featured ? ' is-featured' : '') + '">' +
            '<div class="property-media">' + photo +
                '<div class="property-badges">' + badges + '</div>' +
                '<span class="property-deal ' + escapeHtml(item.deal) + '">' + (item.deal === 'rent' ? 'For Rent' : 'For Sale') + '</span>' +
            '</div>' +
            '<div class="property-body">' +
                '<h4>' + escapeHtml(item.title) + '</h4>' +
                '<p class="property-locality"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>' + escapeHtml(item.locality) + '</p>' +
                '<div class="property-price">' + priceLine + deposit + avail + '</div>' +
                '<div class="property-meta">' + metaChips(item) + '</div>' +
                '<p class="property-desc">' + escapeHtml(item.description) + '</p>' +
                amenities +
                '<div class="property-footer"><span class="property-listedby">Listed by ' + escapeHtml(item.listedBy || 'owner') + '</span>' + contactButtons(item) + '</div>' +
            '</div>' +
        '</article>';
    }

    function matches(item) {
        if (state.deal !== 'all' && item.deal !== state.deal) return false;
        if (state.type !== 'all' && item.propertyType !== state.type) return false;
        if (state.query) {
            var hay = [item.title, item.locality, item.description, item.propertyType].join(' ').toLowerCase();
            if (hay.indexOf(state.query.toLowerCase()) === -1) return false;
        }
        return true;
    }

    function render() {
        if (!els.grid) return;
        var shown = listings.filter(matches);
        shown.sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
        if (els.count) {
            els.count.textContent = shown.length + ' listing' + (shown.length === 1 ? '' : 's');
        }
        if (!shown.length) {
            els.grid.innerHTML = '<div class="property-empty"><p>No listings match your filters yet.</p><p class="property-empty-sub">New properties are added regularly - check back soon.</p></div>';
            return;
        }
        els.grid.innerHTML = shown.map(card).join('');
    }

    function fillTypes() {
        if (!els.type) return;
        var types = {};
        listings.forEach(function (l) { if (l.propertyType) types[l.propertyType] = true; });
        Object.keys(types).sort().forEach(function (t) {
            var opt = document.createElement('option');
            opt.value = t;
            opt.textContent = t;
            els.type.appendChild(opt);
        });
    }

    function init() {
        els.grid = document.getElementById('propertyGrid');
        els.count = document.getElementById('propertyCount');
        els.type = document.getElementById('propertyType');
        els.search = document.getElementById('propertySearch');
        if (!els.grid) return;

        if (els.search) {
            els.search.addEventListener('input', function () {
                state.query = this.value.trim();
                render();
            });
        }
        if (els.type) {
            els.type.addEventListener('change', function () {
                state.type = this.value;
                render();
            });
        }
        document.querySelectorAll('.property-chip[data-deal]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('.property-chip[data-deal]').forEach(function (b) { b.classList.remove('active'); });
                this.classList.add('active');
                state.deal = this.getAttribute('data-deal');
                render();
            });
        });

        fetch(DATA_URL)
            .then(function (r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.json();
            })
            .then(function (data) {
                listings = (data && data.listings) || [];
                fillTypes();
                render();
            })
            .catch(function () {
                els.grid.innerHTML = '<div class="property-empty"><p>Listings could not be loaded right now.</p><p class="property-empty-sub">Please try again later, or <a href="mailto:hello@515001.com?subject=Property%20listings%20error">report the problem</a>.</p></div>';
            });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
