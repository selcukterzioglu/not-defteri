// Tek dosyalık sürümde ayrı işçi dosyası olamaz (file:// adresinden yüklenemez):
// pdf.js işçisi uygulamanın içine konur ve ana iş parçacığında çalışır.
import * as isci from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs'

;(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = isci

export { pdfSatirlari, pdfTablo } from './pdfOku'
