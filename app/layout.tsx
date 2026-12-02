import type { Metadata } from "next";

// Importing globals.css is what pulls the Tailwind theme into Next's CSS
// pipeline (compiled, hashed, and linked into the document head). PageRenderer
// owns <html>/<head>; the design recipe is linked by the renderer itself.
import "./globals.css";
import "./pages.css";

export const metadata: Metadata = {
  title: "扫描工具 - 免费手机扫描，无水印导出 PDF/JPG",
  description:
    "把手机拍的纸张变成干净、无水印的多页 PDF 或 JPG：自动找纸边、裁边、拉直、增强。免费扫描在浏览器里完成。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
