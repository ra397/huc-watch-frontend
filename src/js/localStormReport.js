import { Markers } from './markers.js';
import { Tooltip } from "./Tooltip.js";

const EVENT_TYPES = {
    tornado: ['TORNADO', 'FUNNEL CLOUD'],
    hail:    ['HAIL'],
    storm:   ['STORM'],
    rain:    ['RAIN'],
    wind:    ['TSTM WND', 'WND GST', 'SUST WINDS'],
    flood:   ['FLASH FLOOD', 'FLOOD'],
    other:   []
};

const CATEGORY_COLORS = {
    tornado: '#D32F2F', // Red
    hail:    '#7B1FA2', // Purple
    storm:   '#00206e', // Blue
    rain:    '#0093ff', // Light Blue/Rain
    wind:    '#FBC02D', // Yellow/Gold
    flood:   '#26ff00', // Green/Flood
    other:   '#757575'  // Grey
};

// Same arrow as the legend. Markers anchors icons at their center, so the
// canvas is twice the arrow's height with the arrow in the top half:
// that puts the tip exactly on the report location.
const ARROW_PATH = 'M 45,100 L 90,0 L 45,10 L 0,0 Z';
const arrowSvg = (color, width) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width * 2.2}" viewBox="-5 -10 100 220">` +
    `<path d="${ARROW_PATH}" fill="${color}" fill-opacity="0.8" stroke="white" stroke-width="7"/>` +
    `</svg>`;

// Report card styling (rendered inside Tooltip)
const lsrStyle = document.createElement('style');
lsrStyle.textContent = `
    .lsr-card   { border-left: 4px solid; padding-left: 8px; line-height: 1.35; }
    .lsr-head   { display: flex; align-items: baseline; gap: 8px; margin-bottom: 2px; }
    .lsr-type   { font-weight: 600; font-size: 13px; }
    .lsr-mag    { font-weight: 600; font-size: 13px; color: #111; }
    .lsr-meta   { color: #555; }
    .lsr-remark { margin-top: 4px; color: #222; font-style: italic; }
    .lsr-source { margin-top: 4px; color: #888; font-size: 11px; }
`;
document.head.appendChild(lsrStyle);

const titleCase = (sentence) => sentence
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');


// https://mesonet.agron.iastate.edu/cgi-bin/request/gis/lsr.py?wfo=ALL&state=IA&type=ALL&magge=
// // &year1=2026&month1=4&day1=17&hour1=0&minute1=0
// // &year2=2026&month2=4&day2=28&hour2=0&minute2=0&fmt=csv
async function createLSRLayer(map) {
    const sday = 3.6e6 * 24;
    const endDate = new Date(new Date () - (-1 * sday));
    endDate.setHours(0, 0, 0, 0);
    const begDate = new Date (endDate - 15 * sday);
    const URL_LSR = "https://mesonet.agron.iastate.edu/cgi-bin/request/gis/lsr.py?wfo=ALL&state=IA&type=ALL&magge=" +
        `&year1=${begDate.getFullYear()}&month1=${begDate.getMonth() + 1}&day1=${begDate.getDate()}&hour1=0&minute1=0` +
        `&year2=${endDate.getFullYear()}&month2=${endDate.getMonth() + 1}&day2=${endDate.getDate()}&hour2=23&minute2=59` +
        '&fmt=csv';

    const dateArray = [];
    let currentDate = new Date(begDate);

    while (currentDate < endDate) {
        dateArray.push(Math.floor(currentDate.getTime() / 1000));
        currentDate.setTime(currentDate.getTime() + sday);
    }

    const lsrLayer = new LSRLayer(map);
    lsrLayer.fullDateRange = dateArray.map(ts => new Date(ts * 1000).toLocaleDateString('en-CA'));
    await lsrLayer.loadData(URL_LSR);

    lsrLayer.config = {
        targetView: "calendar",
        maxIndex: dateArray.length - 1,
        initialIndex: dateArray.length - 1,
        interval: dateArray,
        createLayer: false,
        fps: 2,
        dateTimeMode: "explicit",
        label: "Local Storm Reports"
    };

    const dates = lsrLayer.dates;
    const recent_report = dates[dates.length - 1];

    if (recent_report) {
        lsrLayer.showDate(recent_report);
    }

    lsrLayer.name = 'lsr';

    // lsrLayer.showAll();          // Shows all reports from all dates
    return lsrLayer;
}
class LSRLayer {
    #map;
    #tooltip = null;         // Tooltip for the selected report
    #markerCollections = {}; // Map dateKey -> [Markers, ...] (one per category)
    #selected = null;        // Markers collection holding the selected marker
    #data = null; // Grouped data: { dateKey: [reports] }
    #currentDate = null;
    #config = null;
    #fullDateRange = [];

    constructor(map) {
        this.#map = map;
        this.#initEvents();
    }

    #initEvents() {
        document.addEventListener('animateTimeChanged', (ev) => {
            if (this.#config && ev.detail && ev.detail.design && ev.detail.design.label === this.#config.label) {
                this.updateByIndex(ev.detail.cIndex);
            }
        });
    }

    #updateLegend() {
        const legendContent = document.querySelector('#map-legend .legend-content');
        if (!legendContent) return;

        // Remove existing LSR legend items
        legendContent.querySelectorAll('.lsr-legend-item').forEach(el => el.remove());

        if (!this.#data) return;

        // Identify active categories for the currently shown data
        const activeCategories = new Set();

        let dataToProcess = [];
        if (this.#currentDate === 'all') {
            dataToProcess = Object.values(this.#data);
        } else if (this.#currentDate && this.#data[this.#currentDate]) {
            dataToProcess = [this.#data[this.#currentDate]];
        } else {
            dataToProcess = Object.values(this.#data);
        }

        dataToProcess.forEach(dayReports => {
            dayReports.forEach(report => {
                if (report.category) {
                    activeCategories.add(report.category);
                }
            });
        });

        if (activeCategories.size === 0) return;

        // Create Header
        const header = document.createElement('span');
        header.className = 'title lsr-legend-item';
        header.textContent = 'Local Storm Reports';
        legendContent.appendChild(header);

        // Add items for each active category
        const sortedCategories = Array.from(activeCategories).sort();
        sortedCategories.forEach(category => {
            const label = document.createElement('span');
            label.className = 'marker-label lsr-legend-item';
            label.textContent = titleCase(category);
            label.dataset.category = category;

            const iconDiv = document.createElement('div');
            iconDiv.className = 'marker-icon lsr-legend-item';
            iconDiv.dataset.category = category;

            const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.other;
            iconDiv.innerHTML = `
                <svg viewBox="0 0 90 100"  height="1em">
                    <path d="${ARROW_PATH}" fill="${color}" /> 
                </svg>
            `;

            legendContent.appendChild(label);
            legendContent.appendChild(iconDiv);
        });
        this.#updateLegendVisibility();
    }

    #updateLegendVisibility() {
        const legendContent = document.querySelector('#map-legend .legend-content');
        if (!legendContent) return;

        const activeNow = new Set();
        if (this.#currentDate === 'all') {
            Object.values(this.#data || {}).forEach(day => day.forEach(r => activeNow.add(r.category)));
        } else if (this.#currentDate && this.#data?.[this.#currentDate]) {
            this.#data[this.#currentDate].forEach(r => activeNow.add(r.category));
        }

        legendContent.querySelectorAll('.lsr-legend-item[data-category]').forEach(el => {
            const isActive = activeNow.has(el.dataset.category);

            if (isActive) {
                el.classList.remove('disabled');
                el.style.opacity = '1';
                el.style.filter = 'none';
            } else {
                el.classList.add('disabled');
                // Gray out the label, but not the icon
                if (el.classList.contains('marker-label')) {
                    el.style.opacity = '0.3';
                    el.style.filter = 'grayscale(1)';
                } else {
                    el.style.opacity = '1';
                    el.style.filter = 'none';
                }
            }
        });
    }

    set fullDateRange(dates) {
        this.#fullDateRange = dates;
    }

    get fullDateRange() {
        return this.#fullDateRange;
    }

    async getStream(_url) {
        const source = await fetch(_url);
        if (!source.ok) throw new Error(`Failed to load ${_url}: ${source.status} ${source.statusText}`);
        return await source.text();
    }

    async loadData(url) {
        const csvData = await this.getStream(url);
        const rawReports = this.#csvToJson(csvData);
        this.#data = this.#grpByDate(rawReports, 'valid');
        this.#updateLegend();
        return this.#data;
    }

    showDate(dateKey) {
        // A tooltip from another day would point at a hidden marker
        if (dateKey !== this.#currentDate) this.#closeTooltip();

        this.#currentDate = dateKey;

        if (!document.querySelector('.lsr-legend-item')) {
            this.#updateLegend();
        } else {
            this.#updateLegendVisibility();
        }

        if (!this.#data || !this.#data[dateKey]) {
            this.hideAll();
            return;
        }

        if (!this.#markerCollections[dateKey]) {
            this.#createCollectionForDate(dateKey);
        }

        // Hide other dates
        Object.keys(this.#markerCollections).forEach(key => {
            if (key !== dateKey) {
                this.#markerCollections[key].forEach(c => c.hideAll());
            }
        });

        this.#markerCollections[dateKey].forEach(c => c.showAll());
    }

    showAll() {
        if (!this.#data) return;

        this.#currentDate = 'all';
        if (!document.querySelector('.lsr-legend-item')) {
            this.#updateLegend();
        } else {
            this.#updateLegendVisibility();
        }

        Object.keys(this.#data).forEach(dateKey => {
            if (!this.#markerCollections[dateKey]) {
                this.#createCollectionForDate(dateKey);
            }
            this.#markerCollections[dateKey].forEach(c => c.showAll());
        });
    }

    hideAll() {
        this.#closeTooltip();
        Object.values(this.#markerCollections).forEach(group => {
            group.forEach(c => c.hideAll());
        });
        this.#currentDate = null;
        this.#updateLegendVisibility();
    }

    #clearLegend() {
        const legendContent = document.querySelector('#map-legend .legend-content');
        if (legendContent) {
            legendContent.querySelectorAll('.lsr-legend-item').forEach(el => el.remove());
        }
    }

    // One Markers collection per category, so each gets its own color as the
    // collection-wide style (no per-marker restyling).
    #createCollectionForDate(dateKey) {
        const groups = {}; // category -> Map(id -> report)
        this.#data[dateKey].forEach((report, i) => {
            if (!report.lat || !report.lng) return;
            (groups[report.category] ??= new Map()).set(`${dateKey}#${i}`, report);
        });

        this.#markerCollections[dateKey] = Object.entries(groups).map(([category, reports]) => {
            const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.other;
            const collection = new Markers(this.#map, {
                style:         arrowSvg(color, 20),
                selectedStyle: arrowSvg(color, 24)
            });

            const markers = [...reports].map(([id, r]) => ({ id, lat: r.lat, lng: r.lng }));
            collection.add(markers, marker =>
                this.#onMarkerClick(collection, marker, reports.get(marker.id)));

            return collection;
        });
    }

    #onMarkerClick(collection, marker, report) {
        this.#closeTooltip();
        collection.select(marker);
        this.#selected = collection;

        const position = new google.maps.LatLng(marker.lat, marker.lng);
        this.#tooltip = new Tooltip(position, this.#infoContent(report), this.#map,
            () => this.#closeTooltip());
    }

    #closeTooltip() {
        this.#tooltip?.destroy();
        this.#tooltip = null;
        this.#selected?.reset();
        this.#selected = null;
    }

    #classifyEvent(typetext) {
        if (!typetext) return 'other';
        const upperText = typetext.toUpperCase();
        for (const [category, keywords] of Object.entries(EVENT_TYPES)) {
            if (keywords.some(keyword => upperText.includes(keyword))) {
                return category;
            }
        }
        return 'other';
    }

    #csvToJson(csv) {
        const key_reject = ['STATE', 'WFO', 'TYPECODE', 'UGC', 'VALID2'];
        const key_numeric = ['LAT', 'LON', 'MAG'];
        const key_rename = {'LON': 'lng', }
        const lines = csv.trim().split('\n');
        if (lines.length === 0) return [];

        const headers = lines[0].split(',').map(h => h.trim());
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const obj = {};
            headers.forEach((header, index) => {
                if (key_reject.includes(header)) return;
                let val = values[index] ? values[index].trim() : null;
                if (header === 'VALID') {
                    val = this.#validToDate(val);
                } else if (key_numeric.includes(header)) {
                    val = val !== null && val !== '' ? parseFloat(val) : null;
                }
                const use_key = key_rename?.[header] || header.toLowerCase();
                obj[use_key] = val;
            });
            obj.category = this.#classifyEvent(obj.typetext);
            return obj;
        });
    }

    #validToDate(val) {
        if (!val || val.length !== 12) return null;
        const date = new Date(`${val.substring(0, 4)}-${val.substring(4, 6)}-${val.substring(6, 8)}T${val.substring(8, 10)}:${val.substring(10, 12)}:00Z`);
        return isNaN(date.getTime()) ? null : date;
    }

    #grpByDate(obj, key) {
        const grouped = obj.reduce((acc, entry) => {
            const date = entry?.[key];
            if (date instanceof Date) {
                const dateKey = date.toLocaleDateString('en-CA'); // YYYY-MM-DD format
                if (!acc[dateKey]) {
                    acc[dateKey] = {};
                }
                const coordsKey = `${entry.lat},${entry.lng}`;
                acc[dateKey][coordsKey] = entry;
            }
            return acc;
        }, {});

        // Finalize groups (convert objects to arrays)
        const finalized = {};
        for (const date in grouped) {
            finalized[date] = Object.values(grouped[date]);
        }
        return finalized;
    }

    // Card shown in the Tooltip. Built with textContent so CSV text is never parsed as HTML.
    #infoContent(report) {
        const typeUnit = {
            HAIL: 'in',
            RAIN: 'in',
            WND: 'mph',
        };

        const { city, county, typetext = '', mag, source, remark, valid, category } = report;
        const magUnit = Object.entries(typeUnit).find(([type]) => typetext.includes(type))?.[1];

        const el = (tag, cls, text) => {
            const e = document.createElement(tag);
            e.className = cls;
            if (text) e.textContent = text;
            return e;
        };

        const card = el('div', 'lsr-card');
        card.style.borderLeftColor = CATEGORY_COLORS[category] || CATEGORY_COLORS.other;

        const head = el('div', 'lsr-head');
        head.append(el('span', 'lsr-type', titleCase(typetext)));
        if (mag > 0) head.append(el('span', 'lsr-mag', `${mag}${magUnit ? ' ' + magUnit : ''}`));
        card.append(head);

        if (valid) {
            const when = valid.toLocaleString('en-US', {
                weekday: 'short', month: 'short', day: 'numeric',
                hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
            });
            card.append(el('div', 'lsr-meta', when));
        }

        const place = [city, county && `${county} Co.`].filter(Boolean).join(', ');
        if (place) card.append(el('div', 'lsr-meta', place));
        if (remark) card.append(el('div', 'lsr-remark', remark));
        if (source) card.append(el('div', 'lsr-source', `Source: ${titleCase(source)}`));

        return card;
    }
    get data() { return this.#data; }
    get dates() {
        if (this.#fullDateRange.length > 0) {
            return this.#fullDateRange;
        }
        return this.#data ? Object.keys(this.#data).sort() : [];
    }
    get currentDate() { return this.#currentDate; }

    // Animation interface
    get isAnimate() { return true; }

    set config (config) {
        this.#config = config;
    }

    get config() {
        const dates = this.dates;
        if (this.#config) return this.#config;

        return {
            targetView: "calendar",
            maxIndex: dates.length - 1,
            initialIndex: dates.length - 1,
            interval: dates,
            fps: 2,
            dateTimeMode: "explicit",
            fileNameFormat: '',
            baseUrl: '',
            label: "Local Storm Reports"
        };
    }

    updateByIndex(index) {
        const dates = this.dates;
        if (index >= 0 && index < dates.length) {
            this.showDate(dates[index]);
        }
    }

    hide() {
        this.hideAll();
        this.#clearLegend();
    }

    show() {
        if (this.#currentDate) {
            this.showDate(this.#currentDate);
        } else {
            const dates = this.dates;
            if (dates.length > 0) {
                this.showDate(dates[dates.length - 1]);
            } else {
                this.#updateLegend();
            }
        }
    }
}

export { createLSRLayer };
export { LSRLayer };