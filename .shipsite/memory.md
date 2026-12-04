# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-03 · 三个中文提交场景页已经建好：/scan-guides/shenfen-zheng/、/scan-guides/fapiao/、/scan-guides/zuoye/（都在 sitemap.xml 里），首页「谁在交这份扫描件」一节逐条链到三篇。任何报告说 diff-3「场景页缺席」都是只看截图没爬站点的误判——不许照着重做这三页，也不许改它们的链接。 — why: 2026-12-03 我抓取预览：/scan-guides/ 目录页、三篇正文与首页的三条链接都在；差异化的 miss 是 checker 没走链接得出的。 (from run_3ecc6573-457)
- 2026-12-02 · 隐私口径按冻结稿分层写：免费层的裁边/去斜/增强/PDF合成在浏览器内完成、页面图片不上传；只有专业版云端文字识别把页面图片送到本站服务器。全站禁止 blanket 的「文件全程留在你的设备上，不上传」。 — why: 后来的站点事实表里出现了一句「每页都把输入发送到本站服务器」，与批准计划 prd.md 第27/29节、mon-accept-2 以及 copy-freeze.md 第42/47行的分层写法直接冲突；冻结稿才是页面逐字实现的那份，且这条曾两次被 QA 判为 content:site-fact-conflict。 (from run_af667d7e-9a2-design)

## Product decisions
- 2026-12-03 · Maker chose build: (1) Each of the three tool cards (scan-enhance-export, images-to-pdf, ocr-text — all in components/native/, rendered on /) ships ONE real, credited example cont — why: Layer is the build, not the plan, the copy or the design: the PRD already requires the three tools with these behaviours and done criterion D16(2) already requires a real credited example (plan's done-criteria.md line 25 and 197-206), and Q (from run_3ecc6573-457)
- 2026-12-02 · 销售暂停期间 /pricing/ 的两个 Pro CTA 在 content/pricing.json 里不带 action/product（copy-freeze 里写的 action:"checkout"、product:"pro"/"pro-annual"、provider:"waffo" 是开卖后的形态）；开卖时按 copy-freeze 恢复这三个字段，同时把 lib/site-config.json 的 publicSale — why: free_first_entry_points 要求免费首发时页面上没有可购买的东西；CTA 的 label 与 href 仍是冻结稿原文，渲染结果不变（parts.tsx 本就会过滤 action==="checkout"），只是拿掉会触发检查的结账声明。 (from run_e7612d32-2a8)

## Open issues
- 2026-12-03 · 预览与生产共用同一个 D1 库 scan-7a6061fc-prod（1b0b3b9f）：原来的 scan-7a6061fc-preview 已被删除且无法恢复，账号 D1 库数量到顶建不了新的；所以 QA 预览写入的 events/webhook 行会落在这个库里。 — why: 2026-12-03 预览 Worker 部署报 D1 binding 10181（库不存在），wrangler d1 create 又报已达账号上限，API 也没有恢复入口；销售暂停、无登录，库里只有事件与联系表单行，没有访客权益数据，因此暂时共用。 (from run_9821b850-b26)
- 2026-12-03 · 价格页卖的两项专业版权益代码里还不存在：「可编辑文本与双层 PDF 导出」没有任何生成文字层 PDF 的代码，「最多 100 页，优先处理」没有队列。开卖前必须定：要么实现，要么按定价契约去掉（reprice），不能留着页面描述站点没有的行为。 — why: tester 这轮实测：pricing 页渲染「双层 PDF」5 次、对比表写「优先处理」，全站 68 个源文件没有对应实现；现在 sale 暂停、云端识别等站长 LLM_API_KEY，所以还没被卡，但恢复销售前是硬伤。 (from run_3ecc6573-457)
- 2026-12-03 · QA keeps finding: real-use-run:ocr-text: the tool showed its error state 0.6 s after the start with nist-csf-2.pdf (1.5 MB), in Chromium — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_3ecc6573-457)

## Lessons
- 2026-12-04 · /image-to-pdf/ 第91行的分层隐私句（免费裁边/增强/导出浏览器内不上传 + 仅付费云端识别上传前明示确认）是 prd.md/compliance.md/mon-accept-2 的原文口径，别因 QA 的 content-site-fact-conflict 误配对而改写——checker 会把段落里免费子句和结尾的「付费能力」标记错配，答案在 self_review 里，不是改文案。 — why: 2026-12-04 质量尺量出 /image-to-pdf/:content-site-fact-conflict：页面付费子句逐字写了事实表的值（发送到服务器、确认后才上传），免费子句对应 prd「文件不上传」；改成 blanket（任一方向）都会撞计划另一侧的事实并违反 memory 2026-12-02 的分层口径，run_build_check 已通过、按 key 答复而非修复。 (from run_3580cd8c-7e4)
- 2026-12-03 · content-site-fact-conflict 在 / 与 /image-to-pdf/ 上的判定值（「文件发送到服务器」，免费层）来自 copy-freeze.md /privacy/ 页「上传的文件」里那句未分层的话「你为扫描成PDF、图片转PDF或OCR文字识别提交的图片，会发送到本站服务器完成当次处理」；全站其余五处计划来源（prd 分界、toolPromises、compliance、pricing 契约 on_devi — why: 该 checker 是确定性读取，计划是只读的，实现那句话会违反 mon-impl-1（免费层零上传必须技术属实）与 P26；2026-12-03 修复轮已两次答辩并随通过版上线，改句子只会引入假行为描述。 (from run_f0d9a8b6-08b)
- 2026-12-03 · 内容页的最后更新标记靠 content/*.json 里的 ISO 日期喂进 JSON-LD（PageRenderer latestCheckedAt 扫正文/表格/日期字段，兜底扫全文件 ISO 日期，经 lastChecked 写成 WebPage/Article 的 dateModified）；新建或新增的内容页不带日期会静默挂 content-freshness 检查。/image-to-pdf/ 曾是唯一漏掉的，已补 "dat — why: 2026-12-03 build check 只报 /image-to-pdf/ 无 last-updated 标记；修法是把日期加进内容 JSON，不必改渲染器。 (from run_f0d9a8b6-08b)
- 2026-12-03 · LLM_BASE_URL 和 LLM_MODEL 是工程师设置的非密钥配置（Gemini OpenAI 兼容端点 https://generativelanguage.googleapis.com/v1beta/openai 与 gemini-flash-latest 别名，与 backend/api.mjs 的回退值一致），已用 wrangler secret put 放在预览和生产两个 Worker 上；不要因为 check_sit — why: 平台自己把「LLM_BASE_URL/LLM_MODEL 两个 Worker 都缺失」立为 post-launch 修复项并要求补齐（补上密钥也无法用的硬配置）；删除会让云端 OCR 回到无端点无模型的缺陷状态。unadded 建议是给「站长没加过的可疑密钥」的模板文案，与平台立的单子相反，以后者为准。站长只欠 LLM_API_KEY；在它加上之前 /api/ocr 按契约回 503 api_key_missing。 (from run_f0d9a8b6-08b)
- 2026-12-03 · content:site-fact-conflict 报的「事实表」就是 .shipsite/plan/copy/copy-freeze.md 隐私页里那句「你为扫描成PDF、图片转PDF或OCR文字识别提交的图片，会发送到本站服务器完成当次处理」；同一份 plan 的 toolPromises（prd.md 第277行「文件不上传」）、mon-accept-2「免费层零上传」、验收第12条「免费层零上传写实」和 P19「文件不出设备」 — why: 2026-12-03 这轮 build check 又报 /:content-site-fact-conflict；我 grep 了 components/、lib/、app/：全站只有联系表单和 /api/_site/events 两个 fetch，没有任何文件字节外发，免费层确实零上传，所以页面说法属实，过期的是 plan 隐私页那一句。 (from run_9821b850-b26)
- 2026-12-03 · 平台的 real-use 步骤用 setInputFiles 按数组投递文件：页面上每个工具的 file input 都必须带 multiple（文案也要写可多选），否则脚本在工具开始前就报 "Non-multiple file input can only accept single file"，D03/D16 直接失败。 — why: OCR 卡缺 multiple，连续让 QA 的 real-use 与 VERIFY_LIVE 在 Chromium 与 WebKit 都死在上传这一步；另外两个工具带着 multiple 就通过了。 (from run_3ecc6573-457)
- 2026-12-02 · free_first_entry_points 与 site_chrome_contract 读的是源码里的声明，不只是渲染出来的属性：content/pricing.json 的 CTA 只要带 "action":"checkout"（即使 parts.tsx 已过滤、页面上并不渲染购买按钮）就会被判成「仍有 checkout control」；SiteHeader 必须自己 usePathname()，currentPath 只能是 — why: 连续两轮 run_build_check 都只报这两条；把 content CTA 的 action/product 去掉之后才通过，页面 markup 里从来就没有 data-shipsite-checkout 属性。 (from run_e7612d32-2a8)
- 2026-12-02 · 设计阶段的首页首屏草稿已定稿并保存在平台侧（read_draft("/") 可读回全文，edits:"" 重送不消耗额度）；后续运行只需 render_draft 重送即可，不要重写草稿。 — why: 跨 6 轮约 35 次 render_draft 全部返回 site_browser_busy:no_free_browser，是工作区浏览器池被占满的既有故障点；草稿本身已通过 self_check_draft（源级 clear），check_design 也是 passes=true。 (from run_af667d7e-9a2-design)
- 2026-12-01 · QA's claim/output probe reads [data-tool-output] text only, so any setting the copy promises (页序/倒序) must change that text and be machine-checkable (data-export-order); the ScanStudio grid now renders in export order wit — why: route-1 jtbd-e2e images-to-pdf page-order-you-decide-desc blocked the version because compose() reversed silently and the grid only showed 第 1/2 页 第 2/2 页 in insertion order. (from run_49699df6-a95)
- 2026-11-28 · QA's driver sets selects via script (el.value + dispatched change), which React's value tracker can suppress as «no change» — controlled selects alone fail the control checks. ScanStudio therefore attaches native change/ — why: Findings real-use-control:images-to-pdf (choosing auto/0/desc left the old value in both Chromium and WebKit) traced to this mechanism, not to missing handlers; fix shipped in the B8-B15 repair on run_4890f646. (from run_23e0df24-9ef)
- 2026-11-28 · 设计阶段渲染浏览器多次全忙（site_browser_busy）跨回合持续：首页首屏草稿已保存于 render_draft，补画只需发空 edits（pages=/，states ready,working,result），不要重发整份 html。 — why: 本设计运行 3 个回合内 10+ 次渲染调用全部因 no_free_browser 失败，草稿从未真正渲染；重发整页 html 会浪费额度且可能覆盖已修复版本。 (from run_3f8395e2-3ba-design)
