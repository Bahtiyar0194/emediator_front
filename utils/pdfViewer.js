import { defineAsyncComponent } from "vue";

/**
 * Просмотр PDF загружается отдельным файлом: pdf.js весит около 2,7 МБ, и без этого
 * он скачивался бы с каждой страницей кабинета, даже если документ не открывают.
 *
 * loadPdfViewer() — начать загрузку заранее (параллельно с запросом самого PDF);
 * PdfViewer — компонент, который можно ставить в шаблон.
 */
export const loadPdfViewer = () => import("../components/ui/pdfPages.vue");

export const PdfViewer = defineAsyncComponent(loadPdfViewer);
