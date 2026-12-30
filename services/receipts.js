import { Platform } from 'react-native';
import { fetch as expoFetch } from 'expo/fetch';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { apiGet, authHeaders, isMissingEndpoint, resolveApiBase, unwrap } from './api';
import { isPdf, normalizeReceipt, printableReceiptHtml, receiptFileName, receiptPath } from '../utils/receipt';

function requireId(id) {
  if (!id) throw new Error('This booking has no receipt reference yet.');
}

export async function fetchReceipt(id, source) {
  requireId(id);
  const res = await apiGet(receiptPath(id, { source, json: true }), { noStore: true });
  return normalizeReceipt(unwrap(res));
}

async function request(url, accept) {
  const base = await resolveApiBase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await expoFetch(`${base}${url}`, { headers: await authHeaders(accept), signal: controller.signal });
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { res, bytes };
  } catch (err) {
    throw new Error(err?.name === 'AbortError' ? 'The receipt download timed out. Please try again.' : 'Unable to reach Evegah. Check your internet connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

function decode(bytes) {
  if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
  try { return decodeURIComponent(escape(s)); } catch (_) { return s; }
}

function httpError(res, bytes) {
  let data = {};
  try { data = JSON.parse(decode(bytes)); } catch (_) {}
  const fallback = res.status === 404 ? 'Receipt not found.' : res.status === 409 ? 'More than one receipt matches this reference. Please contact support.' : `Could not download the receipt (${res.status}).`;
  const err = new Error(data?.message || fallback);
  err.status = res.status;
  err.data = data;
  return err;
}

export async function downloadReceipt(id, source) {
  requireId(id);
  if (Platform.OS === 'web') throw new Error('Receipt downloads are available in the mobile app.');

  const target = new File(Paths.cache, receiptFileName(id));
  const { res, bytes } = await request(receiptPath(id, { source, download: true }), 'application/pdf');

  if (res.ok && isPdf(bytes)) {
    target.create({ overwrite: true });
    await target.write(bytes);
    return target.uri;
  }
  if (!res.ok) {
    const err = httpError(res, bytes);
    if (!isMissingEndpoint(err)) throw err;
  }

  // Older backend: render the existing HTML receipt to PDF on the device.
  const html = await request(receiptPath(id, { source }), 'text/html');
  if (!html.res.ok) throw httpError(html.res, html.bytes);
  const markup = decode(html.bytes);
  if (!/<html/i.test(markup)) throw new Error('The server did not return a printable receipt.');
  const { uri } = await Print.printToFileAsync({ html: printableReceiptHtml(markup) });
  const printed = new File(uri);
  try {
    await printed.move(target, { overwrite: true });
    return printed.uri;
  } catch (_) {
    return uri;
  }
}

export async function shareReceipt(uri) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save or share receipt' });
}
