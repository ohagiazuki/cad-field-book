(() => {
  const root = new URL('pdfjs/', document.currentScript.src);
  let runtime;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return runtime ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('pdf.min.js', root).href;
      script.onload = () => resolve(window.pdfjsLib);
      script.onerror = () => {
        script.remove();
        runtime = null;
        reject(new Error('PDF表示ライブラリを読み込めませんでした'));
      };
      document.head.appendChild(script);
    });
  }
  window.surveyRenderPlanPdfs = async (files, limit) => {
    try {
      if (files.reduce((sum, file) => sum + file.size, 0) > 80 * 1024 * 1024) {
        return JSON.stringify({error: '選んだPDFの合計が80MBを超えています'});
      }
      const lib = await loadPdfJs();
      lib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js', root).href;
      const pages = [];
      let encodedBytes = 0;
      for (const file of files) {
        const task = lib.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          cMapUrl: new URL('cmaps/', root).href, cMapPacked: true,
          standardFontDataUrl: new URL('standard_fonts/', root).href,
          disableFontFace: false, useSystemFonts: true, isEvalSupported: false,
        });
        try {
          const pdf = await task.promise;
          if (pages.length + pdf.numPages > limit) {
            return JSON.stringify({error: '平面図のページ数が上限を超えます'});
          }
          for (let number = 1; number <= pdf.numPages; number++) {
            const page = await pdf.getPage(number);
            const size = page.getViewport({scale: 1});
            const view = page.getViewport({scale: 2600 / Math.max(size.width, size.height)});
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(view.width);
            canvas.height = Math.ceil(view.height);
            try {
              const context = canvas.getContext('2d', {alpha: false});
              await page.render({canvasContext: context, viewport: view, background: '#ffffff'}).promise;
              const jpeg = canvas.toDataURL('image/jpeg', .9).split(',')[1];
              if (!jpeg) return JSON.stringify({error: 'PDFページを画像に変換できませんでした'});
              encodedBytes += jpeg.length;
              if (encodedBytes > 44 * 1024 * 1024) {
                return JSON.stringify({error: '平面図の画像容量が上限を超えます'});
              }
              pages.push({label: file.name + ' / ' + number + 'ページ', width: canvas.width,
                height: canvas.height, jpeg});
            } finally {
              canvas.width = canvas.height = 0;
              page.cleanup();
            }
          }
        } finally {
          await task.destroy();
        }
      }
      return JSON.stringify({pages});
    } catch (error) {
      return JSON.stringify({error: error?.name === 'PasswordException'
        ? 'パスワード付きPDFは読み込めません'
        : 'PDFを読み込めませんでした。ファイルを確認してください'});
    }
  };
})();
