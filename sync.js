// sync.js —— 跨网络手机遥控大屏（Supabase Realtime Broadcast）
(function () {
  const SUPABASE_URL = 'https://ahxkfqzrtfcwdlhjawag.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_6KCyeYtN677f7nuWwMfysw_BKG6Hnwr';

  // 从 URL 读取房间号：手机扫码后是 ?room=xxxx
  const params = new URLSearchParams(location.search);
  const roomFromUrl = params.get('room');
  const isPhone = !!roomFromUrl;

  // 大屏如果没有房间号，就随机生成一个
  const room = roomFromUrl || Math.random().toString(36).slice(2, 8).toUpperCase();

  // 动态加载 Supabase SDK
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  s.onload = init;
  s.onerror = () => alert('Supabase SDK 加载失败，请检查网络/代理');
  document.head.appendChild(s);

  function init() {
    const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const channel = supabase.channel(`mosaic-room-${room}`, {
      config: { broadcast: { self: false } }
    });

    // 大屏端：接收手机指令
    if (!isPhone) {
      channel.on('broadcast', { event: 'control' }, ({ payload }) => {
        handleRemoteAction(payload);
      });
    }

    channel.subscribe((status) => {
      console.log('Realtime status:', status, 'room:', room);
      if (status === 'SUBSCRIBED') {
        if (isPhone) buildPhonePanel();
        else buildScreenPanel();
      }
    });

    // 手机端：发送指令
    window.__sendRemote = (action, value) => {
      channel.send({
        type: 'broadcast',
        event: 'control',
        payload: { action, value, ts: Date.now() }
      });
    };
  }

  // 大屏端默认动作：滚动/翻页/全屏，同时派发自定义事件方便以后扩展
  function handleRemoteAction(payload) {
    const { action } = payload || {};
    window.dispatchEvent(new CustomEvent('remote-action', { detail: payload }));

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
    toast(`收到：${action}`);
  }

  function toast(text) {
    let el = document.getElementById('remote-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'remote-toast';
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:rgba(0,0,0,.72);color:#fff;font:14px/1.4 system-ui,sans-serif;z-index:99999;pointer-events:none;transition:opacity .2s;';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 1200);
  }

  // 大屏端：显示二维码/链接小面板
  function buildScreenPanel() {
    const base = location.origin && location.origin !== 'null'
      ? location.origin + location.pathname
      : location.href.split('?')[0];
    const phoneUrl = `${base}?room=${room}`;

    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99998;background:rgba(0,0,0,.75);color:#fff;padding:12px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;max-width:220px;';
    box.innerHTML = `
      <div style="font-weight:600;margin-bottom:6px;">手机扫码控制</div>
      <div style="margin-bottom:8px;">房间号：<b>${room}</b></div>
      < img alt="QR" width="160" height="160"
        src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(phoneUrl)}"
        style="background:#fff;border-radius:6px;display:block;margin-bottom:8px;">
      <div style="word-break:break-all;opacity:.85;">${phoneUrl}</div>
    `;
    document.body.appendChild(box);
  }

  // 手机端：底部遥控面板
  function buildPhonePanel() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:12px;background:rgba(0,0,0,.82);display:grid;grid-template-columns:repeat(2,1fr);gap:10px;font:16px system-ui,sans-serif;';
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
      b.onclick = () => window.__sendRemote(action);
      wrap.appendChild(b);
    });
    document.body.appendChild(wrap);
  }
})();