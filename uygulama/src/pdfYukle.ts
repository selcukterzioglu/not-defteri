// Tarayıcıda pdf.js'in arka plan işçisini tanımlar (testlerde gerekmez).
import { GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import isci from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = isci

export { pdfSatirlari, pdfTablo } from './pdfOku'
