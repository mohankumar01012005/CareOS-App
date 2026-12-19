import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

/** "Care summary", "Ramesh Kumar" → "Care-summary-Ramesh-Kumar-2026-12-19.pdf" (plain letters only). */
export function pdfName(title: string, patient: string, date: string) {
  const clean = (s: string) => s.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${[clean(title), clean(patient), date].filter(Boolean).join('-')}.pdf`;
}

/**
 * Builds a PDF on the phone (works offline) and opens the share sheet. The PDF is written into the
 * app's own cache folder first: the share sheet may not read the print module's temp file.
 */
export async function sharePdf(html: string, name: string, dialogTitle: string) {
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) throw new Error('No PDF data');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(base64, { encoding: 'base64' });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
  } else {
    await Print.printAsync({ uri: file.uri });
  }
}
