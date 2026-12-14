BODY.t08 = [
/* 用途 */ `<p>这张表给<strong>每个 Agent</strong> 写清楚：它能调用哪些工具；每个工具里的每个动作属于哪个等级（R0–R3）；哪些动作要人确认、谁来批；能访问哪些数据；用什么凭证代表谁去调用下游；每次调用要留下哪些审计记录。</p>
<p>动作等级沿用 <a href="#s05">S05</a> 的定义（控制 <code>AG-C7</code>），本表不另造一套；判定和执行由 <a href="#s21">S21</a> 的控制平面完成。本表是两者之间的<strong>人读版和评审版</strong>：开发团队填写，安全评审签字，然后原样导入 Agent 注册中心（<code>ACP-C1</code>）和工具目录（<code>ACP-C2</code>），由策略决策点按表里的等级判定。</p>
<p><strong>三个用途</strong>：</p>
<ul><li><strong>上线评审</strong>：评审人一眼看出这个 Agent 有没有 R3 动作、R2 动作是否都有确认、有没有共享高权限账号。对应 <a href="#t02">T02</a> 的门禁项 <code>AG-G1</code>–<code>AG-G4</code>。</li><li><strong>平台配置的来源</strong>：YAML 版就是工具目录的输入，表改了配置才改，避免“文档一套、线上一套”。</li><li><strong>定期复核</strong>：每季度对照调用日志，删掉 30 天没用过的工具，对应 <code>AG-C11</code>（权限定期复核）。</li></ul>
<p><strong>动作等级（摘自 <a href="#s05">S05</a>）</strong>：</p>
${tbl(['等级', '含义', '例子', '默认规则'], [
  ['R0 只读', '只读取，不改变任何系统状态', '读工单、查知识库、查订单', '自动执行；记录日志'],
  ['R1 可撤销的写', '改变状态，但能一键撤销，影响只在内部', '写草稿、加备注、建日程草稿', '自动执行；可一键撤销；频率上限'],
  ['R2 对外或难撤销', '对外发出、涉及金额，或撤销代价高', '发邮件、发消息、额度内退款、修改客户资料', '展示完整参数逐条确认；读过不可信内容后必须确认；额度上限'],
  ['R3 关键', '删除数据、超额付款、权限变更、生产环境变更', '删除客户、改角色、发布到生产', 'Agent 不直接执行：生成变更申请，走现有审批流程或双人复核'],
])}`,

/* 怎样填写 */ `<h3>步骤</h3>
<ol><li><strong>填 A 表（Agent 基本信息）</strong>：登记号、用途、负责人、运行身份、自主度、会不会读不可信内容、运行上限。</li><li><strong>按任务列工具</strong>：从 Agent 要完成的任务倒推需要的工具，不从“框架自带哪些工具”出发（<code>AG-C2</code>）。通用工具（任意 HTTP 请求、任意 SQL、任意 shell）改成专用工具（<code>AG-C3</code>）。</li><li><strong>拆到动作</strong>：一个工具有多个动作的（例如“工单”有查、建、关、删），每个动作一行，各自定级。</li><li><strong>定级</strong>：按下面的判定顺序给每个动作定 R0–R3，并标出两个属性：是否<strong>外发</strong>（数据会离开企业或发给外部收件人）、是否<strong>读不可信来源</strong>（邮件、网页、工单评论、外部文件）。</li><li><strong>填确认、数据、凭证、审计四列</strong>（见字段说明）。</li><li><strong>安全评审</strong>：评审人重点核对 R2、R3 行和所有“外发”行，签字后导入平台。</li></ol>
<h3>定级判定顺序</h3>
<ol><li>会删除数据、改权限或角色、改生产环境、付款超过额度吗？是 → <strong>R3</strong>。</li><li>会把内容发到企业外部、涉及金额、修改客户可见的资料，或撤销要人工补救吗？是 → <strong>R2</strong>。</li><li>会改变任何状态吗？是，且能一键撤销 → <strong>R1</strong>；不能撤销 → 升为 R2。</li><li>以上都不是 → <strong>R0</strong>。</li></ol>
<p><strong>只升不降的规则</strong>：同一动作在不同参数下等级不同时，按参数拆成两行（例如退款“≤ 500 元”为 R2，“&gt; 500 元”为 R3，金额为示例）；拿不准时取高一级；批量参数（一次处理多条记录）至少升一级。R0 动作如果读不可信来源，等级不变，但执行后会话带上<strong>污点</strong>，之后的外发动作按 <a href="#s21">S21</a> 的规则强制确认或拒绝（<code>ACP-C6</code>）。</p>
<h3>B 表（工具与动作）各列怎样写</h3>
${tbl(['列', '写什么'], [
  ['工具 / 动作', '工具名和动作名，与工具目录一致，例如 <code>ticket.create</code>'],
  ['来源与版本', '自研 / MCP 服务器名称、版本、定义哈希（<a href="#s11">S11</a> 的 <code>MCP-C3</code>）'],
  ['等级', 'R0 / R1 / R2 / R3；按参数拆行时写出条件'],
  ['外发 / 不可信来源', '是或否；决定污点和外发规则'],
  ['确认方式', '无 / 用户确认（展示完整参数，确认单绑定参数哈希，<code>ACP-C7</code>）/ 审批单（R3，走 ITSM，审批人不得是请求人，<code>ACP-C8</code>）'],
  ['数据范围', '能读写的数据级别（<a href="#t05">T05</a> L1–L5）和范围，例如“本人负责客户的订单”'],
  ['委托凭证', '用户委托令牌（令牌交换，带 <code>act</code> 声明）/ Agent 工作负载身份 / 发送方约束令牌；写 scope、受众和有效期。禁止：共享账号、长期 API 密钥、把用户令牌原样转发'],
  ['限额', '单次与每日上限：金额、条数、频率'],
  ['审计要求', '五要素必记（代表谁、谁在做、调了什么、策略版本与规则、确认人）；参数和结果按 <a href="#s17">S17</a> 的 L1 / L2 分级采集'],
  ['撤销方式', 'R1 必填：怎样一键撤销；R2、R3 写补救流程'],
])}
<h3>谁来填、多久更新</h3>
${tbl(['部分', '谁填', '谁评审', '多久更新'], [
  ['A 表', 'Agent 负责人（开发团队）', '安全架构', '用途、负责人、运行身份变化时'],
  ['B 表', '开发团队', '安全评审逐行核对 R2、R3 和外发行', '每次新增或改动工具、动作、参数范围（合入前）'],
  ['C 表（评审结论）', '安全评审', '风险所有者签字（有 R3 或例外时）', '每次评审'],
  ['使用情况核对', '平台团队从调用日志生成', 'Agent 负责人确认删减', '每季度（<code>AG-C11</code>）'],
])}`,

/* 模板 */ `<h3>A Agent 基本信息</h3>
${tbl(['字段', '填写'], [
  ['登记号（<code>asset_id</code>）/ Agent 名称', ''], ['用途（一句话，写清它替谁做什么）', ''], ['业务负责人 / 技术负责人', ''],
  ['运行身份（工作负载身份名称）', ''], ['服务的用户范围', '指定团队 / 全员 / 外部客户'], ['自主度', '每步确认 / 计划确认后自动执行 / 全自动'],
  ['会读取的不可信来源', '邮件、网页、工单评论、外部文件……'], ['运行上限', '步数、时长、单次与每日费用'],
  ['紧急停止方式', '开关位置、谁能操作（<code>ACP-C10</code>）'], ['版本 / 评审日期 / 下次复核', ''],
])}
<h3>B 工具与动作</h3>
${tbl(['工具 / 动作', '来源与版本', '等级', '外发', '不可信来源', '确认方式', '数据范围', '委托凭证', '限额', '审计要求', '撤销方式'], [['', '', '', '', '', '', '', '', '', '', '']])}
<h3>C 评审结论</h3>
${tbl(['字段', '填写'], [
  ['R3 动作是否都改为生成审批单', ''], ['R2 动作是否都有参数绑定的确认', ''], ['是否存在共享账号、长期密钥、令牌透传', ''],
  ['外发动作与不可信来源是否同时存在；污点规则是否覆盖', ''], ['例外（编号、理由、补偿控制、到期日，进 <code>ENT-C5</code> 台账）', ''],
  ['结论', '通过 / 有条件通过 / 不通过'], ['评审人 / 签字人 / 日期', ''],
])}
<h3>YAML 版（导入工具目录）</h3>
<pre><code>agent:
  asset_id: "AI-0193"
  name: "客服退款 Agent"
  owner: {business: "客服运营负责人", tech: "客服平台组"}
  workload_identity: "spiffe://corp.example/agents/refund-bot"
  autonomy: plan_then_auto
  untrusted_sources: [customer_email, ticket_comment]
  limits: {max_steps: 20, max_minutes: 10, daily_cost_cny: 200}
  kill_switch: "feature_flag:refund-bot.tools"
  reviewed_on: "2026-12-01"
  next_review: "2027-03-01"
tools:
  - action: order.lookup
    source: {type: internal, version: "1.4.0"}
    level: R0
    egress: false
    untrusted_source: false
    confirm: none
    data_scope: "L3：本人工单关联的订单"
    credential: {type: delegated_user_token, scope: "orders:read", ttl_s: 900}
    audit: [who_for, who_acts, call, policy, confirmer]
  - action: refund.create
    condition: "amount_cny &lt;= 500"
    source: {type: internal, version: "1.4.0"}
    level: R2
    egress: false
    untrusted_source: false
    confirm: user_confirm_bound_params
    data_scope: "L3：本人工单关联的订单"
    credential: {type: delegated_user_token, scope: "refunds:create", ttl_s: 300}
    limits: {per_call_cny: 500, daily_count: 30}
    audit: [who_for, who_acts, call, policy, confirmer, params_l1]
    undo: "财务冲正流程"
  - action: refund.create
    condition: "amount_cny &gt; 500"
    level: R3
    confirm: itsm_ticket</code></pre>
<p>取值固定：<code>level</code> 只用 R0–R3；<code>confirm</code> 只用 <code>none</code>、<code>user_confirm_bound_params</code>、<code>itsm_ticket</code>；<code>credential.type</code> 只用 <code>delegated_user_token</code>、<code>workload_identity</code>、<code>sender_constrained_token</code>。平台导入时校验：R2 行的 <code>confirm</code> 不能是 <code>none</code>，R3 行只能是 <code>itsm_ticket</code>，任何行不能出现共享账号。</p>`,

/* 填写示例 */ `<p>对象（示例数据）：客服退款 Agent，登记号 AI-0193。客户来信后，Agent 读邮件和工单，查订单，起草回复，额度内发起退款，回复客户。开发团队第一版提交了 9 个动作，安全评审后改成下表。</p>
<h3>B 表（评审后）</h3>
${tbl(['工具 / 动作', '等级', '外发', '不可信来源', '确认方式', '数据范围', '委托凭证', '限额', '审计要求'], [
  ['<code>mail.read_inbox</code>', 'R0', '否', '是', '无（执行后会话带污点）', 'L3：客服共享邮箱', 'Agent 工作负载身份，只读', '—', '五要素；正文不落日志，只记邮件 ID'],
  ['<code>order.lookup</code>', 'R0', '否', '否', '无', 'L3：工单关联订单', '用户委托令牌，<code>orders:read</code>，15 分钟', '每会话 20 次', '五要素'],
  ['<code>ticket.add_note</code>', 'R1', '否', '否', '无', 'L3：当前工单', '用户委托令牌', '每会话 10 条', '五要素；可一键删除备注'],
  ['<code>mail.draft_reply</code>', 'R1', '否', '否', '无（只存草稿）', 'L3：当前工单', '用户委托令牌', '—', '五要素'],
  ['<code>mail.send</code>（收件人 = 来信客户）', 'R2', '是', '否', '用户确认，展示收件人和全文', 'L3', '用户委托令牌，5 分钟', '每日 200 封', '五要素 + 正文 L2 采集 30 天'],
  ['<code>mail.send</code>（其他收件人）', '—', '—', '—', '<strong>删除</strong>：只允许回复来信客户', '—', '—', '—', '—'],
  ['<code>refund.create</code> ≤ 500 元', 'R2', '否', '否', '用户确认，绑定订单号和金额', 'L3', '用户委托令牌，<code>refunds:create</code>，5 分钟', '单笔 500 元，每日 30 笔', '五要素 + 参数 L1'],
  ['<code>refund.create</code> &gt; 500 元', 'R3', '否', '否', 'ITSM 审批单，主管审批', 'L3', '不签发 Agent 令牌', '—', '审批单号'],
  ['<code>customer.update_address</code>', 'R2', '否', '否', '用户确认，展示新旧值', 'L3', '用户委托令牌', '每日 20 次', '五要素 + 新旧值 L1'],
])}
<h3>评审改了什么</h3>
<ul><li><strong>删掉 2 个动作</strong>：<code>customer.delete</code>（R3，本 Agent 的任务用不到）；通用的 <code>http.request</code>（通用工具，换成上面的专用工具）。</li><li><strong>拆行</strong>：<code>mail.send</code> 按收件人拆成两行，只保留“回复来信客户”；<code>refund.create</code> 按金额拆成 R2 和 R3。</li><li><strong>换凭证</strong>：第一版用一个客服管理员账号调用全部接口。改为工作负载身份加用户委托令牌，下游日志能同时看到“代表谁”和“谁在做”。</li><li><strong>污点规则</strong>：<code>mail.read_inbox</code> 读的是不可信来源。读过后，<code>mail.send</code> 和 <code>refund.create</code> 一律要确认，即使以后有人想把它们降成自动执行。</li></ul>
<h3>C 表（节选）</h3>
${tbl(['字段', '填写（示例）'], [
  ['R3 动作', '只有“退款 &gt; 500 元”，已改为生成审批单'], ['共享账号、长期密钥、令牌透传', '已清除；共享管理员账号已停用'],
  ['例外', 'EX-2026-031：每日确认量上限 80 次，高于平台默认 50 次；补偿控制为确认响应时间监测（低于 2 秒告警）；到期 2027-03-01'],
  ['结论', '有条件通过：例外到期前复核确认疲劳数据'],
])}`,

/* 在企业里怎样用 */ `<h3>谁做什么</h3>
${tbl(['工作', 'Agent 开发团队', '安全评审', '平台团队', '业务负责人', 'SOC'], [
  ['填 A、B 表', 'R', 'C', 'C', 'C', 'I'],
  ['定级与确认方式', 'R', 'A', 'I', 'C', 'I'],
  ['签字接受 R3 与例外', 'I', 'C', 'I', 'A/R', 'I'],
  ['导入注册中心与工具目录', 'C', 'I', 'A/R', 'I', 'I'],
  ['季度使用情况核对', 'R', 'A', 'R（出报表）', 'I', 'I'],
  ['异常调用告警处置', 'C', 'C', 'I', 'I', 'A/R'],
])}
<h3>触发事件</h3>
${tbl(['触发事件', '要做什么（时限示例）'], [
  ['新 Agent 上线', '完整填写 A–C 表，评审通过后才签发令牌（<code>ACP-C1</code>）'],
  ['新增工具、动作或 MCP 服务器', '新增 B 表行并评审；R2、R3 行必须人工审核（合入前）'],
  ['参数范围变化（额度、收件人、数据范围）', '复核该行等级；放宽额度视同新增'],
  ['开始读新的外部内容来源', '标“不可信来源”，复核所有外发行'],
  ['红队发现或事件（越权、绕过确认）', '按 <a href="#t09">T09</a> 处置后，5 个工作日内复核相关行'],
  ['季度复核', '30 天未调用的动作默认移除；确认量和确认响应时间异常的行复核'],
])}
<h3>表和平台怎样保持一致</h3>
<ul><li><strong>单一来源</strong>：YAML 版放在 Agent 代码仓库，合并请求由安全评审批准；平台从仓库导入，不接受控制台手改（<a href="#f06">F06</a> 的 <code>ENT-C2</code> 单一策略源）。</li><li><strong>导入即校验</strong>：R2 无确认、R3 非审批单、出现共享账号或长期密钥的配置，导入失败。</li><li><strong>对账</strong>：平台每天比较工具目录、表和实际调用。出现表里没有的工具名，说明有绕过路径（<code>ACP-C4</code>），按事件处理。</li></ul>
<h3>度量（示例）</h3>
${tbl(['指标', '怎么算', '目标示例'], [
  ['权限使用率', '30 天内实际调用过的动作数 ÷ 已授予的动作数', '≥ 80%'],
  ['R2/R3 确认率', '有有效确认单或审批单的 R2/R3 执行数 ÷ 总数（与 <a href="#s21">S21</a> 相同）', '100%'],
  ['表外调用数', '调用日志里不在本表的工具或动作', '0'],
  ['共享凭证数', '用共享账号或长期密钥调用下游的 Agent 数', '0'],
  ['评审时长', '提交到评审结论的中位工作日', '≤ 3 天（R0/R1 自助）'],
])}
<h3>框架对照</h3>
${tbl(['框架', '对应'], [
  ['OWASP', '<code>LLM03:2026</code> 过度代理；<code>ASI02</code> 工具滥用、<code>ASI03</code> 身份与权限滥用'],
  ['MITRE ATLAS', '<code>AML.T0053</code> AI Agent Tool Invocation；<code>AML.T0086</code> Exfiltration via AI Agent Tool Invocation；<code>AML.T0101</code> Data Destruction via AI Agent Tool Invocation'],
  ['NIST AI RMF', 'MAP（明确系统能力和边界）；<code>MANAGE 2.4</code>（停用或脱离系统的机制与职责）对应紧急停止一栏'],
  ['ISO/IEC 42001:2023', '附录 A 控制域 A.6（AI 系统生命周期）、A.9（AI 系统的使用）'],
])}
<h3>常见坑</h3>
<ol><li><strong>按工具定级，不按动作。</strong>后果：“工单”整体定 R1，删工单也自动执行。对策：一个动作一行。</li><li><strong>按开发者意图定级。</strong>后果：“只会回复客户”的发邮件工具被定成 R1，注入后发给任意地址。对策：按工具<strong>能</strong>做什么定级，限制写进参数（收件人白名单）。</li><li><strong>R2 太多导致确认疲劳。</strong>后果：用户一秒点确认，确认形同虚设。对策：R1 可撤销的不要升成 R2；监测确认响应时间和每日确认量。</li><li><strong>表写完不回看。</strong>后果：一年后 Agent 挂着 40 个工具，用到的只有 6 个。对策：季度按权限使用率删减。</li><li><strong>凭证一栏写“服务账号”。</strong>后果：下游无法区分员工和 Agent，越权查不出是谁。对策：凭证栏只允许三种取值，导入时校验。</li></ol>`,
];
