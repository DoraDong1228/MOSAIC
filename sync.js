// sync.js —— 立即显示右下角二维码面板 + Supabase 实时连接
(function () {
  const SUPABASE_URL = 'https://ahxkfqzrtfcwdlhjawag.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6KCyeYtN677f7nuWwMfysw_BKG6Hnwr';

  const params = new URLSearchParams(window.location.search);
  const roomFromUrl = params.get('room');
  const isPhone = !!roomFromUrl;
  const room = roomFromUrl || Math.random().toString(36).slice(2, 8).toUpperCase();

  let panelBuilt = false;
  let statusEl = null;
  let qrImg = null;

  function getBaseUrl() {
    if (location.protocol === 'file:') {
      return location.href.split('?')[0];
    }
    return location.origin + location.pathname;
  }

  // 1. 无论 Supabase 是否连上，立刻显示右下角面板
  function showInitialPanel() {
    if (panelBuilt) return;
    panelBuilt = true;

    const base = getBaseUrl();
    const phoneUrl = `${base}?room=${room}`;

    if (isPhone) {
      buildPhonePanel();
      return;
    }

    const box = document.createElement('div');
    box.id = 'mosaic-qr-panel';
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;background:rgba(0,0,0,.82);color:#fff;padding:12px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;max-width:230px;box-shadow:0 4px 16px rgba(0,0,0,.3);';
    box.innerHTML = `
      <div style="font-weight:700;margin-bottom:4px;">手机扫码控制</div>
      <div style="margin-bottom:6px;">房间号：<b>${room}</b></div>
      < img id="mosaic-qr-img" alt="二维码" width="160" height="160"
        src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(phoneUrl)}"
        style="background:#fff;border-radius:6px;display:block;margin-bottom:6px;">
      <div id="mosaic-qr-status" style="margin-bottom:4px;color:#ffd166;">连接中...</div>
      <div style="word-break:break-all;opacity:.85;font-size:12px;">${phoneUrl}</div>
    `;
    document.body.appendChild(box);

    statusEl = document.getElementById('mosaic-qr-status');
    qrImg = document.getElementById('mosaic-qr-img');

    // 二维码图片加载失败兜底
    qrImg.onerror = () => {
      qrImg.style.display = 'none';
      const fallback = document.createElement('div');
      fallback.style.cssText = 'padding:8px;background:#fff;color:#111;border-radius:6px;font-size:12px;word-break:break-all;margin-bottom:6px;';
      fallback.textContent = '二维码图片加载失败，请手动复制下方链接在手机打开：' + phoneUrl;
      box.insertBefore(fallback, statusEl);
    };
  }

  // 2. 加载 Supabase SDK 并连接
  function loadSupabase() {
    if (window.supabase && window.supabase.createClient) {
      initSupabase();
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = initSupabase;
    s.onerror = () => {
      if (statusEl) statusEl.textContent = 'SDK加载失败（网络/CDN）';
    };
    document.head.appendChild(s);
  }

  function initSupabase() {
    try {
      // 避免和全局 supabase 变量名冲突
      const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      const channel = client.channel(`mosaic-room-${room}`, {
        config: { broadcast: { self: false } }
      });

      if (!isPhone) {
        channel.on('broadcast', { event: 'control' }, ({ payload }) => {
          handleRemoteAction(payload);
        });
      }

      channel.subscribe((status) => {
        console.log('Supabase status:', status);
        if (statusEl) statusEl.textContent = '状态：' + status;
        if (status === 'SUBSCRIBED' && statusEl) {
          statusEl.textContent = '已连接';
        }
      });

      window.__sendRemote = (action, value) => {
        channel.send({
          type: 'broadcast',
          event: 'control',
          payload: { action, value, ts: Date.now() }
        });
      };
    } catch (err) {
      console.error(err);
      if (statusEl) statusEl.textContent = '连接失败：' + err.message;
    }
  }

  function handleRemoteAction(payload) {
    const action = payload && payload.action;
    const step = window.innerHeight * 0.85;
    if (action === 'next') window.scrollBy({ top: step, behavior: 'smooth' });
    if (action === 'prev') window.scrollBy({ top: -step, behavior: 'smooth' });
    if (action === 'down') window.scrollBy({ top: window.innerHeight * 0.35, behavior: 'smooth' });
    if (action === 'up') window.scrollBy({ top: -window.innerHeight * 0.35, behavior: 'smooth' });
    if (action === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (action === 'fullscreen') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    }
  }

  function buildPhonePanel() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:100000;padding:12px;background:rgba(0,0,0,.86);display:grid;grid-template-columns:repeat(2,1fr);gap:10px;font:16px system-ui,sans-serif;';
    const buttons = [
      ['prev', '上一页'],
      ['next', '下一页'],
      ['up', '向上滚动'],
      ['down', '向下滚动'],
      ['top', '回到顶部'],
      ['fullscreen', '切换全屏']
    ];
    buttons.forEach(([action, label]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'padding:14px;border:0;border-radius:10px;background:#fff;color:#111;font-size:16px;';
      b.onclick = () => {
        if (window.__sendRemote) window.__sendRemote(action);
      };
      wrap.appendChild(b);
    });
    document.body.appendChild(wrap);
  }

  function start() {
    showInitialPanel();
    loadSupabase();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();