// La version « legacy » de pdf.js : celle des moteurs web fournis par les systèmes, parfois anciens.
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker'

GlobalWorkerOptions.workerPort = new PdfWorker()

/** Ouvre un PDF. `data` est copié, car pdf.js s'approprie ce qu'il reçoit. */
export const openPdf = (data: Uint8Array, options: { fontExtraProperties?: boolean } = {}) => getDocument({ ...options, data: data.slice() }).promise
