import { Palette } from '../../constants/palette';
/** Captura local: nenhum quadro é enviado antes de o aluno salvar a fotografia. */
export function captureBrowserPhoto(chooseExisting?: () => Promise<string | null>): Promise<string | null> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    return Promise.reject(new Error('A câmera precisa de um navegador compatível e conexão HTTPS. Abra o site seguro do Tá Pago.'));
  }
  return new Promise((resolve, reject) => {
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function') { reject(new Error('Atualize o navegador para usar a câmera.')); return; }
    const dark = getComputedStyle(document.documentElement).colorScheme === 'dark';
    const t = Palette[dark ? 'dark' : 'light'], text = t.text, background = t.background;
    Object.assign(dialog.style, { width: 'min(440px, calc(100vw - 32px))', maxHeight: 'calc(100dvh - 32px)', boxSizing: 'border-box', padding: '20px', border: `1px solid ${t.controlBorder}`, borderRadius: '20px', color: text, background, fontFamily: 'system-ui, sans-serif', overflow: 'auto' });
    dialog.setAttribute('aria-label', 'Câmera do treino');
    const style = document.createElement('style');
    style.textContent = 'dialog[data-tapago-camera]::backdrop{background:rgba(0,0,0,.75)}';
    dialog.dataset.tapagoCamera = '';
    const title = document.createElement('h2'); title.textContent = 'Tirar fotografia';
    Object.assign(title.style, { fontSize: '20px', margin: '0 0 12px' });
    const status = document.createElement('p'); status.textContent = 'Permita o acesso à câmera no navegador.';
    status.setAttribute('role', 'status'); Object.assign(status.style, { fontSize: '14px', margin: '12px 0' });
    const cameraField = document.createElement('label'); cameraField.textContent = 'Câmera do dispositivo'; cameraField.hidden = true;
    const cameraChoice = document.createElement('select'); cameraChoice.setAttribute('aria-label', 'Câmera do dispositivo');
    Object.assign(cameraChoice.style, { display: 'block', width: '100%', minHeight: '44px', margin: '6px 0 12px', padding: '8px', borderRadius: '8px', border: `1px solid ${t.controlBorder}`, background, color: text, font: 'inherit' });
    cameraField.append(cameraChoice);
    const video = document.createElement('video');
    video.autoplay = true; video.muted = true; video.playsInline = true;
    video.setAttribute('aria-label', 'Prévia da câmera');
    Object.assign(video.style, { width: '100%', maxHeight: '52dvh', objectFit: 'contain', borderRadius: '12px', background: '#000', display: 'block' });
    const controls = document.createElement('div'); Object.assign(controls.style, { display: 'flex', flexWrap: 'wrap', gap: '8px' });
    function button(label: string, primary = false) {
      const item = document.createElement('button'); item.type = 'button'; item.textContent = label;
      Object.assign(item.style, { minHeight: '44px', padding: '10px 14px', flex: '1', borderRadius: '10px', border: `1px solid ${primary ? t.primaryAction : t.controlBorder}`, background: primary ? t.primaryAction : background, color: primary ? t.onPrimary : text, font: '600 14px system-ui', cursor: 'pointer' });
      controls.append(item); return item;
    }
    const shutter = button('Fotografar', true), flip = button('Trocar câmera'), cancel = button('Cancelar');
    const retry = button('Tentar câmera novamente'), gallery = button('Escolher fotografia', true);
    retry.hidden = true; gallery.hidden = true;
    shutter.disabled = true; flip.disabled = true;
    dialog.append(style, title, cameraField, video, status, controls); document.body.append(dialog);
    let stream: MediaStream | null = null, closed = false, facing: 'user' | 'environment' = 'environment';
    let selectedDevice = '', deviceWasRestored = false;
    const cameraKey = 'tapago.camera-device';
    async function refreshDevices() {
      try {
        const devices = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput' && device.deviceId);
        if (closed) return;
        if (!deviceWasRestored) {
          deviceWasRestored = true;
          try { const saved = localStorage.getItem(cameraKey); if (devices.some(device => device.deviceId === saved)) selectedDevice = saved!; } catch { /* A seleção funciona mesmo sem armazenamento. */ }
        }
        if (selectedDevice && !devices.some(device => device.deviceId === selectedDevice)) selectedDevice = '';
        cameraChoice.replaceChildren(new Option('Padrão do navegador', ''));
        devices.forEach((device, index) => cameraChoice.add(new Option(device.label || `Câmera ${index + 1}`, device.deviceId)));
        cameraChoice.value = selectedDevice; cameraField.hidden = !devices.length;
      } catch { /* Enumerar dispositivos não deve impedir o pedido de câmera. */ }
    }
    function stop() { stream?.getTracks().forEach(track => track.stop()); stream = null; video.srcObject = null; }
    function cleanup() {
      if (closed) return false; closed = true; stop();
      window.removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', hidden);
      if (dialog.open) dialog.close(); dialog.remove();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
      return true;
    }
    function finish(image: string | null, error?: Error) {
      if (!cleanup()) return;
      if (error) reject(error); else resolve(image);
    }
    function leave() { finish(null); }
    function hidden() { if (document.hidden) finish(null); }
    async function start() {
      stop(); shutter.disabled = true; flip.disabled = true; status.textContent = 'Abrindo câmera…';
      cameraChoice.disabled = true;
      video.hidden = false; video.style.display = 'block'; shutter.hidden = false; flip.hidden = false; retry.hidden = true; gallery.hidden = true;
      try {
        await refreshDevices(); if (closed) return;
        const requestedDevice = selectedDevice;
        let opened: MediaStream;
        try {
          opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(requestedDevice ? { deviceId: { exact: requestedDevice } } : { facingMode: { ideal: facing } }), width: { ideal: 1280 }, height: { ideal: 1280 } } });
        } catch (error) {
          // Algumas webcams/combinações de driver não aceitam as preferências móveis.
          if (closed) return;
          const name = error instanceof Error ? error.name : '';
          if (name !== 'NotReadableError' && name !== 'OverconstrainedError') throw error;
          opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: requestedDevice ? { deviceId: { exact: requestedDevice } } : true });
        }
        if (closed) { opened.getTracks().forEach(track => track.stop()); return; }
        stream = opened; video.srcObject = opened; await video.play();
        if (closed) return;
        await refreshDevices(); if (closed) return;
        cameraChoice.disabled = false; shutter.disabled = false; flip.disabled = false; status.textContent = 'Enquadre a foto e toque em Fotografar.';
      } catch (error) {
        if (closed) return;
        const name = error instanceof Error ? error.name : '';
        const message = name === 'NotAllowedError' || name === 'SecurityError'
          ? 'Permita o acesso à câmera nas configurações deste site no navegador e tente novamente.'
          : name === 'NotFoundError' ? 'Nenhuma câmera foi encontrada neste dispositivo.'
          : name === 'NotReadableError' || name === 'OverconstrainedError'
            ? 'A câmera selecionada não conseguiu iniciar. Escolha outra em Câmera do dispositivo. Câmeras virtuais, como a do OBS, precisam estar ligadas no programa de origem.'
            : name === 'NotSupportedError' ? 'O navegador abriu a câmera, mas não conseguiu exibir o vídeo. Escolha outra câmera ou tente novamente.'
            : 'O navegador não conseguiu acessar a câmera. Confira a permissão de câmera no Windows ou no celular e feche outros aplicativos que a utilizem.';
        await refreshDevices(); if (closed) return;
        stop(); video.hidden = true; video.style.display = 'none'; shutter.hidden = true; flip.hidden = true;
        cameraChoice.disabled = false; status.textContent = message; retry.hidden = false; gallery.hidden = !chooseExisting; retry.focus();
      }
    }
    shutter.onclick = () => {
      try {
        if (!video.videoWidth || !video.videoHeight) throw new Error('A câmera ainda não está pronta. Tente novamente.');
        const canvas = document.createElement('canvas');
        let scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight)), quality = 0.85;
        for (let attempt = 0; attempt < 12; attempt++) {
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale)); canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          const context = canvas.getContext('2d'); if (!context) throw new Error('Não foi possível preparar a fotografia.');
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const image = canvas.toDataURL('image/jpeg', quality);
          if (image.length <= 350000) { finish(image); return; }
          if (quality > 0.5) quality -= 0.15; else scale *= 0.75;
        }
        throw new Error('Não foi possível reduzir a fotografia. Tente novamente.');
      } catch (error) { finish(null, error instanceof Error ? error : new Error('Não foi possível fotografar.')); }
    };
    cameraChoice.onchange = () => {
      selectedDevice = cameraChoice.value;
      try { if (selectedDevice) localStorage.setItem(cameraKey, selectedDevice); else localStorage.removeItem(cameraKey); } catch { /* A escolha continua válida nesta captura. */ }
      void start();
    };
    flip.onclick = () => {
      selectedDevice = ''; cameraChoice.value = '';
      try { localStorage.removeItem(cameraKey); } catch { /* Mantém apenas a escolha em memória. */ }
      facing = facing === 'environment' ? 'user' : 'environment'; void start();
    };
    retry.onclick = () => void start();
    gallery.onclick = async () => {
      if (!chooseExisting || !cleanup()) return;
      try { resolve(await chooseExisting()); }
      catch (error) { reject(error instanceof Error ? error : new Error('Não foi possível escolher a fotografia.')); }
    };
    cancel.onclick = leave;
    dialog.addEventListener('cancel', event => { event.preventDefault(); leave(); });
    dialog.addEventListener('click', event => {
      const bounds = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) leave();
    });
    window.addEventListener('pagehide', leave); document.addEventListener('visibilitychange', hidden);
    try { dialog.showModal(); cancel.focus(); void start(); }
    catch { finish(null, new Error('Atualize o navegador para usar a câmera.')); }
  });
}
