(() => {
  const $ = (sel) => document.querySelector(sel);
  const fileInput = $('#fileInput');
  const dropzone = $('#dropzone');
  const demoBtn = $('#demoBtn');
  const themeToggle = $('#themeToggle');

  const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
  const pf = new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 2 });

  // Theme
  function applyTheme(mode) {
    const root = document.documentElement;
    if (mode === 'light') {
      root.classList.add('light');
      document.body.classList.add('light');
    } else {
      root.classList.remove('light');
      document.body.classList.remove('light');
    }
    localStorage.setItem('theme', mode);
  }
  function initTheme() {
    const saved = localStorage.getItem('theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved ? saved : (prefersDark ? 'dark' : 'light'));
  }

  // Utils
  const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);
  function toNumber(x) {
    if (x === null || x === undefined) return NaN;
    if (typeof x === 'number') return x;
    const s = String(x).replace(/[,\s]/g, '');
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : NaN;
  }
  function parseDate(s) {
    // Try ISO or DD.MM.YYYY
    const t = (s || '').trim();
    const d1 = new Date(t);
    if (!isNaN(d1)) return d1;
    const m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
    if (m) {
      const day = parseInt(m[1], 10);
      const mon = parseInt(m[2], 10) - 1;
      const yr = parseInt(m[3], 10);
      const y = yr < 100 ? 2000 + yr : yr;
      const d2 = new Date(y, mon, day);
      if (!isNaN(d2)) return d2;
    }
    return null;
  }
  function normalize(h) {
    return (h || '').toLowerCase().replace(/[_\s-]+/g, ' ').trim();
  }

  function detectColumns(headers) {
    const map = { date: null, open: null, high: null, low: null, close: null, adjclose: null, volume: null };
    const synonyms = {
      date: ['date', 'tarih', 'zaman'],
      open: ['open', 'açılış', 'acilis'],
      high: ['high', 'yüksek', 'yuksek'],
      low: ['low', 'düşük', 'dusuk'],
      close: ['close', 'kapanış', 'kapanis'],
      adjclose: ['adj close', 'adjusted close', 'adjclose', 'adj_close', 'duzeltilmis kapanis', 'düzeltilmiş kapanış'],
      volume: ['volume', 'hacim']
    };
    headers.forEach((h, idx) => {
      const n = normalize(h);
      for (const key of Object.keys(synonyms)) {
        if (synonyms[key].some(s => n === s || n.includes(s))) {
          if (map[key] === null) map[key] = idx;
        }
      }
      if (n === 'adj close' || n === 'adj. close') map.adjclose = idx;
    });
    // Fallbacks
    if (map.date === null) {
      const idx = headers.findIndex(h => /date|tarih/i.test(h));
      if (idx >= 0) map.date = idx;
    }
    if (map.close === null) {
      const idx = headers.findIndex(h => /close|kapan/i.test(h));
      if (idx >= 0) map.close = idx;
    }
    if (map.volume === null) {
      const idx = headers.findIndex(h => /volume|hacim/i.test(h));
      if (idx >= 0) map.volume = idx;
    }
    return map;
  }

  function movingAverage(values, window) {
    const out = new Array(values.length).fill(NaN);
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (isFiniteNumber(v)) sum += v; else sum += 0;
      if (i >= window) {
        const old = values[i - window];
        if (isFiniteNumber(old)) sum -= old;
      }
      if (i >= window - 1) {
        out[i] = sum / window;
      }
    }
    return out;
  }

  function stddev(values) {
    const filtered = values.filter((v) => Number.isFinite(v));
    const n = filtered.length;
    if (n <= 1) return 0;
    const mean = filtered.reduce((a,b)=>a+b,0) / n;
    let s2 = 0;
    for (const v of filtered) s2 += (v - mean) * (v - mean);
    return Math.sqrt(s2 / (n - 1));
  }

  function computeAnalytics(rows) {
    const dates = [];
    const open = [], high = [], low = [], close = [], adjClose = [], volume = [];
    for (const r of rows) {
      dates.push(r.date);
      open.push(r.open);
      high.push(r.high);
      low.push(r.low);
      close.push(r.close);
      adjClose.push(r.adjClose);
      volume.push(r.volume);
    }
    const price = adjClose.some(isFiniteNumber) ? adjClose.map((v, i) => isFiniteNumber(v) ? v : close[i]) : close;
    const returns = price.map((p, i) => (i === 0 || !isFiniteNumber(p) || !isFiniteNumber(price[i-1])) ? NaN : (p / price[i-1] - 1));
    const sma20 = movingAverage(price, 20);
    const sma50 = movingAverage(price, 50);

    // Drawdown
    const drawdown = new Array(price.length).fill(NaN);
    let peak = -Infinity;
    for (let i = 0; i < price.length; i++) {
      const p = price[i];
      if (!isFiniteNumber(p)) continue;
      if (p > peak) peak = p;
      drawdown[i] = peak > 0 ? (p / peak - 1) : 0;
    }

    const lastIdx = price.map((v,i)=>[v,i]).filter(([v])=>isFiniteNumber(v)).map(([,i])=>i).pop();
    const lastPrice = lastIdx !== undefined ? price[lastIdx] : NaN;
    const change = lastIdx && lastIdx > 0 && isFiniteNumber(price[lastIdx-1]) ? (price[lastIdx] / price[lastIdx-1] - 1) : NaN;

    const dailyStd = stddev(returns);
    const volAnn = dailyStd * Math.sqrt(252);
    const meanDaily = (returns.filter(Number.isFinite).reduce((a,b)=>a+b,0)) / Math.max(1, returns.filter(Number.isFinite).length);
    const sharpe = dailyStd > 0 ? (meanDaily / dailyStd) * Math.sqrt(252) : NaN;
    const maxDD = Math.min(0, ...drawdown.filter(Number.isFinite));

    return {
      series: { dates, open, high, low, close, price, volume, sma20, sma50, returns, drawdown },
      metrics: { lastPrice, change, volAnn, sharpe, maxDD, meanDaily }
    };
  }

  function renderMetrics(m) {
    $('#metric-last').textContent = isFiniteNumber(m.lastPrice) ? nf.format(m.lastPrice) : '—';
    $('#metric-change').textContent = Number.isFinite(m.change) ? pf.format(m.change) : '—';
    $('#metric-vol').textContent = Number.isFinite(m.volAnn) ? pf.format(m.volAnn) : '—';
    $('#metric-sharpe').textContent = Number.isFinite(m.sharpe) ? nf.format(m.sharpe) : '—';
    $('#metric-dd').textContent = Number.isFinite(m.maxDD) ? pf.format(m.maxDD) : '—';
    $('#metric-avg').textContent = Number.isFinite(m.meanDaily) ? pf.format(m.meanDaily) : '—';
  }

  function renderCharts(series) {
    const x = series.dates;
    const hasOHLC = series.open.some(Number.isFinite) && series.high.some(Number.isFinite) && series.low.some(Number.isFinite) && series.close.some(Number.isFinite);

    const traces = [];
    if (hasOHLC) {
      traces.push({
        type: 'candlestick',
        x,
        open: series.open,
        high: series.high,
        low: series.low,
        close: series.close,
        name: 'OHLC',
        increasing: { line: { color: '#7ee787' } },
        decreasing: { line: { color: '#ff6b6b' } }
      });
    } else {
      traces.push({
        type: 'scatter', mode: 'lines',
        x, y: series.price, name: 'Fiyat', line: { color: '#6ea8fe', width: 2 }
      });
    }
    traces.push({ type: 'scatter', mode: 'lines', x, y: series.sma20, name: 'SMA20', line: { color: '#f59e0b', width: 1.5 }, hovertemplate: '%{y:.2f}<extra>SMA20</extra>'});
    traces.push({ type: 'scatter', mode: 'lines', x, y: series.sma50, name: 'SMA50', line: { color: '#a78bfa', width: 1.5 }, hovertemplate: '%{y:.2f}<extra>SMA50</extra>'});

    Plotly.newPlot('chart-price', traces, {
      margin: { t: 20, r: 20, b: 30, l: 40 },
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      xaxis: { gridcolor: 'rgba(255,255,255,0.08)' },
      yaxis: { gridcolor: 'rgba(255,255,255,0.08)' },
      legend: { orientation: 'h' }
    }, { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['select2d','lasso2d'] });

    Plotly.newPlot('chart-volume', [
      { type: 'bar', x, y: series.volume, name: 'Hacim', marker: { color: '#6ea8fe' } }
    ], {
      margin: { t: 20, r: 20, b: 30, l: 40 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      xaxis: { gridcolor: 'rgba(255,255,255,0.08)' }, yaxis: { gridcolor: 'rgba(255,255,255,0.08)' }
    }, { responsive: true, displaylogo: false });

    Plotly.newPlot('chart-returns', [
      { type: 'histogram', x: series.returns.filter(Number.isFinite), nbinsx: 40, marker: { color: '#7ee787' }, hovertemplate: '%{x:.2%}<extra></extra>' }
    ], {
      margin: { t: 20, r: 20, b: 30, l: 40 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      xaxis: { tickformat: '.2%', gridcolor: 'rgba(255,255,255,0.08)' }, yaxis: { gridcolor: 'rgba(255,255,255,0.08)' }
    }, { responsive: true, displaylogo: false });

    Plotly.newPlot('chart-drawdown', [
      { type: 'scatter', mode: 'lines', x, y: series.drawdown, fill: 'tozeroy', name: 'Drawdown', line: { color: '#ff6b6b' }, hovertemplate: '%{y:.2%}<extra></extra>' }
    ], {
      margin: { t: 20, r: 20, b: 30, l: 40 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      xaxis: { gridcolor: 'rgba(255,255,255,0.08)' }, yaxis: { tickformat: '.0%', gridcolor: 'rgba(255,255,255,0.08)', range: [-1, 0] }
    }, { responsive: true, displaylogo: false });
  }

  function rowsFromCsv(csvText) {
    const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
    if (parsed.errors && parsed.errors.length) {
      console.warn('CSV parse warnings:', parsed.errors.slice(0,3));
    }
    const headers = parsed.meta && parsed.meta.fields ? parsed.meta.fields : (parsed.data.length ? Object.keys(parsed.data[0]) : []);
    const col = detectColumns(headers);

    const rows = [];
    for (const raw of parsed.data) {
      const d = parseDate(raw[headers[col.date]]);
      if (!d) continue;
      const row = {
        date: d,
        open: col.open !== null ? toNumber(raw[headers[col.open]]) : NaN,
        high: col.high !== null ? toNumber(raw[headers[col.high]]) : NaN,
        low: col.low !== null ? toNumber(raw[headers[col.low]]) : NaN,
        close: col.close !== null ? toNumber(raw[headers[col.close]]) : NaN,
        adjClose: col.adjclose !== null ? toNumber(raw[headers[col.adjclose]]) : NaN,
        volume: col.volume !== null ? toNumber(raw[headers[col.volume]]) : NaN,
      };
      rows.push(row);
    }
    rows.sort((a,b)=>a.date - b.date);
    return rows;
  }

  function runPipeline(csvText, label) {
    $('#fileName').textContent = label || 'Yüklendi';
    const rows = rowsFromCsv(csvText);
    if (!rows.length) {
      alert('Veri okunamadı. Lütfen geçerli bir CSV deneyin.');
      return;
    }
    const { series, metrics } = computeAnalytics(rows);
    renderMetrics(metrics);
    // Convert dates to ISO strings for Plotly
    series.dates = series.dates.map(d => d instanceof Date ? d.toISOString().slice(0,10) : d);
    renderCharts(series);
  }

  function generateDemoCsv(days = 260) {
    // Deterministic pseudo-random for repeatability
    let seed = 42;
    const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

    const rows = [];
    let price = 100;
    let date = new Date();
    let generated = 0;
    while (generated < days) {
      date.setDate(date.getDate() - 1);
      const wd = date.getDay();
      if (wd === 0 || wd === 6) continue; // skip weekends
      const prev = price;
      const drift = (rand() - 0.5) * 0.02; // +/-1%
      price = Math.max(5, prev * (1 + drift));
      const o = prev * (1 + (rand() - 0.5) * 0.004);
      const c = price;
      const h = Math.max(o, c) * (1 + rand() * 0.004);
      const l = Math.min(o, c) * (1 - rand() * 0.004);
      const v = Math.round(5e5 + rand() * 8e5);
      rows.push({
        Date: date.toISOString().slice(0,10),
        Open: o.toFixed(2), High: h.toFixed(2), Low: l.toFixed(2), Close: c.toFixed(2), 'Adj Close': c.toFixed(2), Volume: v
      });
      generated++;
    }
    rows.reverse();
    const header = ['Date','Open','High','Low','Close','Adj Close','Volume'];
    const csv = [header.join(',')].concat(rows.map(r => header.map(h => r[h]).join(','))).join('\n');
    return csv;
  }

  // Event wiring
  fileInput.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => runPipeline(String(reader.result), f.name);
    reader.readAsText(f);
  });

  ;['dragenter','dragover'].forEach(evt => dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); }));
  ;['dragleave','drop'].forEach(evt => dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove('drag-over'); }));
  dropzone.addEventListener('drop', (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => runPipeline(String(reader.result), f.name);
    reader.readAsText(f);
  });

  demoBtn.addEventListener('click', () => {
    const csv = generateDemoCsv(300);
    runPipeline(csv, 'Örnek veri (sentetik)');
  });

  themeToggle.addEventListener('click', () => {
    const isLight = document.documentElement.classList.contains('light');
    applyTheme(isLight ? 'dark' : 'light');
  });

  // Init
  initTheme();
})();
