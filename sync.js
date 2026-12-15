// sync.js —— GoEasy 国内杭州节点 + SDK容错加载 + 二维码面板
(function () {
  const GOEASY_APPKEY = 'BC-a5691750022e446dbb5c7f4933a16fbf';
  const HOST = 'hangzhou.goeasy.io';

  const params = new URLSearchParams(window.location.search);
  const roomFromUrl = params.get('room');
  const isPhone = !!roomFromUrl;
  const room = roomFromUrl || Math.random().toString(36).slice(2, 8).toUpperCase();

  // 按顺序尝试加载 GoEasy SDK，优先本地文件，再走 CDN
  const SDK_URLS = [
    './goeasy.min.js',
    'https://cdn.goeasy.io/goeasy.js',
    'https://cdn.goeasy.io/sdk/goeasy-2.16.13.min.js',
    'https://cdn.goeasy.io/goeasy-2.13.24.min.js'
  ];

  let sdkIndex = 0;
  let goEasyInstance = null;

  function setStatus(text, color) {
    document.querySelectorAll('.goeasy-status').forEach(el => {
      el.textContent = text;
      if (color) el.style.color = color;
    });
  }

  function loadNextSDK() {
    if (sdkIndex >= SDK_URLS.length) {
      setStatus('GoEasy SDK 加载失败，请检查网络', '#ff8a8a');
      return;
    }

    const url = SDK_URLS[sdkIndex++];
    const s = document.createElement('script');
    s.src = url;
    s.async = true;

    s.onload = () => {
      if (window.GoEasy) {
        initGoEasy();
      } else {
        loadNextSDK();
      }
    };

    s.onerror = () => {
      loadNextSDK();
    };

    document.head.appendChild(s);
  }

  function initGoEasy() {
    try {
      const goEasy = window.GoEasy.getInstance({
        host: HOST,
        appkey: GOEASY_APPKEY,
        modules: ['pubsub']
      });
      goEasyInstance = goEasy;

      goEasy.connect({
        onSuccess: () => {
          setStatus('已连接', '#7CFC9A');

          // 大屏端：订阅当前房间
          if (!isPhone) {
            goEasy.pubsub.subscribe({
              channel: `mosaic-room-${room}`,
              onMessage: (message) => {
                try {
                  const payload = JSON.parse(message.content);
                  handleRemoteAction(payload);
                } catch (e) {
                  console.error('消息解析失败', e);
                }
              },
              onFailed: (err) => console.error('订阅失败', err)
            });
          }
        },
        onFailed: (error) => {
          const msg = error && error.content ? error.content : '连接失败';
          setStatus('连接失败：' + msg, '#ff8a8a');
        }
      });

      // 手机端发送遥控指令
      window.__sendRemote = (action) => {
        if (!goEasyInstance) return;
        goEasyInstance.pubsub.publish({
          channel: `mosaic-room-${room}`,
          message: JSON.stringify({ action, ts: Date.now() }),
          onFailed: (err) => console.error('发送失败', err)
        });
      };
    } catch (err) {
      console.error(err);
      setStatus('初始化失败：' + err.message, '#ff8a8a');
    }
  }

  function handleRemoteAction(payload) {
    const action = payload && payload.action;
    const h = window.innerHeight;

    if (action === 'next') window.scrollBy({ top: h * 0.85, behavior: 'smooth' });
    if (action === 'prev') window.scrollBy({ top: -h * 0.85, behavior: 'smooth' });
    if (action === 'down') window.scrollBy({ top: h * 0.35, behavior: 'smooth' });
    if (action === 'up') window.scrollBy({ top: -h * 0.35, behavior: 'smooth' });
    if (action === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (action === 'fullscreen') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    }
  }

  function showPanel() {
    if (isPhone) {
      buildPhonePanel();
    } else {
      buildScreenPanel();
    }
    loadNextSDK();
  }

  // 电脑大屏右下角二维码面板
  function buildScreenPanel() {
    const phoneUrl = `${location.origin + location.pathname}?room=${room}`;

    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;background:rgba(0,0,0,.86);color:#fff;padding:12px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;max-width:250px;box-shadow:0 4px 16px rgba(0,0,0,.35);';

    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;margin-bottom:4px;';
    title.textContent = '手机扫码控制';

    const roomEl = document.createElement('div');
    roomEl.style.cssText = 'margin-bottom:8px;';
    roomEl.textContent = '房间号：' + room;

    const img = document.createElement('img');
    img.width = 160;
    img.height = 160;
    img.alt = '二维码';
    img.style.cssText = 'background:#fff;border-radius:6px;display:block;margin-bottom:8px;';

    const qrSources = [
      'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(phoneUrl),
      'https://api.pwmqr.com/qrcode/create/?url=' + encodeURIComponent(phoneUrl)
    ];
    let qrIdx = 0;
    img.src = qrSources[qrIdx];
    img.onerror = () => {
      qrIdx++;
      if (qrIdx < qrSources.length) {
        img.src = qrSources[qrIdx];
      } else {
        img.style.display = 'none';
      }
    };

    const statusEl = document.createElement('div');
    statusEl.className = 'goeasy-status';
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

  // 手机端遥控按钮面板
  function buildPhonePanel() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:100000;padding:12px;background:rgba(0,0,0,.88);display:grid;grid-template-columns:repeat(2,1fr);gap:10px;font:16px system-ui,sans-serif;';

    const statusEl = document.createElement('div');
    statusEl.className = 'goeasy-status';
    statusEl.style.cssText = 'grid-column:1/-1;color:#ffd166;font-size:13px;text-align:center;';
    statusEl.textContent = '连接中...';
    wrap.appendChild(statusEl);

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
      b.style.cssText = 'padding:14px;border:0;border-radius:10px;background:#fff;color:#111;font-size:16px;font-weight:600;';
      b.onclick = () => {
        if (window.__sendRemote) {
          window.__sendRemote(action);
        } else {
          setStatus('尚未连接，请稍候...', '#ffd166');
        }
      };
      wrap.appendChild(b);
    });

    document.body.appendChild(wrap);
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', showPanel);
  } else {
    showPanel();
  }
})();