window.cadFieldbookSaveSurveyHtml = async function (name, content, chooseLocation) {
  const filename = /\.html$/i.test(name) ? name : name + '.html';
  const mime = 'text/html';
  const htmlFile = () => new File([content], filename, { type: mime });
  try {
    if (chooseLocation && typeof window.showSaveFilePicker === 'function') {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        excludeAcceptAllOption: true,
        types: [{ description: '閲覧用HTML', accept: { [mime]: ['.html'] } }]
      });
      if (!/\.html$/i.test(handle.name)) throw new Error('Expected an .html filename');
      const writer = await handle.createWritable();
      try {
        await writer.write(htmlFile());
        await writer.close();
      } catch (error) {
        try { await writer.abort(); } catch (_) {}
        throw error;
      }
      return true;
    }
    if (chooseLocation) {
      const data = { files: [htmlFile()] };
      if (typeof navigator.share !== 'function' ||
          (typeof navigator.canShare === 'function' && !navigator.canShare(data))) {
        throw new Error('HTML file sharing is unavailable');
      }
      await navigator.share(data);
      return true;
    }
    const url = URL.createObjectURL(htmlFile());
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    try {
      anchor.click();
    } finally {
      // Let browsers start reading even a large HTML file before releasing it.
      window.setTimeout(() => { anchor.remove(); URL.revokeObjectURL(url); }, 30000);
    }
    return true;
  } catch (error) {
    if (error && error.name === 'AbortError') return false;
    throw error;
  }
};
