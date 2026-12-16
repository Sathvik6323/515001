/*
 * "Today in Anantapur" strip for 515001.com
 * Compact at-a-glance bar: weather, AQI, sunrise/sunset, power-cut link.
 * Self-contained vanilla JS; styles live in the "TODAY STRIP" section of css/style.css.
 * Data: Open-Meteo (forecast + air quality) and sunrise-sunset.org.
 * Each item loads and fails independently - a dead API never breaks the strip.
 */
(function () {
    'use strict';

    var LAT = '14.6819';
    var LON = '77.6006';
    var IST = 'Asia/Kolkata';

    var ICONS = {
        weather: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
        air: '<svg viewBox="0 0 24 24"><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/><path d="M17.7 7.7A2.5 2.5 0 1 1 19.5 12H2"/></svg>',
        sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
        power: '<svg viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
    };

    var strip = document.createElement('div');
    strip.className = 'today-strip';
    strip.innerHTML =
        '<div class="today-strip-inner">' +
        '  <div class="today-strip-label">Today in Anantapur</div>' +
        '  <div class="today-item" data-item="weather">' + ICONS.weather + '<div id="todayWeather">--</div></div>' +
        '  <div class="today-item" data-item="air">' + ICONS.air + '<div id="todayAqi">AQI --</div></div>' +
        '  <div class="today-item" data-item="sun">' + ICONS.sun + '<div id="todaySun">Sun -- / --</div></div>' +
        '  <div class="today-item" data-item="power">' + ICONS.power + '<div><a href="https://www.apsouthern.org.in/" target="_blank" rel="noopener">Power cuts &rarr;</a></div></div>' +
        '</div>';

    function mount() {
        document.body.insertBefore(strip, document.body.firstChild);
    }

    function setText(id, text) {
        var node = document.getElementById(id);
        if (node) node.textContent = text;
    }

    // Hide a single item (and nothing else) when its source fails.
    function hideItem(name) {
        var item = strip.querySelector('[data-item="' + name + '"]');
        if (item && item.parentNode) item.parentNode.removeChild(item);
    }

    function getJSON(url) {
        return fetch(url).then(function (response) {
            if (!response.ok) throw new Error(url + ' -> HTTP ' + response.status);
            return response.json();
        });
    }

    function describeWeather(code) {
        if (code === 0) return 'Clear';
        if (code <= 2) return 'Partly cloudy';
        if (code === 3) return 'Overcast';
        if (code === 45 || code === 48) return 'Fog';
        if (code >= 51 && code <= 57) return 'Drizzle';
        if (code >= 61 && code <= 67) return 'Rain';
        if (code >= 71 && code <= 77) return 'Snow';
        if (code >= 80 && code <= 82) return 'Showers';
        if (code >= 95) return 'Thunderstorm';
        return 'Cloudy';
    }

    function aqiLevel(aqi) {
        if (aqi <= 50) return 'Good';
        if (aqi <= 100) return 'Moderate';
        if (aqi <= 150) return 'Poor';
        if (aqi <= 200) return 'Unhealthy';
        if (aqi <= 300) return 'Very unhealthy';
        return 'Hazardous';
    }

    function formatIST(iso) {
        return new Date(iso).toLocaleTimeString('en-IN', {
            hour: '2-digit', minute: '2-digit', timeZone: IST
        });
    }

    function loadWeather() {
        getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON +
            '&current=temperature_2m,weather_code')
            .then(function (data) {
                var now = data.current;
                setText('todayWeather', Math.round(now.temperature_2m) + '\u00B0C \u00B7 ' + describeWeather(now.weather_code));
            })
            .catch(function () { hideItem('weather'); });
    }

    function loadAqi() {
        getJSON('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + LAT + '&longitude=' + LON +
            '&current=us_aqi')
            .then(function (data) {
                var aqi = Math.round(data.current.us_aqi);
                setText('todayAqi', 'AQI ' + aqi + ' \u00B7 ' + aqiLevel(aqi));
            })
            .catch(function () { hideItem('air'); });
    }

    function loadSun() {
        getJSON('https://api.sunrise-sunset.org/json?lat=' + LAT + '&lng=' + LON + '&formatted=0')
            .then(function (data) {
                if (!data.results || data.results.sunrise === undefined) throw new Error('no sun data');
                setText('todaySun', 'Sun ' + formatIST(data.results.sunrise) + ' / ' + formatIST(data.results.sunset));
            })
            .catch(function () { hideItem('sun'); });
    }

    if (document.body) {
        mount();
        loadWeather();
        loadAqi();
        loadSun();
    }
})();
