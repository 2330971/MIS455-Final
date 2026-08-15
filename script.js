(function(){
  "use strict";

  document.getElementById('yearSpan').textContent = '© ' + new Date().getFullYear() + ' Meridian Atlas';

  var COUNTRIES_URL = 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json';
  var countries = [];
  var dataReady = false;

  var searchInput   = document.getElementById('searchInput');
  var searchBtn     = document.getElementById('searchBtn');
  var suggestionsEl = document.getElementById('suggestions');
  var statusLine    = document.getElementById('statusLine');
  var emptyState    = document.getElementById('emptyState');
  var countryCard   = document.getElementById('countryCard');
  var routeSvg      = document.getElementById('routeSvg');

  // ---------- load country dataset once ----------
  fetch(COUNTRIES_URL)
    .then(function(r){ if(!r.ok) throw new Error('bad response'); return r.json(); })
    .then(function(json){
      countries = json;
      dataReady = true;
      statusLine.textContent = countries.length + ' countries loaded — search away.';
      statusLine.classList.remove('err');
    })
    .catch(function(err){
      statusLine.textContent = 'Could not load the country dataset. Check your connection and reload.';
      statusLine.classList.add('err');
    });

  function norm(s){ return (s || '').toLowerCase().trim(); }

  function matchCountries(query){
    var q = norm(query);
    if(!q) return [];
    return countries.filter(function(c){
      return norm(c.name.common).indexOf(q) !== -1 ||
             norm(c.name.official).indexOf(q) !== -1 ||
             (c.capital || []).some(function(cap){ return norm(cap).indexOf(q) !== -1; });
    }).sort(function(a,b){
      var an = norm(a.name.common), bn = norm(b.name.common);
      var aStarts = an.indexOf(q) === 0 ? 0 : 1;
      var bStarts = bn.indexOf(q) === 0 ? 0 : 1;
      if(aStarts !== bStarts) return aStarts - bStarts;
      return an.localeCompare(bn);
    }).slice(0, 7);
  }

  // ---------- suggestions dropdown ----------
  var activeIndex = -1;

  function renderSuggestions(list){
    suggestionsEl.innerHTML = '';
    activeIndex = -1;
    if(!list.length){ suggestionsEl.classList.remove('open'); return; }
    list.forEach(function(c, i){
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role','option');
      btn.innerHTML =
        '<img class="flag-mini" src="' + flagUrl(c) + '" alt="" />' +
        '<span>' + c.name.common + '</span>' +
        '<span class="sub">' + (c.region || '') + '</span>';
      btn.addEventListener('click', function(){ pickCountry(c); });
      suggestionsEl.appendChild(btn);
    });
    suggestionsEl.classList.add('open');
  }

  function closeSuggestions(){ suggestionsEl.classList.remove('open'); suggestionsEl.innerHTML=''; activeIndex=-1; }

  searchInput.addEventListener('input', function(){
    if(!dataReady) return;
    var list = matchCountries(searchInput.value);
    renderSuggestions(list);
  });

  searchInput.addEventListener('keydown', function(e){
    var items = suggestionsEl.querySelectorAll('button');
    if(e.key === 'ArrowDown'){
      e.preventDefault();
      if(!items.length) return;
      activeIndex = (activeIndex + 1) % items.length;
      items.forEach(function(it,i){ it.classList.toggle('active', i===activeIndex); });
    } else if(e.key === 'ArrowUp'){
      e.preventDefault();
      if(!items.length) return;
      activeIndex = (activeIndex - 1 + items.length) % items.length;
      items.forEach(function(it,i){ it.classList.toggle('active', i===activeIndex); });
    } else if(e.key === 'Enter'){
      e.preventDefault();
      if(activeIndex >= 0 && items[activeIndex]){ items[activeIndex].click(); }
      else { runSearch(); }
    } else if(e.key === 'Escape'){
      closeSuggestions();
    }
  });

  document.addEventListener('click', function(e){
    if(!e.target.closest('.search-input-wrap')) closeSuggestions();
  });

  searchBtn.addEventListener('click', runSearch);

  document.querySelectorAll('.chip').forEach(function(chip){
    chip.addEventListener('click', function(){
      searchInput.value = chip.getAttribute('data-c');
      runSearch();
    });
  });

  function runSearch(){
    if(!dataReady){ return; }
    var q = searchInput.value.trim();
    if(!q) return;
    closeSuggestions();
    searchBtn.classList.add('loading');
    searchBtn.disabled = true;

    setTimeout(function(){ // tiny delay so the loading state is perceptible
      var matches = matchCountries(q);
      searchBtn.classList.remove('loading');
      searchBtn.disabled = false;

      if(!matches.length){
        statusLine.textContent = 'No coordinates found for "' + q + '" — try a different spelling.';
        statusLine.classList.add('err');
        return;
      }
      statusLine.textContent = matches.length + ' match' + (matches.length>1?'es':'') + ' found — showing best fix.';
      statusLine.classList.remove('err');
      pickCountry(matches[0]);
    }, 260);
  }

  // ---------- rendering ----------
  function flagUrl(c){
    return c.cca2 ? ('https://flagcdn.com/w320/' + c.cca2.toLowerCase() + '.png') : '';
  }

  function fmtNumber(n){
    if(n === undefined || n === null) return '—';
    return n.toLocaleString('en-US');
  }

  function getLatLng(c){
    if(c.capitalInfo && Array.isArray(c.capitalInfo.latlng) && c.capitalInfo.latlng.length === 2){
      return c.capitalInfo.latlng;
    }
    if(Array.isArray(c.latlng) && c.latlng.length === 2) return c.latlng;
    return null;
  }

  function bearingAngle(lat, lng){
    // Decorative "field bearing" — angle from the origin (0,0) to the capital point.
    var rad = Math.atan2(lng, lat);
    var deg = rad * 180 / Math.PI;
    return (deg + 360) % 360;
  }

  var currentCountry = null;

  function pickCountry(c){
    currentCountry = c;
    searchInput.value = c.name.common;

    emptyState.style.display = 'none';
    countryCard.classList.add('show');
    routeSvg.classList.remove('on');
    requestAnimationFrame(function(){ routeSvg.classList.add('on'); });

    document.getElementById('flagImg').src = flagUrl(c);
    document.getElementById('flagImg').alt = c.name.common + ' flag';
    document.getElementById('regionBadge').textContent = c.region || '—';
    document.getElementById('subregionBadge').textContent = c.subregion || '—';
    document.getElementById('countryName').textContent = c.name.common;
    document.getElementById('countryOfficial').textContent = c.name.official || '';

    var ll = getLatLng(c);
    if(ll){
      var angle = bearingAngle(ll[0], ll[1]);
      document.getElementById('compassNeedle').style.transform = 'rotate(' + angle.toFixed(1) + 'deg)';
      document.getElementById('coordText').textContent = ll[0].toFixed(2) + '° , ' + ll[1].toFixed(2) + '°';
    } else {
      document.getElementById('compassNeedle').style.transform = 'rotate(0deg)';
      document.getElementById('coordText').textContent = 'unfixed';
    }

    var mapsLink = document.getElementById('mapsLink');
    if(c.maps && c.maps.googleMaps){ mapsLink.href = c.maps.googleMaps; mapsLink.style.display='inline-flex'; }
    else { mapsLink.style.display = 'none'; }

    document.getElementById('tileCapital').textContent = (c.capital && c.capital.length) ? c.capital.join(', ') : '—';
    document.getElementById('tilePopulation').textContent = fmtNumber(c.population);
    document.getElementById('tileArea').textContent = c.area ? fmtNumber(Math.round(c.area)) + ' km²' : '—';
    document.getElementById('tileRegion').textContent = [c.region, c.subregion].filter(Boolean).join(' / ') || '—';

    var langs = c.languages ? Object.values(c.languages) : [];
    document.getElementById('tileLanguages').textContent = langs.length ? langs.join(', ') : '—';

    var currList = [];
    if(c.currencies){
      Object.keys(c.currencies).forEach(function(code){
        var cur = c.currencies[code];
        currList.push(cur.name + (cur.symbol ? ' (' + cur.symbol + ')' : ''));
      });
    }
    document.getElementById('tileCurrencies').textContent = currList.length ? currList.join(', ') : '—';
    document.getElementById('tileTimezones').textContent = (c.timezones && c.timezones.length) ? c.timezones.join(', ') : '—';
    document.getElementById('tileDriving').textContent = (c.car && c.car.side) ? (c.car.side.charAt(0).toUpperCase()+c.car.side.slice(1)) : '—';

    var calling = '—';
    if(c.idd && c.idd.root){
      var suf = (c.idd.suffixes && c.idd.suffixes.length === 1) ? c.idd.suffixes[0] : '';
      calling = c.idd.root + suf;
    }
    document.getElementById('tileCalling').textContent = calling;
    document.getElementById('tileWeatherTeaser').textContent = (c.capital && c.capital[0]) ? ('Live reading for ' + c.capital[0]) : 'Live reading available';

    document.getElementById('results').scrollIntoView({ behavior:'smooth', block:'start' });
  }

  // ---------- weather modal ----------
  var modalOverlay = document.getElementById('modalOverlay');
  var openWeatherBtn = document.getElementById('openWeatherBtn');
  var closeModalBtn = document.getElementById('closeModalBtn');

  var WMO = {
    0:  ['Clear sky', '☀️'],
    1:  ['Mainly clear', '🌤️'],
    2:  ['Partly cloudy', '⛅'],
    3:  ['Overcast', '☁️'],
    45: ['Fog', '🌫️'],
    48: ['Depositing rime fog', '🌫️'],
    51: ['Light drizzle', '🌦️'],
    53: ['Drizzle', '🌦️'],
    55: ['Dense drizzle', '🌦️'],
    56: ['Freezing drizzle', '🌧️'],
    57: ['Dense freezing drizzle', '🌧️'],
    61: ['Slight rain', '🌧️'],
    63: ['Rain', '🌧️'],
    65: ['Heavy rain', '🌧️'],
    66: ['Freezing rain', '🌨️'],
    67: ['Heavy freezing rain', '🌨️'],
    71: ['Slight snow', '🌨️'],
    73: ['Snow', '❄️'],
    75: ['Heavy snow', '❄️'],
    77: ['Snow grains', '❄️'],
    80: ['Slight rain showers', '🌦️'],
    81: ['Rain showers', '🌦️'],
    82: ['Violent rain showers', '⛈️'],
    85: ['Slight snow showers', '🌨️'],
    86: ['Heavy snow showers', '🌨️'],
    95: ['Thunderstorm', '⛈️'],
    96: ['Thunderstorm, slight hail', '⛈️'],
    99: ['Thunderstorm, heavy hail', '⛈️']
  };

  function wmoInfo(code){ return WMO[code] || ['Conditions unavailable', '❔']; }

  function dayLabel(dateStr, idx){
    if(idx === 0) return 'Today';
    var d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday:'short' });
  }

  openWeatherBtn.addEventListener('click', function(){
    if(!currentCountry) return;
    openWeatherModal(currentCountry);
  });

  closeModalBtn.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', function(e){ if(e.target === modalOverlay) closeModal(); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && modalOverlay.classList.contains('open')) closeModal(); });

  function closeModal(){ modalOverlay.classList.remove('open'); }

  function openWeatherModal(c){
    var ll = getLatLng(c);
    var capitalName = (c.capital && c.capital[0]) ? c.capital[0] : c.name.common;

    document.getElementById('modalFlag').src = flagUrl(c);
    document.getElementById('modalCapital').textContent = capitalName + ', ' + c.name.common;
    document.getElementById('modalCoords').textContent = ll ? (ll[0].toFixed(2) + '°, ' + ll[1].toFixed(2) + '°') : 'coordinates unavailable';

    document.getElementById('wxNow').classList.remove('show');
    document.getElementById('wxError').style.display = 'none';
    document.getElementById('wxLoading').style.display = 'block';
    document.getElementById('wxLoading').textContent = 'Reading the instruments…';

    modalOverlay.classList.add('open');

    if(!ll){
      document.getElementById('wxLoading').style.display = 'none';
      document.getElementById('wxError').style.display = 'block';
      document.getElementById('wxError').textContent = 'No coordinates on file for this capital — cannot take a weather reading.';
      return;
    }

    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + ll[0] + '&longitude=' + ll[1] +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min' +
      '&timezone=auto';

    fetch(url)
      .then(function(r){ if(!r.ok) throw new Error('weather request failed'); return r.json(); })
      .then(function(wx){
        document.getElementById('wxLoading').style.display = 'none';

        var cur = wx.current;
        var info = wmoInfo(cur.weather_code);

        document.getElementById('wxIcon').textContent = info[1];
        document.getElementById('wxTemp').textContent = Math.round(cur.temperature_2m) + '°C';
        document.getElementById('wxDescMain').textContent = info[0];
        document.getElementById('wxDescSub').textContent = 'Feels like ' + Math.round(cur.apparent_temperature) + '°C';
        document.getElementById('wxHumidity').textContent = cur.relative_humidity_2m + '%';
        document.getElementById('wxWind').textContent = Math.round(cur.wind_speed_10m) + ' km/h';
        document.getElementById('wxPrecip').textContent = cur.precipitation + ' mm';

        var localTime = new Date(cur.time);
        document.getElementById('wxLocalTime').textContent = localTime.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });

        var forecastEl = document.getElementById('wxForecast');
        forecastEl.innerHTML = '';
        var days = wx.daily.time.slice(0,3);
        days.forEach(function(d, i){
          var code = wx.daily.weather_code[i];
          var dinfo = wmoInfo(code);
          var hi = Math.round(wx.daily.temperature_2m_max[i]);
          var lo = Math.round(wx.daily.temperature_2m_min[i]);
          var el = document.createElement('div');
          el.className = 'wx-day';
          el.innerHTML =
            '<div class="wx-day-name">' + dayLabel(d, i) + '</div>' +
            '<div class="wx-day-icon">' + dinfo[1] + '</div>' +
            '<div class="wx-day-hi">' + hi + '°</div>' +
            '<div class="wx-day-lo">' + lo + '°</div>';
          forecastEl.appendChild(el);
        });

        document.getElementById('wxNow').classList.add('show');
      })
      .catch(function(err){
        document.getElementById('wxLoading').style.display = 'none';
        document.getElementById('wxError').style.display = 'block';
        document.getElementById('wxError').textContent = 'Could not reach the weather service. Please try again in a moment.';
      });
  }

})();