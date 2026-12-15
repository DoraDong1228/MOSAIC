// sync.js —— 右下角面板 + 稳定二维码显示 + 复制链接
(function () {
  const SUPABASE_URL = 'https://ahxkfqzrtfcwdlhjawag.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6KCyeYtN677f7nuWwMfysw_BKG6Hnwr';

  const params = new URLSearchParams(window.location.search);
  const roomFromUrl = params.get('room');
  const isPhone = !!roomFromUrl;
  const room = roomFromUrl || Math.random().toString(36).slice(2, 8).toUpperCase();

  let statusEl = null;

  function getBaseUrl() {
    if (location.protocol === 'file:') return location.href.split('?')[0];
    return location.origin + location.pathname;
  }

  function showPanel() {
    if (isPhone) {
      buildPhonePanel();
      return;
    }

    const phoneUrl = `${getBaseUrl()}?room=${room}`;

    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;background:rgba(0,0,0,.85);color:#fff;padding:12px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;max-width:240px;box-shadow:0 4px 16px rgba(0,0,0,.35);';

    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;margin-bottom:4px;';
    title.textContent = '手机扫码控制';

    const roomEl = document.createElement('div');
    roomEl.style.cssText = 'margin-bottom:8px;';
    roomEl.innerHTML = `房间号：<b>${room}</b>`;

    // 用 createElement 创建图片，避免 innerHTML 被转义显示成代码
    const img = document.createElement('img');
    img.width = 160;
    img.height = 160;
    img.alt = '二维码';
    img.style.cssText = 'background:#fff;border-radius:6px;display:block;margin-bottom:8px;';
    img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(phoneUrl);
    img.onerror = function () {
      img.style.display = 'none';
      const tip = document.createElement('div');
      tip.style.cssText = 'padding:8px;background:#fff;color:#111;border-radius:6px;font-size:12px;word-break:break-all;margin-bottom:8px;';
      tip.textContent = '二维码图片加载失败，请复制下方链接到手机打开。';
      box.insertBefore(tip, statusEl || null);
    };

    statusEl = document.createElement('div');
    statusEl.style.cssText = 'margin-bottom:6px;color:#ffd166;';
    statusEl.textContent = '连接中...';

    const linkEl = document.createElement('div');
    linkEl.style.cssText = 'word-break:break-all;opacity:.85;font-size:12px;margin-bottom:8px;';
    linkEl.textContent = phoneUrl;

    const copyBtn = document.createElement('button');
    copyBtn.textContent = '复制手机链接';
    copyBtn.style.cssText = 'width:100%;padding:8px;border:0;border-radius:8px;background:#fff;color:#111;cursor:pointer;';
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(phoneUrl);
        copyBtn.textContent = '已复制';
      } catch {
        copyBtn.textContent = '请手动复制上方链接';
      }
    };

    box.appendChild(title);
    box.appendChild(roomEl);
    box.appendChild(img);
    box.appendChild(statusEl);
    box.appendChild(linkEl);
    box.appendChild(copyBtn);
    document.body.appendChild(box);
  }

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
      const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      const channel = client.channel(`mosaic-room-${room}`, {
        config: { broadcast: { self: false } }
      });

      if (!isPhone) {
        channel.on('broadcast', { event: 'control' }, ({ payload }) => {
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
        });
      }

      channel.subscribe((status) => {
        if (!statusEl) return;
        if (status === 'SUBSCRIBED') {
          statusEl.textContent = '已连接';
          statusEl.style.color = '#7CFC9A';
        } else {
          statusEl.textContent = '状态：' + status;
        }
      });

      window.__sendRemote = (action) => {
        channel.send({
          type: 'broadcast',
          event: 'control',
          payload: { action, ts: Date.now() }
        });
      };
    } catch (err) {
      if (statusEl) statusEl.textContent = '连接失败：' + err.message;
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
    showPanel();
    loadSupabase();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();