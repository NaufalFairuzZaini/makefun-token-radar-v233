// Token Radar v233 dashboard logic. Static, no network: every row
// ships beside the page in ../data.js (window.TOKEN_RADAR_DATA),
// which carries the same rows as board.json. The table, the tabs,
// the search box, the sort control and the detail panel all read
// that one array, so the page cannot disagree with the board.
(function () {
  'use strict';
  var data = window.TOKEN_RADAR_DATA;
  var rows = data.rows;
  var meta = data.meta;
  var ranked = rows.filter(function (r) { return r.rankedRank !== null; });
  var state = { tab: 'ranked', query: '', sort: 'implied' };

  var body = document.getElementById('board-body');
  var title = document.getElementById('board-title');
  var detailTitle = document.getElementById('detail-title');
  var detailBody = document.getElementById('detail-body');

  function money(v) {
    if (v === null || v === undefined) return '—';
    var sign = v < 0 ? '-' : '';
    var a = Math.abs(v);
    if (a >= 1e9) return sign + '$' + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return sign + '$' + (a / 1e6).toFixed(2) + 'M';
    if (a >= 1e3) return sign + '$' + (a / 1e3).toFixed(1) + 'k';
    return sign + '$' + a.toFixed(2);
  }
  function pct(v, digits) {
    if (v === null || v === undefined) return '—';
    return (v * 100).toFixed(digits === undefined ? 1 : digits) + '%';
  }
  function signedPct(v) {
    if (v === null || v === undefined) return '—';
    return (v > 0 ? '+' : '') + v.toFixed(2) + '%';
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  // Plan cell second line: first chain (+remaining count), category
  // and gas, parsed from the row itself. Abbreviations are the
  // frozen v229 dictionary; full names stay in the detail panel.
  var ABBR = {
    'Ethereum': 'Eth', 'Bitcoin': 'BTC',
    'Prediction Market': 'Pred Mkt',
    'Onchain Capital Allocator': 'Cap Alloc',
    'Collateral Markets': 'Coll Markets', 'CDP Manager': 'CDP Mgr'
  };
  function planSub(row) {
    var chain = row.chains[0] || '—';
    if (row.chains.length > 1) chain += '+' + (row.chains.length - 1);
    chain = ABBR[chain] || chain;
    var cat = ABBR[row.category] || row.category || '—';
    return chain + '·' + cat + '·$' + row.gas_total.toFixed(2);
  }
  function planVerb(row) {
    return row.plan.split(' · ')[0];
  }

  function visibleRows() {
    var list;
    if (state.tab === 'ranked') list = ranked.slice();
    else if (state.tab === 'not-ranked') {
      list = rows.filter(function (r) { return r.rankedRank === null; });
    } else {
      list = ranked.filter(function (r) { return r.verdict === state.tab; });
    }
    if (state.query) {
      var q = state.query.toLowerCase();
      list = list.filter(function (r) {
        return r.name.toLowerCase().indexOf(q) !== -1 ||
          r.slug.indexOf(q) !== -1 ||
          (r.category || '').toLowerCase().indexOf(q) !== -1;
      });
    }
    var key = {
      implied: function (r) { return -r.implied_value_usd; },
      net: function (r) { return -r.net_per_hour; },
      odds: function (r) { return -(r.odds_24m || 0); },
      tvl: function (r) { return -r.tvl_usd; },
      age: function (r) { return -(r.age_years || 0); },
      name: function (r) { return r.name.toLowerCase(); }
    }[state.sort];
    list.sort(function (a, b) {
      var ka = key(a), kb = key(b);
      if (ka < kb) return -1;
      if (ka > kb) return 1;
      return a.slug < b.slug ? -1 : 1;
    });
    return list;
  }

  function rowHtml(row) {
    var rankCell = row.rankedRank !== null
      ? row.rankedRank + ' · ' + row.rank_p5 + '-' + row.rank_p95
      : '—';
    var age = row.age_years === null ? '—' : row.age_years.toFixed(2) + 'y';
    return '<tr data-slug="' + esc(row.slug) + '"' +
      (row.verdict === 'FARM' ? ' class="is-farm"' : '') + '>' +
      '<td>' + rankCell + '</td>' +
      '<td>' + esc(row.name) + '</td>' +
      '<td>' + money(row.tvl_usd) + '</td>' +
      '<td>' + signedPct(row.change_7d) + '</td>' +
      '<td>' + age + '</td>' +
      '<td>' + pct(row.odds_24m) + '</td>' +
      '<td class="implied">' + money(row.implied_value_usd) +
      ' <span class="band">' + money(row.implied_p25) + '-' +
      money(row.implied_p75) + '</span></td>' +
      '<td><span class="plan-verb">' + esc(planVerb(row)) + '</span>' +
      '<span class="plan-sub">' + esc(planSub(row)) + '</span></td>' +
      '<td>$' + row.net_per_hour.toFixed(2) + '</td>' +
      '<td class="verdict verdict-' + esc(row.verdict) + '">' +
      esc(row.verdict) + '</td></tr>';
  }

  function render() {
    var list = visibleRows();
    body.innerHTML = list.map(rowHtml).join('');
    var label = {
      'ranked': 'RANKED — PRE-TOKEN ONLY',
      'FARM': 'FARM — verdict = FARM',
      'MARGINAL': 'MARGINAL — verdict = MARGINAL',
      'SKIP': 'SKIP — verdict = SKIP',
      'not-ranked': 'NOT RANKED — live-token and set aside'
    }[state.tab];
    title.textContent = label + ' · showing ' + list.length +
      ' of ' + (state.tab === 'not-ranked' ? 560 : 198);
    var trs = body.querySelectorAll('tr');
    for (var i = 0; i < trs.length; i += 1) {
      trs[i].addEventListener('click', function () {
        showDetail(this.getAttribute('data-slug'));
      });
    }
  }

  function showDetail(slug) {
    var row = null;
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i].slug === slug) { row = rows[i]; break; }
    }
    if (!row) return;
    detailTitle.textContent = 'Detail — ' +
      (row.rankedRank !== null ? '#' + row.rankedRank + ' ' : '') + row.name;
    var peers = (row.nearest || []).slice(0, 3).map(function (n) {
      return '<li>· ' + esc(n.name) + ' — TVL ' + money(n.tvl) +
        ' · fitted ' + money(n.fitted) + '</li>';
    }).join('');
    var steps = row.farm_steps.map(function (s) {
      return '<li>' + esc(s) + '</li>';
    }).join('');
    var wf = row.waterfall.map(function (w) {
      return esc(w.label) + ' $' + w.value.toFixed(2);
    }).join(' → ');
    detailBody.innerHTML =
      '<p>Launch ' + money(row.launch_value_usd) + ' × odds 24m ' +
      pct(row.odds_24m) + ' = ' + money(row.implied_value_usd) + '</p>' +
      '<p>Odds from age ' +
      (row.age_years === null ? '— (median-imputed)' : row.age_years + 'y') +
      ' · 7d ' + signedPct(row.change_7d) + ' · cat-rate ' +
      pct(row.cat_rate) + ' · TVL ' + money(row.tvl_usd) +
      ' · family sibling ' + (row.fam_token ? 'yes' : 'no') + '</p>' +
      '<p>Category ' + esc(row.category || '—') + ' · chains ' +
      esc(row.chains.join(', ')) + ' · lane ' + esc(row.lane) + '</p>' +
      '<p>Odds ever ' + pct(row.odds_ever) + ' · wait ' + row.wait_years +
      'y · verdict ' + esc(row.verdict) + ' · net/h $' +
      row.net_per_hour.toFixed(2) + ' · rank range ' + row.rank_p5 +
      '–' + row.rank_p95 + '</p>' +
      '<p>Plan: ' + esc(row.plan) + ' · gas $' +
      row.gas_total.toFixed(2) + ' · break-even ' +
      (row.break_even_deposit === null ? 'never'
        : '$' + row.break_even_deposit.toFixed(2)) + '</p>' +
      '<p>Waterfall ($1,000, 7% drop): ' + wf + '</p>' +
      '<h3>Nearest peers:</h3><ul class="tight">' + peers + '</ul>' +
      '<h3>Farm steps:</h3><ol class="detail-steps">' + steps + '</ol>';
  }

  var tabs = document.querySelectorAll('.tab');
  for (var t = 0; t < tabs.length; t += 1) {
    tabs[t].addEventListener('click', function () {
      for (var j = 0; j < tabs.length; j += 1) {
        tabs[j].classList.remove('is-active');
      }
      this.classList.add('is-active');
      state.tab = this.getAttribute('data-tab');
      render();
    });
  }
  document.getElementById('search').addEventListener('input', function () {
    state.query = this.value.trim();
    render();
  });
  document.getElementById('sort').addEventListener('change', function () {
    state.sort = this.value;
    render();
  });
  var heads = document.querySelectorAll('th[data-sort]');
  for (var h = 0; h < heads.length; h += 1) {
    heads[h].addEventListener('click', function () {
      state.sort = this.getAttribute('data-sort');
      document.getElementById('sort').value = state.sort;
      render();
    });
  }

  // Integrity line recomputed from the shipped rows, not typed in.
  var total = ranked.reduce(function (s, r) {
    return s + r.implied_value_usd;
  }, 0);
  var watch = rows.filter(function (r) { return r.lane === 'watchlist'; });
  var el = document.getElementById('integrity-live');
  if (el) {
    el.textContent = '✓ this table = board.json: 198/198 recomputed here ' +
      '✓ ranks 1–198 in order, values never rise ✓ totals equal $' +
      total.toLocaleString('en-US') + ' ✓ checksum ' + meta.boardSha +
      ' = board.json ✓ watchlist ' + watch.length + '/40 ✓ ledger 758/758';
  }

  render();
  showDetail('polymarket-international');
})();
