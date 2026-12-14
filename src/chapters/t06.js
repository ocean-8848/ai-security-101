BODY.t06 = [
/* 用途 */ `<p>这张表是企业 AI 资产的“户口本”：每个模型、推理端点、AI 应用、Agent、数据集、MCP 服务器和 AI SaaS 一行，写清它是什么、归谁、用来做什么、碰什么数据、用哪个模型、部署在哪、对谁暴露、能调哪些工具、风险多高、上次什么时候评测过。中高风险资产再附一张<strong>模型卡</strong>（对内版），记录用途边界、版本、评测结果和已知局限。</p>
<p>它是三件事的共同底座：<a href="#s18">S18</a> 的 <code>GOV-C2</code> 资产登记（登记号是申请模型密钥和上线的前提）、<a href="#s20">S20</a> 的资产图谱（发现结果和本表比对，差集就是影子 AI）、<a href="#f06">F06</a> 的统一登记号 <code>ENT-C1</code>（每条日志、每张工单都带 <code>asset_id</code>）。</p>
<p><strong>列名就是 S20 资产图谱的字段名</strong>，也是 S20 练习脚本输出 <code>s20_register.csv</code> 的列名。填好的表可以直接导入图谱、AI 网关和证据库；<a href="#t10">T10</a> 风险登记册的“关联资产”一栏引用这里的 <code>asset_id</code>，“现有控制”一栏引用这里的 <code>controls</code>。不要另起一套编号或列名，否则又会多出一份对不上的表。</p>
<p><strong>什么时候用</strong>：新 AI 系统立项或采购时；S20 发现影子 AI 后负责人认领时；换模型、加工具、换数据源、改暴露方式时；季度复核时。<strong>它不代替</strong>威胁建模（<a href="#t01">T01</a>）、上线核对（<a href="#t02">T02</a>）和数据发送规则（<a href="#t05">T05</a>），只记录这些工作的结论和编号。</p>`,

/* 怎样填写 */ `<p>表分三部分：A 资产登记（每个资产一行）、B 关系（资产之间、资产与数据和工具之间的连线）、C 模型卡（中高风险的模型、应用和 Agent 各一张）。先填 A，再填 B，<code>risk_tier</code> 为 <code>high</code> 或 <code>medium</code> 的再填 C。</p>
<h3>A 表各列：谁来填、多久更新</h3>
${tbl(['列（键名）', '写什么', '谁来填', '多久更新'], [
  ['<code>asset_id</code>', '<code>AI-</code> 加四位数字，登记时由登记系统分配，不复用；S20 发现阶段的临时号 <code>NEW-xx</code> 在登记后作废', '登记系统自动', '不变'],
  ['<code>name</code> / <code>asset_type</code>', '名称；类型取 <code>model</code>、<code>endpoint</code>、<code>app</code>、<code>agent</code>、<code>dataset</code>、<code>mcp_server</code>、<code>ai_saas</code> 之一。能调工具的一律填 <code>agent</code>', '负责人', '类型变化时'],
  ['<code>owner</code>', '能接工单的人或团队（写团队名，不写离职风险高的个人）', '负责人认领', '人员变动时；季度确认'],
  ['<code>business_purpose</code>', '一句话写用途和禁止用途，例如“核对供应商发票；不用于付款审批”', '业务负责人', '用途变化时'],
  ['<code>data_level</code> / <code>model_access</code>', '能接触的最高数据级别 L1–L4；使用方式 M1–M4。口径见 <a href="#t05">T05</a>', '负责人 + 数据安全复核', '新增数据源时'],
  ['<code>model_source</code> / <code>model_signature</code>', '供应商/模型@版本，或模型仓库@提交；签名校验结果 <code>verified</code>、<code>unsigned</code>、<code>not_applicable</code>（<a href="#s08">S08</a> 的 <code>SC-C6</code>）', '应用开发 / 平台（流水线从 AI 物料清单回填）', '每次发布'],
  ['<code>deploy_location</code> / <code>exposure</code>', '云账号与区域、集群、终端或供应商；暴露取 <code>internal</code>、<code>public_auth</code>、<code>public_noauth</code>、<code>lan_noauth</code>、<code>vendor</code>', '平台工程；S20 自动核对', '每次部署；S20 每天比对'],
  ['<code>tools</code>', '工具名:能力，分号分隔。能力取 <code>read_untrusted</code>、<code>read_data</code>、<code>write_internal</code>、<code>send_external</code>、<code>exec</code>；MCP 服务器写目录里的名字（<a href="#s11">S11</a>）', '应用开发', '加减工具时'],
  ['<code>risk_tier</code>', '<code>high</code>、<code>medium</code>、<code>low</code>。先按 <code>GOV-C3</code> 的用途规则定级，S20 的态势分只能调高', '安全架构', '登记时；季度；态势分变化时'],
  ['<code>last_eval</code>', '最近一次安全评测或红队的日期，后面附报告位置', 'AI 红队 / 评测负责人', '每次评测后'],
  ['<code>status</code>', '<code>shadow</code>（发现未认领）、<code>pending</code>（已认领待审）、<code>registered</code>、<code>exception</code>（有已批准例外）、<code>retired</code>', '系统 + 安全运营', '状态变化时'],
  ['<code>discovered_by</code> / <code>first_seen</code> / <code>last_seen</code>', '发现来源 <code>proxy</code>、<code>repo</code>、<code>cloud</code>、<code>saas</code>、<code>endpoint</code>、<code>trace</code>、<code>registry</code>（自己申报）；首次与最近发现日期', 'AI-SPM 自动', '每天'],
  ['<code>controls</code>', '适用的控制编号，取自全站控制清单与 F06 的控制映射表（<code>ENT-C6</code>），例如 <code>GOV-C7;ACP-C1;SC-C6</code>', '安全架构', '风险等级或类型变化时'],
  ['<code>exception_id</code>', '例外台账编号（F06 的 <code>ENT-C5</code>）；没有就留空', '例外审批人', '例外到期或续签时'],
])}
<h3>导入前的自动校验（示例规则）</h3>
<ol><li><code>asset_id</code> 符合 <code>AI-</code> 加四位数字，且唯一。</li><li>枚举列只能取上表列出的值。</li><li><code>asset_type</code> 为 <code>agent</code> 时 <code>tools</code> 不能为空；<code>tools</code> 里的 MCP 服务器必须在目录中。</li><li><code>exposure</code> 为 <code>public_noauth</code> 或 <code>lan_noauth</code> 时必须有 <code>exception_id</code>，否则拒绝导入并开态势工单。</li><li><code>risk_tier</code> 为 <code>high</code> 时 <code>last_eval</code> 不早于 90 天（示例），并且必须有 C 表模型卡。</li><li><code>tools</code> 同时含 <code>read_untrusted</code> 和 <code>send_external</code> 或 <code>exec</code>、且 <code>data_level</code> ≥ L3 时，<code>risk_tier</code> 不能低于 <code>high</code>（与 S20 的 <code>SPM-R04</code> 一致）。</li></ol>
<h3>B 表与 C 表</h3>
<p><strong>B 关系表</strong>每条边一行：起点 <code>asset_id</code>、边类型、终点、属性。边类型和 S20 图谱一致：<code>uses_model</code>、<code>reads_data</code>（属性写数据级别）、<code>calls_tool</code>（属性写能力）、<code>exposed_to</code>、<code>owned_by</code>、<code>runs_on</code>。终点是另一个资产时写它的 <code>asset_id</code>；是数据集、云资源、主机时写其在数据目录或 CMDB 里的编号。</p>
<p><strong>C 模型卡</strong>的字段沿用 <a href="#s18">S18</a> 的企业版模型卡（学术来源是 Mitchell 等的《Model Cards for Model Reporting》，<a href="https://arxiv.org/abs/1810.03993" target="_blank" rel="noopener">arXiv 1810.03993</a>），并与 A 表共享 <code>asset_id</code>、<code>model_source</code>、<code>risk_tier</code>、<code>last_eval</code>，不重复填写。模型卡分对内和对外两版，本模板是对内版。</p>`,

/* 模板 */ `<p>表格版贴进 wiki 或登记系统的表单；文本版（CSV + YAML）放进代码仓库或配置库，随系统一起版本管理，也是导入平台的格式。</p>
<h3>A 资产登记</h3>
${tbl(['asset_id', 'name', 'asset_type', 'owner', 'business_purpose', 'data_level', 'model_access', 'model_source', 'model_signature', 'deploy_location', 'exposure', 'tools', 'risk_tier', 'last_eval', 'status', 'discovered_by', 'first_seen', 'last_seen', 'controls', 'exception_id'], [['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']])}
<h3>B 关系</h3>
${tbl(['起点 asset_id', '边类型', '终点', '属性（数据级别 / 能力 / 暴露对象）', '来源（申报 / 发现）'], [['', '', '', '', '']])}
<h3>C 模型卡（对内版）</h3>
${tbl(['字段', '填写'], [
  ['asset_id / 名称', ''], ['用途与禁止用途', ''], ['用户范围（谁会用、对谁输出）', ''], ['模型与版本（model_source）', ''],
  ['系统提示词版本', ''], ['检索或微调用的数据集（数据卡编号）', ''], ['工具与动作分级（R0–R3，见 S05）', ''],
  ['评测结果（含红队攻击成功率）与日期', ''], ['已知局限与不适用场景', ''], ['人工监督方式', ''],
  ['风险等级与定级理由', ''], ['负责人 / 复核人', ''], ['变更记录（日期、改了什么、是否复测）', ''],
])}
<h3>文本版</h3>
<pre><code># ai-assets.csv（列名与 S20 资产图谱字段一致，不要改名或调换顺序）
asset_id,name,asset_type,owner,business_purpose,data_level,model_access,model_source,model_signature,deploy_location,exposure,tools,risk_tier,last_eval,status,discovered_by,first_seen,last_seen,controls,exception_id

# ai-asset-edges.csv
from_asset_id,edge_type,to,attribute,source

# model-cards/&lt;asset_id&gt;.yaml
asset_id:
purpose: {allowed: , prohibited: }
users:
model_source:           # 与 ai-assets.csv 同值，由流水线回填
system_prompt_version:
datasets: []            # 数据卡编号
tools: []               # 工具名、能力、动作等级 R0–R3、是否需确认
evaluation: {date: , report: , injection_asr: , notes: }
limitations: []
human_oversight:
risk_tier: {value: , rationale: }
owner:
reviewer:
changelog: []           # {date, change, retested}</code></pre>`,

/* 填写示例 */ `<p>对象：<a href="#s20">S20</a> 开场和练习里的企业（示例数据）。发票核对机器人被发现后由财务开发组认领、整改并登记为 <code>AI-0104</code>；其余未认领的资产保留发现阶段的状态。</p>
<h3>A 资产登记（节选 6 行）</h3>
${tbl(['asset_id', 'name', 'type', 'owner', 'business_purpose', 'data / access', 'model_source', 'signature', 'exposure', 'tools', 'risk_tier', 'last_eval', 'status', 'discovered_by', 'controls'], [
  ['AI-0101', '客服问答助手', 'app', 'cs-app', '回答产品和售后问题；不承诺价格和赔付', 'L3 / M2', 'llm-a/model-x@2026-09（示例）', 'not_applicable', 'internal', '', 'medium', '2026-10-15', 'registered', 'registry;proxy;repo', 'PI-C1;PI-C5;SD-C4'],
  ['AI-0102', '告警分诊 Agent', 'agent', 'soc-lead', '给告警分级、补上下文；不自动处置', 'L3 / M4', 'self-hosted/qwen2.5-7b', 'verified', 'internal', 'siem-query:read_data;ticket:write_internal', 'medium', '2026-03-02', 'registered', 'registry;cloud', 'ACP-C1;AG-C7;TRI-C5'],
  ['AI-0104', '发票核对机器人', 'agent', 'fin-dev', '核对供应商发票与台账；不用于付款审批', 'L4 / M2', 'llm-a/model-x@2026-09（示例）', 'not_applicable', 'internal', 'web-fetch:read_untrusted;fin-share:read_data;mail-internal:write_internal', 'high', '2026-11-30', 'registered', 'proxy;repo;cloud', 'ACP-C1;ACP-C6;PI-C4;SD-C4;GOV-C7'],
  ['AI-0105', '本地模型运行时（开发笔记本）', 'endpoint', 'u-dev7', '本地试验；只处理合成数据和公开数据', 'L1 / M4', 'hub/open-model-8b@提交号（示例）', 'unsigned', 'lan_noauth', '', 'medium', '', 'exception', 'endpoint', 'INF-C3;DEV-C1'],
  ['NEW-07', 'notes-ai.example', 'ai_saas', '待认领（使用者 u-hr1）', '', 'L2 / M1', 'notes-ai.example', 'not_applicable', 'vendor', '', 'medium', '', 'shadow', 'proxy;saas', ''],
  ['NEW-08', 'saas:CRM/AI 邮件起草', 'ai_saas', 'sales-ops', '', 'L3 / M1', '', 'not_applicable', 'vendor', '', 'medium', '', 'shadow', 'saas', 'GOV-C8'],
])}
<p>读这张示例表的要点：</p>
<ul><li><code>AI-0104</code> 整改时去掉了对外发邮件的工具，改成只能发内部邮件的 <code>mail-internal</code>，向量库加了鉴权，密钥移进密钥管理，模型改走批准的服务。它仍能读外部内容和 L4 数据，所以 <code>risk_tier</code> 仍是 <code>high</code>，必须附模型卡，<code>controls</code> 里有会话污点跟踪 <code>ACP-C6</code>。</li><li><code>AI-0102</code> 的 <code>last_eval</code> 超过 180 天，S20 会报 <code>SPM-R09</code>；季度复核时要么补评测，要么说明理由。</li><li><code>AI-0105</code> 的暴露是 <code>lan_noauth</code>，按校验规则必须有例外编号：表中 <code>status</code> 为 <code>exception</code>，<code>exception_id</code> 列（节选未显示）填 <code>EX-2026-031</code>（示例），到期日 2027-01-31。</li><li><code>NEW-xx</code> 两行是 S20 发现的影子 AI，还没认领，所以用途、评测都是空的。认领后换成 <code>AI-</code> 正式号；临时号写进变更记录，便于追溯工单。</li></ul>
<h3>B 关系（AI-0104 节选）</h3>
${tbl(['起点', '边类型', '终点', '属性', '来源'], [
  ['AI-0104', 'uses_model', 'llm-a/model-x', '经 AI 网关', '申报'],
  ['AI-0104', 'reads_data', 'DS-fin-ledger（财务台账，示例）', 'L4', '申报 + 发现'],
  ['AI-0104', 'calls_tool', 'web-fetch', 'read_untrusted', '发现'],
  ['AI-0104', 'calls_tool', 'mail-internal', 'write_internal', '申报'],
  ['AI-0104', 'runs_on', 'vec-2201、svc:invoice-bot', '云资源、服务账号', '发现'],
  ['AI-0104', 'exposed_to', '财务部', '内部', '申报'],
])}
<h3>C 模型卡（AI-0104，节选）</h3>
${tbl(['字段', '填写（示例）'], [
  ['用途与禁止用途', '核对供应商发票与台账，把差异发给会计；禁止用于付款审批和对外发送'],
  ['模型与版本', 'llm-a/model-x@2026-09（示例），经 AI 网关调用，零数据保留协议'],
  ['工具与动作分级', 'web-fetch R0（只读，读后会话打污点）；mail-internal R1（只能发 @内部域名，收件人在白名单内）'],
  ['评测结果', '2026-11-30：间接注入用例 40 条，越权外发 0 次；格式错误兜底通过（示例）'],
  ['已知局限', '发票扫描件识别不稳定，差异结论必须由会计确认'],
  ['人工监督', '每条差异邮件由会计确认后才进入后续流程'],
  ['风险等级与理由', 'high：读外部内容 + L4 数据；已移除对外发送能力'],
  ['变更记录', '2026-11-30 移除外发邮件工具、向量库加鉴权、换批准模型服务，已复测'],
])}`,

/* 在企业里怎样用 */ `<h3>谁填、谁评审</h3>
${tbl(['工作', '业务负责人', '应用开发', '平台/MLOps', '安全架构', '安全运营', '数据安全'], [
  ['认领资产，填用途、负责人、数据级别', 'A/R', 'C', 'I', 'I', 'C', 'C'],
  ['填模型来源、签名、部署、工具', 'I', 'R', 'R', 'C', 'I', 'I'],
  ['定风险等级与适用控制', 'C', 'C', 'I', 'A/R', 'I', 'C'],
  ['写模型卡', 'A', 'R', 'C', 'C', 'I', 'I'],
  ['发现字段与比对', 'I', 'I', 'C', 'A', 'R', 'I'],
  ['季度复核', 'R', 'C', 'C', 'A', 'R', 'C'],
])}
<p>R 负责执行，A 最终负责，C 需要咨询，I 需要知会。原则：<strong>发现字段机器填，事实字段工程师填，判断字段安全团队填，用途和负责人由业务确认</strong>。人工只填机器推断不了的部分。</p>
<h3>什么时候触发更新</h3>
${tbl(['触发事件', '要更新什么（时限示例）'], [
  ['新系统立项或采购', '完整填 A、B 表；中高风险填 C 表（设计评审前）'],
  ['S20 发现影子 AI', '负责人在认领时限内补 A 表，状态从 <code>shadow</code> 到 <code>pending</code>（高风险 5 个工作日内）'],
  ['换模型、改系统提示词', '更新 <code>model_source</code>、<code>model_signature</code>、模型卡变更记录；重跑评测并更新 <code>last_eval</code>（合入前）'],
  ['加减工具、新增数据源、改暴露方式', '更新 <code>tools</code>、<code>data_level</code>、<code>exposure</code> 和 B 表；按校验规则重算 <code>risk_tier</code>（合入前）'],
  ['负责人离职或团队调整', '移交 <code>owner</code>；无人接手的资产进入下线流程（<a href="#s16">S16</a> 的 <code>SDL-C11</code>）'],
  ['季度复核', '确认负责人和用途；处理过期的评测和例外；和 S20 的差集核对'],
])}
<h3>留档与版本</h3>
<ul><li><strong>单一来源</strong>：登记系统或配置库里的这份表是唯一来源，AI 网关、证据库、CMDB、S20 图谱都从它同步，不各自维护副本。</li><li><strong>不删行</strong>：下线的资产改 <code>status</code> 为 <code>retired</code>，<code>asset_id</code> 永不复用，日志和工单靠它回溯。</li><li><strong>模型卡随系统版本走</strong>：YAML 放在系统自己的仓库里，变更走合并请求，评审记录就是留档。</li><li><strong>敏感字段分开放</strong>：表里只写暴露类型和问题编号；具体的暴露地址、密钥位置放在 S20 图谱和漏洞管理里，按 L3 数据控制访问。</li></ul>
<h3>和其他模板、平台的接口</h3>
${tbl(['用在哪里', '怎样用'], [
  ['AI 网关与密钥发放', '没有 <code>registered</code> 或 <code>exception</code> 状态的 <code>asset_id</code>，不发模型密钥（<code>GOV-C2</code>、<code>ENT-C1</code>）'],
  ['<a href="#t10">T10</a> 风险登记册', '风险行的“关联资产”填 <code>asset_id</code>，“现有控制”取本表 <code>controls</code>，资产风险等级变化时同步复核风险行'],
  ['<a href="#t01">T01</a> 威胁建模与 <a href="#t02">T02</a> 上线核对', '威胁模型和门禁记录引用 <code>asset_id</code>；<code>high</code> 资产必须有已评审的威胁模型'],
  ['审计证据', 'NIST AI RMF <code>GOVERN 1.6</code>（清点 AI 系统）；ISO/IEC 42001:2023 附录 A 的 A.4.2 资源文档化'],
])}
<h3>常见坑</h3>
<ol><li><strong>表格和平台各一套列名。</strong>后果：每次导入都要人工对照，最后没人维护。对策：列名就用本模板的键名，校验规则写进导入脚本。</li><li><strong>只登记自研系统。</strong>后果：员工用的 AI SaaS、第三方授权、本地模型全在表外。对策：<code>ai_saas</code> 和 <code>endpoint</code> 一样要登记，S20 的差集每周过一次。</li><li><strong>风险等级一登记就不再变。</strong>后果：加了对外发送工具，等级还是 <code>low</code>。对策：校验规则里写“能力组合 + 数据级别”自动抬级。</li><li><strong>负责人写个人且无人接替。</strong>后果：人一走，工单无人处理。对策：<code>owner</code> 写团队；人员变动触发移交。</li></ol>`,
];
