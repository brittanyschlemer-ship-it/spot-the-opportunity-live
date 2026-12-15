/* Shared client code: websocket with reconnect and server-clock sync, plus slide rendering helpers. */
window.GS = (function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let offset = 0;
  const now = () => Date.now() + offset;
  const remaining = (t) => (t.running ? Math.max(0, t.endsAt - now()) : t.left);

  function connect(opts) {
    let ws, retry = 0, best = Infinity, closed = false, timer;
    const pings = new Map();
    const send = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
    const ping = () => { const id = Math.random().toString(36).slice(2); pings.set(id, performance.now()); send({ t: 'ping', id }); };
    function open() {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      ws.onopen = () => { retry = 0; best = Infinity; send(opts.hello()); for (let i = 0; i < 5; i++) setTimeout(ping, i * 180); if (opts.onStatus) opts.onStatus('online'); };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.t === 'pong') { const t0 = pings.get(m.id); pings.delete(m.id); if (t0 == null) return; const rtt = performance.now() - t0; if (rtt < best) { best = rtt; offset = m.serverNow + rtt / 2 - Date.now(); } return; }
        if (m.t === 'state' && best === Infinity) offset = m.serverNow - Date.now();
        opts.onMsg(m);
      };
      ws.onclose = () => { if (closed) return; if (opts.onStatus) opts.onStatus('offline'); setTimeout(open, Math.min(4000, 600 * Math.pow(2, retry++))); };
      ws.onerror = () => { try { ws.close(); } catch (e) { /* ignore */ } };
    }
    timer = setInterval(() => { if (ws && ws.readyState === 1) ping(); }, 12000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (!ws || ws.readyState > 1)) open(); });
    open();
    return { send, close: () => { closed = true; clearInterval(timer); try { ws.close(); } catch (e) { /* ignore */ } } };
  }

  // Slides expect {teamCount, teams:[{name, s:[r1,r2,r3]}]}
  function slideState(st) {
    return { teamCount: st.teamCount, teams: [0, 1, 2].map((i) => ({ name: (st.teams[i] && st.teams[i].name) || 'Team ' + (i + 1), s: st.scores[i] || [0, 0, 0] })) };
  }
  function wrapBars(root) { root.querySelectorAll('.bar').forEach((b) => { const w = document.createElement('div'); while (b.firstChild) w.appendChild(b.firstChild); b.appendChild(w); }); }
  function renderSlide(el, st) { el.innerHTML = window.SLIDES[st.scene].render(slideState(st), esc); wrapBars(el); tick(el, st.timer); }
  function tick(root, t) {
    const rem = remaining(t), d = t.duration;
    root.querySelectorAll('[data-timer]').forEach((e) => { e.textContent = !d ? '' : (rem === 0 && !t.running && t.left === 0 ? 'TIME!' : fmt(rem)); });
    root.querySelectorAll('[data-timerbadge]').forEach((e) => { e.classList.toggle('warn', d > 0 && t.running && rem > 0 && rem <= 10000); e.classList.toggle('done', d > 0 && rem === 0 && !t.running); });
  }
  function fit(stage) { stage.style.setProperty('--s', Math.min(window.innerWidth / 1280, window.innerHeight / 720)); }
  return { connect, esc, fmt, now, remaining, renderSlide, tick, fit };
})();
