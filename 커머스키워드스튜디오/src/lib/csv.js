// 엑셀에서 한글이 깨지지 않도록 BOM을 붙인 CSV
export function toCSV(rows, columns) {
  const cell = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map(([, label]) => cell(label)).join(',')];
  for (const r of rows) lines.push(columns.map(([key]) => cell(typeof key === 'function' ? key(r) : r[key])).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

export function download(filename, text, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
