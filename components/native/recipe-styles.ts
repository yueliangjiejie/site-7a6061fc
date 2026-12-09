// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#EEF1F4;--surface:#FFFFFF;--text:#22303A;--accent:#0D665C;--secondary:#56646D;--radius-card:12px;--radius-control:8px;--content-measure:38em;--max-width:1080px}html{background:var(--background)}body{color:var(--text);font-family:'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif;font-size:18px;line-height:1.75}h1,h2,h3{text-wrap:balance}p,li,figcaption{text-wrap:pretty}a{color:var(--accent)}:focus-visible{outline:3px solid var(--accent);outline-offset:2px}";
