(function () {
    const apiBase = document.querySelector('meta[name="api-base-url"]').content.replace(/\/+$/, '');
    const els = {
      apiStatus: document.getElementById('apiStatus'),
      themeToggle: document.getElementById('themeToggle'),
      dropZone: document.getElementById('dropZone'),
      browseBtn: document.getElementById('browseBtn'),
      fileInput: document.getElementById('fileInput'),
      previewWrap: document.getElementById('previewWrap'),
      previewImg: document.getElementById('previewImg'),
      detectBtn: document.getElementById('detectBtn'),
      clearBtn: document.getElementById('clearBtn'),
      progress: document.getElementById('progress'),
      progressBar: document.getElementById('progressBar'),
      resultCard: document.getElementById('resultCard'),
      origImg: document.getElementById('origImg'),
      annotImg: document.getElementById('annotImg'),
      jsonOut: document.getElementById('jsonOut'),
      downloadJsonBtn: document.getElementById('downloadJsonBtn'),
      downloadOrigBtn: document.getElementById('downloadOrigBtn'),
      downloadAnnotBtn: document.getElementById('downloadAnnotBtn'),
      thresholdRange: document.getElementById('thresholdRange'),
      thresholdValue: document.getElementById('thresholdValue'),
    };
  
    let selectedFile = null;
    let lastJson = null;
  
    // Health check
    async function ping() {
      try {
        const res = await fetch(`${apiBase}/`);
        if (!res.ok) throw new Error('Bad status');
        const data = await res.json();
        if (data && data.status === 'OK') {
          els.apiStatus.textContent = 'API: OK';
          els.apiStatus.className = 'chip ok';
        } else {
          els.apiStatus.textContent = 'API: Unexpected';
          els.apiStatus.className = 'chip warn';
        }
      } catch {
        els.apiStatus.textContent = 'API: Unreachable';
        els.apiStatus.className = 'chip bad';
      }
    }
    ping();
  
    // Theme toggle
    els.themeToggle.addEventListener('click', () => {
      const html = document.documentElement;
      const current = html.getAttribute('data-theme') || 'dark';
      html.setAttribute('data-theme', current === 'dark' ? 'light' : 'dark');
    });
  
    // Threshold slider display
    const setThrLabel = (v) => els.thresholdValue.textContent = Number(v).toFixed(2);
    setThrLabel(els.thresholdRange.value);
    els.thresholdRange.addEventListener('input', (e) => setThrLabel(e.target.value));
  
    // File selection
    els.browseBtn.addEventListener('click', () => els.fileInput.click());
    els.fileInput.addEventListener('change', handleFile);
    ['dragenter', 'dragover'].forEach(ev =>
      els.dropZone.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); els.dropZone.classList.add('active'); })
    );
    ;['dragleave', 'drop'].forEach(ev =>
      els.dropZone.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); els.dropZone.classList.remove('active'); })
    );
    els.dropZone.addEventListener('drop', (e) => {
      const f = e.dataTransfer.files?.[0];
      if (f) loadPreview(f);
    });
  
    function handleFile(e) {
      const f = e.target.files?.[0];
      if (f) loadPreview(f);
    }
  
    function loadPreview(file) {
      selectedFile = file;
      const reader = new FileReader();
      reader.onload = (ev) => {
        els.previewImg.src = ev.target.result;
        els.previewWrap.classList.remove('hidden');
        els.resultCard.classList.add('hidden');
        lastJson = null;
      };
      reader.readAsDataURL(file);
    }
  
    // Clear
    els.clearBtn.addEventListener('click', () => {
      selectedFile = null;
      els.fileInput.value = '';
      els.previewImg.src = '';
      els.previewWrap.classList.add('hidden');
      els.resultCard.classList.add('hidden');
      els.progress.classList.add('hidden');
      els.progressBar.style.width = '0%';
    });
  
    // Detect
    els.detectBtn.addEventListener('click', async () => {
      if (!selectedFile) return;
      try {
        els.progress.classList.remove('hidden');
        fakeProgress(els.progressBar);
  
        const form = new FormData();
        form.append('file', selectedFile);
  
        // send threshold as query param (FastAPI signature: threshold: float = 0.5)
        const thr = Number(els.thresholdRange.value);
        const url = `${apiBase}/detect?threshold=${encodeURIComponent(thr)}`;
  
        const res = await fetch(url, { method: 'POST', body: form });
        if (!res.ok) {
          const err = await safeJson(res);
          throw new Error(err?.detail || `HTTP ${res.status}`);
        }
        const data = await res.json();
        lastJson = data;
  
        const origUrl = toTmpUrl(data.orig_img_path);
        const annotUrl = toTmpUrl(data.annotated_img_path);
  
        els.origImg.src = origUrl;
        els.annotImg.src = annotUrl;
  
        els.jsonOut.textContent = JSON.stringify(
          {
            threshold: thr,
            boxes: data.boxes,
            labels: data.labels,
            scores: data.scores,
            names: data.names,
            orig_img_url: origUrl,
            annotated_img_url: annotUrl
          },
          null, 2
        );
  
        els.resultCard.classList.remove('hidden');
      } catch (e) {
        alert(`Detection failed: ${e.message}`);
      } finally {
        els.progress.classList.add('hidden');
        els.progressBar.style.width = '0%';
      }
    });
  
    // Download JSON
    els.downloadJsonBtn.addEventListener('click', () => {
      if (!lastJson) return;
      const thr = Number(els.thresholdRange.value);
      const payload = {
        threshold: thr,
        boxes: lastJson.boxes,
        labels: lastJson.labels,
        scores: lastJson.scores,
        names: lastJson.names,
        orig_img_path: lastJson.orig_img_path,
        annotated_img_path: lastJson.annotated_img_path,
        orig_img_url: toTmpUrl(lastJson.orig_img_path),
        annotated_img_url: toTmpUrl(lastJson.annotated_img_path)
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `detection_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

    // Download Images
    els.downloadOrigBtn.addEventListener('click', async () => {
        if (!lastJson) return;
        try {
            const response = await fetch(toTmpUrl(lastJson.orig_img_path));
            const blob = await response.blob();
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `original_${Date.now()}.jpg`;
            document.body.appendChild(a);
            a.click();
            a.remove();
        } catch (e) {
            alert('Failed to download image.');
        }
    });

    els.downloadAnnotBtn.addEventListener('click', async () => {
        if (!lastJson) return;
        try {
            const response = await fetch(toTmpUrl(lastJson.annotated_img_path));
            const blob = await response.blob();
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `annotated_${Date.now()}.jpg`;
            document.body.appendChild(a);
            a.click();
            a.remove();
        } catch (e) {
            alert('Failed to download image.');
        }
    });
  
    function toTmpUrl(path) {
      // Response returns "temp/<uuid>.jpg" -> expose via "/tmp/<uuid>.jpg"
      return `${apiBase}/${String(path).replace(/^temp\//, 'tmp/')}`;
    }
  
    async function safeJson(res) {
      try { return await res.json(); } catch { return null; }
    }
  
    function fakeProgress(el) {
      let v = 0;
      el.style.width = '0%';
      const id = setInterval(() => {
        v = Math.min(95, v + Math.random() * 10);
        el.style.width = `${v}%`;
      }, 120);
      const obs = new MutationObserver(() => {
        if (el.parentElement.classList.contains('hidden')) {
          clearInterval(id); obs.disconnect();
        }
      });
      obs.observe(el.parentElement, { attributes: true, attributeFilter: ['class'] });
    }
})();