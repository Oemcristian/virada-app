export function fmt(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('pt-BR');
}

export function plural(n, singular, pluralForm) {
  return Math.abs(Number(n) || 0) === 1 ? singular : pluralForm;
}

export function formatarAlturaPilha(alturaExataM) {
  const val = Math.max(0, Number(alturaExataM) || 0);
  if (val < 1) {
    const cm = Math.round(val * 100 * 10) / 10;
    if (Number.isInteger(cm)) {
      return `${cm} cm`;
    }
    return `${cm.toFixed(1).replace('.', ',')} cm`;
  }
  return `${val.toFixed(2).replace('.', ',')} m`;
}

export function formatarDiferencaPilha(diffM) {
  return formatarAlturaPilha(Math.abs(Number(diffM) || 0));
}

export function isoParaDataBr(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!m) return '';
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const d = new Date(ano, mes - 1, dia);
  if (d.getFullYear() !== ano || d.getMonth() !== mes - 1 || d.getDate() !== dia) {
    return '';
  }
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function dataBrParaIso(br) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(br || '').trim());
  if (!m) return '';
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const ano = Number(m[3]);
  const d = new Date(ano, mes - 1, dia);
  if (d.getFullYear() !== ano || d.getMonth() !== mes - 1 || d.getDate() !== dia) {
    return '';
  }
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function aplicarMascaraDataBr(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}
