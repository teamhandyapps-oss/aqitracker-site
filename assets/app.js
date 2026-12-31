/* aqitracker — purifier calculators. No network calls, no dependencies. */
(function () {
  var D = window.DATA || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function inr(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    var r = Math.round(n);
    return '₹' + r.toLocaleString('en-IN');
  }
  function num(n, d) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Number(n).toFixed(d === undefined ? 0 : d);
  }
  function stateById(id) {
    return (D.tariffs || []).find(function (s) { return s.id === id; });
  }
  function rateAt(state, units) {
    if (!state) return null;
    for (var i = 0; i < state.slabs.length; i++) {
      var lim = state.slabs[i][0];
      if (lim === null || units <= lim) return state.slabs[i][1];
    }
    return state.slabs[state.slabs.length - 1][1];
  }
  function modelsWith(key) {
    return (D.purifiers || []).filter(function (m) { return m[key] !== null && m[key] !== undefined; });
  }

  /* ---------- theme ---------- */
  var tbtn = $('.theme-btn');
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    if (tbtn) tbtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light' : 'Switch to dark');
  }
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  applyTheme(saved === 'dark' ? 'dark' : 'light');
  if (tbtn) tbtn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  /* ---------- home hero calculator ---------- */
  var hc = $('#hc');
  if (hc) {
    var hModel = $('#hc-model'), hWatts = $('#hc-watts'), hHours = $('#hc-hours'),
        hHoursOut = $('#hc-hours-out'), hState = $('#hc-state'),
        hMonth = $('#hc-month'), hYear = $('#hc-year'), hNote = $('#hc-rate-note');
    function hWattsNow() {
      if (hModel.value === 'custom') return parseFloat(hWatts.value) || 0;
      var m = (D.purifiers || []).find(function (x) { return x.id === hModel.value; });
      return m ? m.watts : 0;
    }
    function hRender() {
      var w = hWattsNow(), h = parseFloat(hHours.value) || 0, s = stateById(hState.value);
      var rate = (s && rateAt(s, D.tariff_default_units || 300)) || 0;
      hHoursOut.textContent = h + (h === 1 ? ' hour' : ' hours');
      var month = w * h * 30 / 1000 * rate;
      hMonth.textContent = inr(month);
      hYear.textContent = inr(w * h * 365 / 1000 * rate);
      if (s && hNote) {
        hNote.textContent = s.name + ': \u20b9' + rate.toFixed(2) + ' a unit, the base energy charge at ' +
          (D.tariff_default_units || 300) + ' units (' + s.effective_label + ').' +
          (s.partial ? ' Only slabs up to 100 units a month could be verified for ' + s.name + ', so this rate will understate a 300-unit bill \u2014 use the full calculator to enter your own rate.' : '') +
          ' Your own bill will differ.';
      }
    }
    hModel.addEventListener('change', function () {
      hWatts.value = hWattsNow();
      hWatts.disabled = hModel.value !== 'custom';
      hRender();
    });
    [hWatts, hHours].forEach(function (el) { el.addEventListener('input', hRender); });
    hState.addEventListener('change', hRender);
    hRender();
  }

  /* ---------- running cost ---------- */
  var rc = $('#rc');
  if (rc) {
    var modelSel = $('#rc-model', rc), wattsIn = $('#rc-watts', rc), hours = $('#rc-hours', rc),
        hoursOut = $('#rc-hours-out', rc), stateSel = $('#rc-state', rc), rateIn = $('#rc-rate', rc),
        rateHint = $('#rc-rate-hint', rc);

    if (!modelSel.options.length) {
    modelsWith('watts').forEach(function (m) {
      var o = document.createElement('option');
      o.value = m.id; o.textContent = m.name + ' — ' + m.watts + ' W';
      modelSel.appendChild(o);
    });
    var custom = document.createElement('option');
    custom.value = 'custom'; custom.textContent = 'Another purifier (enter watts)';
    modelSel.appendChild(custom);
    }

    if (!stateSel.options.length) {
    (D.tariffs || []).forEach(function (s) {
      var o = document.createElement('option');
      o.value = s.id; o.textContent = s.name;
      stateSel.appendChild(o);
    });
    }

    function setRateFromState() {
      var s = stateById(stateSel.value);
      var r = rateAt(s, D.tariff_default_units || 200);
      rateIn.value = r;
      rateHint.textContent = s
        ? 'Base energy charge of ₹' + r.toFixed(2) + '/kWh at ' + (D.tariff_default_units || 200) + ' units a month, ' + s.name + ' (' + s.effective_label + '). Override it with the rate on your own bill.'
        : '';
      if (s && s.partial) rateHint.textContent += ' Only slabs up to 100 units a month could be verified for ' + s.name + ', so this rate will understate a 300-unit bill \u2014 override it with your own.';
    }

    function currentWatts() {
      if (modelSel.value === 'custom') return parseFloat(wattsIn.value) || 0;
      var m = (D.purifiers || []).find(function (x) { return x.id === modelSel.value; });
      return m ? m.watts : 0;
    }

    function render() {
      var w = currentWatts(), h = parseFloat(hours.value), rate = parseFloat(rateIn.value) || 0;
      hoursOut.textContent = h + (h === 1 ? ' hour' : ' hours');
      var kwhMonth = w * h * 30 / 1000;
      var month = kwhMonth * rate, year = w * h * 365 / 1000 * rate;
      $('#rc-kwh').textContent = num(kwhMonth, 1) + ' kWh';
      $('#rc-month').textContent = inr(month);
      $('#rc-year').textContent = inr(year);
      $('#rc-season').textContent = inr(month * 4);
      $('#rc-formula').textContent = w + ' W × ' + h + ' h × 30 days ÷ 1,000 = ' + num(kwhMonth, 1) + ' kWh a month at ₹' + rate.toFixed(2) + ' a unit.';
      drawBars(rate, h);
    }

    function drawBars(rate, h) {
      var host = $('#rc-chart');
      if (!host) return;
      var rows = modelsWith('watts').map(function (m) {
        return { name: m.short || m.brand, full: m.name, cost: m.watts * h * 365 / 1000 * rate };
      }).sort(function (a, b) { return a.cost - b.cost; });
      var max = Math.max.apply(null, rows.map(function (r) { return r.cost; }).concat([1]));
      var barH = 30, gap = 12, top = 6, W = 420, labelW = 104, rightM = 76;
      var H = top + rows.length * (barH + gap);
      var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Yearly electricity cost by purifier">';
      rows.forEach(function (r, i) {
        var y = top + i * (barH + gap);
        var w = Math.max(2, (r.cost / max) * (W - labelW - rightM));
        s += '<text class="tick" x="0" y="' + (y + barH / 2 + 4) + '">' + r.name + '</text>';
        s += '<rect class="bar-track" x="' + labelW + '" y="' + y + '" width="' + (W - labelW - rightM) + '" height="' + barH + '" rx="6"></rect>';
        s += '<rect class="bar" x="' + labelW + '" y="' + y + '" width="' + w + '" height="' + barH + '" rx="6"></rect>';
        s += '<text class="tick" x="' + (W - rightM + 8) + '" y="' + (y + barH / 2 + 4) + '">' + inr(r.cost) + '/yr</text>';
      });
      s += '</svg>';
      host.innerHTML = s;
    }

    modelSel.addEventListener('change', function () {
      wattsIn.value = currentWatts();
      wattsIn.disabled = modelSel.value !== 'custom';
      render();
    });
    [wattsIn, hours, rateIn].forEach(function (el) { el.addEventListener('input', render); });
    stateSel.addEventListener('change', function () { setRateFromState(); render(); });

    stateSel.value = 'delhi';
    setRateFromState();
    wattsIn.value = currentWatts();
    wattsIn.disabled = true;
    render();
  }

  /* ---------- filter cost ---------- */
  var fc = $('#fc');
  if (fc) {
    var fHours = $('#fc-hours', fc), fHoursOut = $('#fc-hours-out', fc);
    function renderFilters() {
      var h = parseFloat(fHours.value);
      fHoursOut.textContent = h + (h === 1 ? ' hour' : ' hours') + ' a day';
      var body = $('#fc-body');
      body.innerHTML = '';
      var priced = modelsWith('filter_price_inr');
      priced.filter(function (m) { return m.filter_life_hours && m.filter_life_basis !== 'calendar'; }).forEach(function (m) {
        var perYear = m.filter_price_inr * (h * 365 / m.filter_life_hours);
        var tr = document.createElement('tr');
        var per1000 = m.filter_price_inr / m.filter_life_hours * 1000;
        tr.innerHTML =
          '<td><strong>' + m.name + '</strong><div class="micro muted">' + m.brand + '</div></td>' +
          '<td class="num" data-label="Filter price">' + inr(m.filter_price_inr) + '</td>' +
          '<td class="num" data-label="Stated life at these hours">' + num(m.filter_life_hours / (h * 365 / 12), 0) + ' months at ' + h + ' h/day</td>' +
          '<td class="num" data-label="Per 1,000 hours">' + inr(per1000) + '</td>' +
          '<td class="num" data-label="A year at these hours">' + inr(perYear) + '</td>';
        body.appendChild(tr);
      });
      var rest = priced.filter(function (m) { return !m.filter_life_hours || m.filter_life_basis === 'calendar'; });
      var el = $('#fc-priceonly');
      if (el) {
        el.innerHTML = rest.length
          ? '<p class="eyebrow" style="margin-bottom:8px">Price known, life not published</p>' +
            rest.map(function (m) { return '<div class="kv"><span>' + m.name + '</span><b>' + inr(m.filter_price_inr) + '</b></div>'; }).join('') +
            '<p class="micro muted" style="margin-top:10px">These makers publish a price but no rated life in run-hours \u2014 either no life at all, or a life stated in calendar years, which cannot honestly be turned into run-hours. So there is no yearly figure. We do not estimate one.</p>'
          : '';
      }
    }
    fHours.addEventListener('input', renderFilters);
    renderFilters();
  }

  /* ---------- room size ---------- */
  var rs = $('#rs');
  if (rs) {
    var area = $('#rs-area', rs), height = $('#rs-height', rs), ach = $('#rs-ach', rs), sqftIn = $('#rs-area-sqft', rs);
    function renderRoom() {
      var a = parseFloat(area.value) || 0, ht = parseFloat(height.value) || 0, n = parseFloat(ach.value) || 0;
      if (sqftIn && document.activeElement !== sqftIn) sqftIn.value = Math.round(a * 10.764);
      var need = a * ht * n;
      $('#rs-need').textContent = num(need, 0) + ' m³/h';
      var fits = (D.purifiers || []).filter(function (m) { return m.cadr_m3h && m.cadr_m3h >= need; })
        .sort(function (x, y) { return x.price_inr - y.price_inr; });
      var list = $('#rs-list');
      list.innerHTML = '';
      if (!fits.length) {
        list.innerHTML = '<p class="small muted">No purifier in our table reaches that CADR. Either the room is very large, or the air-change setting is high. Two units, or a bigger unit, is the honest answer.</p>';
        return;
      }
      fits.forEach(function (m) {
        var d = document.createElement('div');
        d.className = 'kv';
        d.innerHTML = '<span>' + m.name + ' <span class="micro muted">' + m.cadr_m3h + ' m³/h</span></span><b>' + inr(m.price_inr) + '</b>';
        list.appendChild(d);
      });
      var head = $('#rs-count');
      if (head) head.textContent = fits.length + ' of ' + (D.purifiers || []).length + ' models in our table clear ' + num(need, 0) + ' m³/h.';
    }
    [area, height, ach].forEach(function (el) { el.addEventListener('input', renderRoom); el.addEventListener('change', renderRoom); });
    if (sqftIn) sqftIn.addEventListener('input', function () { area.value = ((parseFloat(sqftIn.value) || 0) / 10.764).toFixed(1); renderRoom(); });
    $$('[data-area]', rs).forEach(function (b) {
      b.addEventListener('click', function () { area.value = b.getAttribute('data-area'); renderRoom(); });
    });
    renderRoom();
  }

  /* ---------- clear time ---------- */
  var ct = $('#ct');
  if (ct) {
    var ctArea = $('#ct-area'), ctHeight = $('#ct-height'), ctModel = $('#ct-model'), ctCadr = $('#ct-cadr'), ctHint = $('#ct-cadr-hint');
    if (!ctModel.options.length) {
    (D.purifiers || []).filter(function (m) { return m.cadr_m3h; }).forEach(function (m) {
      var o = document.createElement('option');
      o.value = m.id; o.textContent = m.name + ' — ' + m.cadr_m3h + ' m³/h';
      ctModel.appendChild(o);
    });
    var cus = document.createElement('option');
    cus.value = 'custom'; cus.textContent = 'Another purifier (enter CADR)';
    ctModel.appendChild(cus);
    }
    function cadrOf() {
      if (ctModel.value === 'custom') return parseFloat(ctCadr.value) || 0;
      var m = (D.purifiers || []).find(function (x) { return x.id === ctModel.value; });
      return m ? m.cadr_m3h : 0;
    }
    function mins(k, vol, cadr) { return cadr > 0 ? (k * vol / cadr) * 60 : 0; }
    function fmt(m) {
      if (!m) return '—';
      return m < 60 ? Math.round(m) + ' min' : (m / 60).toFixed(1) + ' h';
    }
    function renderCt() {
      var vol = (parseFloat(ctArea.value) || 0) * (parseFloat(ctHeight.value) || 0);
      var cadr = cadrOf();
      ctHint.textContent = 'Room volume ' + vol.toFixed(1) + ' m³. Time = air changes × volume ÷ CADR.';
      $('#ct-one').textContent = fmt(mins(1, vol, cadr));
      $('#ct-ninety').textContent = fmt(mins(2.3, vol, cadr));
      $('#ct-ninetynine').textContent = fmt(mins(4.6, vol, cadr));
      $('#ct-formula').textContent = 'One air change is ' + vol.toFixed(1) + ' m³ ÷ ' + cadr + ' m³/h. 90% removal takes 2.3 air changes, 99% takes 4.6.';
    }
    ctModel.addEventListener('change', function () {
      ctCadr.value = cadrOf();
      ctCadr.disabled = ctModel.value !== 'custom';
      renderCt();
    });
    [ctArea, ctHeight, ctCadr].forEach(function (el) { el.addEventListener('input', renderCt); });
    ctCadr.value = cadrOf();
    ctCadr.disabled = true;
    renderCt();
  }

  /* ---------- unit converters ---------- */
  var conv = $('#conv');
  if (conv) {
    var sqft = $('#conv-sqft'), m2 = $('#conv-m2'), cfm = $('#conv-cfm');
    sqft.addEventListener('input', function () {
      var v = parseFloat(sqft.value) || 0;
      m2.value = (v / 10.764).toFixed(1);
      $('#conv-sqft-out').textContent = '= ' + (v / 10.764).toFixed(1) + ' m²';
      $('#conv-m2-out').textContent = '= ' + v.toFixed(1) + ' sq ft';
    });
    m2.addEventListener('input', function () {
      var v = parseFloat(m2.value) || 0;
      sqft.value = (v * 10.764).toFixed(0);
      $('#conv-m2-out').textContent = '= ' + (v * 10.764).toFixed(1) + ' sq ft';
      $('#conv-sqft-out').textContent = '= ' + v.toFixed(1) + ' m²';
    });
    cfm.addEventListener('input', function () {
      var v = parseFloat(cfm.value) || 0;
      $('#conv-cfm-out').textContent = '= ' + Math.round(v * 1.699) + ' m³/h';
    });
  }

  /* ---------- five-year ownership ---------- */
  var ow = $('#ow');
  if (ow) {
    var YEARS = 5;
    var owModel = $('#ow-model', ow), owState = $('#ow-state', ow), owHours = $('#ow-hours', ow), owHoursOut = $('#ow-hours-out', ow);
    var costable = (D.purifiers || []).filter(function (m) {
      return m.watts && m.price_inr && m.filter_price_inr && m.filter_life_hours && m.filter_life_basis !== 'calendar';
    });
    if (!owModel.options.length) {
      costable.forEach(function (m) {
        var o = document.createElement('option');
        o.value = m.id; o.textContent = m.name + ' — ' + inr(m.price_inr);
        owModel.appendChild(o);
      });
    }
    if (!owState.options.length) {
      (D.tariffs || []).forEach(function (s) {
        var o = document.createElement('option');
        o.value = s.id; o.textContent = s.name;
        owState.appendChild(o);
      });
    }

    function owRender() {
      var m = costable.find(function (x) { return x.id === owModel.value; }) || costable[0];
      if (!m) return;
      var h = parseFloat(owHours.value) || 8;
      var s = stateById(owState.value);
      var rate = rateAt(s, D.tariff_default_units || 200) || 0;
      var h5 = h * 365 * YEARS;
      var kwh = m.watts * h5 / 1000;
      var elec = kwh * rate;
      var changes = Math.max(0, Math.ceil(h5 / m.filter_life_hours) - 1);
      var filters = m.filter_price_inr * changes;
      var total = m.price_inr + elec + filters;

      owHoursOut.textContent = h + (h === 1 ? ' hour' : ' hours');
      $('#ow-total').textContent = inr(total);
      $('#ow-machine').textContent = inr(m.price_inr);
      $('#ow-elec').textContent = inr(elec);
      $('#ow-filters').textContent = inr(filters);
      $('#ow-year').textContent = inr(total / YEARS);
      var bar = $('#ow-bar');
      if (bar && total > 0) {
        bar.children[0].style.width = (m.price_inr / total * 100) + '%';
        bar.children[1].style.width = (elec / total * 100) + '%';
        bar.children[2].style.width = (filters / total * 100) + '%';
      }
      var owNote = $('#ow-rate-note'); if (owNote) owNote.textContent = (s && s.partial) ? 'Note: for ' + s.name + ' only slabs up to 100 units a month could be verified, so this rate will understate the electricity cost \u2014 treat the total as a floor.' : '';
      $('#ow-formula').textContent = m.name + ' at ' + inr(m.price_inr) + ', ' + m.watts + ' W for ' + h +
        ' hours a day on ' + (s ? s.name : 'your state') + "'s ₹" + rate.toFixed(2) + ' a unit, and ' + changes +
        (changes === 0 ? ' (the filter in the box lasts the five years at this runtime)' :
          ' replacement filter' + (changes === 1 ? '' : 's') + ' at ' + inr(m.filter_price_inr)) + '.';
    }
    owModel.addEventListener('change', owRender);
    owState.addEventListener('change', owRender);
    owHours.addEventListener('input', owRender);
    owRender();
  }

  /* ---------- AQI check ---------- */
  var ac = $('#ac');
  if (ac) {
    var bands = D.bands || [];
    function bandForAqi(a) {
      for (var i = 0; i < bands.length; i++) { if (a <= bands[i].aqi_max) return bands[i]; }
      return bands[bands.length - 1];
    }
    var citySel = $('#ac-city', ac), aqiIn = $('#ac-aqi', ac);
    if (!citySel.options.length) {
      (D.cities || []).forEach(function (c) {
        var o = document.createElement('option');
        o.value = c.slug; o.textContent = c.name + ' — ' + c.pm25_2025 + ' µg/m³ (2025)';
        citySel.appendChild(o);
      });
      var any = document.createElement('option');
      any.value = ''; any.textContent = 'Not listed — I will type my own AQI';
      citySel.appendChild(any);
    }

    /* A city figure is a yearly average, so it is read against the yearly WHO
       guideline. CPCB's bands describe a daily reading and are never applied to it. */
    function fromCity() {
      var c = (D.cities || []).find(function (x) { return x.slug === citySel.value; });
      if (!c) return;
      aqiIn.value = '';
      var ratio = c.pm25_2025 / 5;
      var out = $('#ac-out');
      out.innerHTML = '<p class="eyebrow">Annual average, 2025</p>' +
        '<div class="figure" style="margin-top:10px">' + c.pm25_2025 + ' <small>µg/m³</small></div>' +
        '<p class="lede" style="margin-top:14px">About ' + num(ratio, 0) + '× the WHO annual guideline for PM2.5 of 5 µg/m³.</p>' +
        '<p class="small muted" style="margin-top:12px">That is a yearly average, not a reading for today, and a daily AQI can sit well above or below it. For today, type the AQI your own app shows and read that against the CPCB bands below.</p>';
      $('#ac-caption').textContent = c.name + ', ' + c.state_name + ' — annual average PM2.5 in 2025: ' + c.pm25_2025 + ' µg/m³ (IQAir).';
    }
    function fromAqi() {
      var a = parseFloat(aqiIn.value);
      if (isNaN(a)) return;
      var b = bandForAqi(a);
      var out = $('#ac-out');
      out.innerHTML = '<p class="eyebrow">CPCB band, from a daily AQI</p>' +
        '<div class="figure" style="margin-top:10px">' + b.name + '</div>' +
        '<p class="lede" style="margin-top:14px">' + b.advice + '</p>' +
        '<p class="small muted" style="margin-top:12px">A CPCB band describes a daily reading. It is not a way to classify a yearly average, so the city figures above are not put into these bands.</p>';
      $('#ac-caption').textContent = 'Your AQI reading: ' + a + '. CPCB bands are built on PM2.5 and PM10 breakpoints for a daily reading.';
    }
    citySel.addEventListener('change', fromCity);
    aqiIn.addEventListener('input', function () { if (aqiIn.value === '') { if (citySel.value) fromCity(); else { $('#ac-out').innerHTML = ''; $('#ac-caption').textContent = ''; } } else fromAqi(); });
    if (D.cities && D.cities.length) { citySel.value = 'delhi'; fromCity(); }
  }
})();
