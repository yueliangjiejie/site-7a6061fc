# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-11-28 · Maker chose build: The platform driver can run all three tool routes end to end and every scoped fact holds: (1) data-capability="scan-enhance-export" and data-capability="images- — why: Layer is the build, not the plan or design: the tester drove the engines by hand and got valid 56KB PDFs and JPG downloads, so the engines and the PRD are sound; what fails is the built markup and wiring — data-capability sits on leaf nodes (from run_4890f646-9c6-infra-qa)
- 2026-11-28 · 隐私措辞必须分层：免费层（扫描/图片转PDF/端上OCR）全程在浏览器内完成、文件不上传；只有专业版云端识别会把页面图像发送到服务器。禁止全站统一的「文件全程留在你的设备上，不上传」 blanket 说法。 — why: 批准计划 prd.md 第27/29节与 mon-accept-2：免费层零上传是站点的最强差异点（ev_056 反向设定），但专业版云端识别确有服务器数据流，夸大说法构成 content:site-fact-conflict，SEO 评审条件三要求隐私卖点技术属实。 (from run_4890f646-9c6-infra-qa)

## Open issues
_(none yet)_

## Lessons
- 2026-11-28 · QA's driver sets selects via script (el.value + dispatched change), which React's value tracker can suppress as «no change» — controlled selects alone fail the control checks. ScanStudio therefore attaches native change/ — why: Findings real-use-control:images-to-pdf (choosing auto/0/desc left the old value in both Chromium and WebKit) traced to this mechanism, not to missing handlers; fix shipped in the B8-B15 repair on run_4890f646. (from run_23e0df24-9ef)
- 2026-11-28 · 设计阶段渲染浏览器多次全忙（site_browser_busy）跨回合持续：首页首屏草稿已保存于 render_draft，补画只需发空 edits（pages=/，states ready,working,result），不要重发整份 html。 — why: 本设计运行 3 个回合内 10+ 次渲染调用全部因 no_free_browser 失败，草稿从未真正渲染；重发整页 html 会浪费额度且可能覆盖已修复版本。 (from run_3f8395e2-3ba-design)
