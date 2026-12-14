BODY.s27 = [
/* 开场 */ `<p>某电商公司（示例）的售后 AI 助手上线半年。客户张女士（合成人物）注销账号，要求删除全部个人信息。客服系统 3 天内删除了她的工单和账户。</p>
<p>两周后，另一位客服问助手“最近有哪些物流投诉”，回答里出现了张女士的姓名和手机号。排查发现，她的数据至少还在六个地方：知识库的向量索引（工单删除没有同步过去）、语义缓存里的一条旧回答、Agent 长期记忆里的“偏好周末送货”、保留 180 天的完整提示词日志、上季度用来微调客服模型的对话数据集，以及用它训练出的模型 <code>cs-ft-v3</code>。</p>
<p>法务问了三个问题：她的数据在哪些地方？删了没有？模型里还有没有？没有人答得上来。本章把这三个问题变成工程能力：画出个人信息在 AI 系统里的流向图；进出模型时脱敏，日志只留最小信息；删除请求按数据血缘分发到每个存储并生成删除证明；对已经训练进模型的数据给出诚实的处置，讲清机器遗忘能做到什么、做不到什么。</p>`,

/* 1 */ `<p><strong>AI 隐私工程</strong>（Privacy Engineering for AI）：把“最小必要、可删除、可证明”做成系统能力。进入 AI 系统的每条个人信息都带主体标识和来源标签；进模型前脱敏，落日志前不可逆遮盖；删除请求按数据血缘分发到每个存储并留回执；已进入模型权重的数据，用“下次训练排除 + 输出过滤 + 抽取测试 + 残留风险说明”处置，不声称已经删除。</p>
<blockquote class="analogy"><p>🎯 打个比方：一滴墨水滴进自来水系统。水箱和管道（向量库、缓存、日志）可以照着管路图逐段冲洗；已经冻成冰块的水（模型权重）没法把那滴墨水挑出来，只能重新制冰（重训），在出水口加过滤（输出过滤），并定期化验（抽取测试）。</p><p>局限：墨水会均匀扩散，模型对单条数据的“记忆”却很不均匀：重复多次或很罕见的样本可能被逐字记住，普通样本几乎没有痕迹。所以化验要专门针对高风险样本。</p></blockquote>`,

/* 2 */ `${tbl(['攻击者或失效源', '能控制的输入（源）', '可能的后果（汇）', '前提条件'], [
  ['普通用户', '提问、诱导模型续写', '回答带出其他人的个人信息', '检索不按权限过滤（<a href="#s07">S07</a>），或模型记住了训练数据'],
  ['注入内容的作者', '文档、网页、工单里的指令', '让模型输出别人的令牌，借还原环节拿到原值', '代理按令牌一律还原，不校验令牌属于谁'],
  ['内部人员', '日志、标注、评测平台的合法账号', '批量浏览完整提示词和回答', '日志不脱敏，访问不审批（<a href="#s03">S03</a> <code>SD-C6</code>）'],
  ['抽取与成员推断攻击者', '大量 API 查询', '抽出训练数据里的个人信息；判断某人是否在训练集里', '模型记住了重复或罕见样本（<a href="#s09">S09</a>）'],
  ['拿到向量文件的人', '向量库导出、备份', '用嵌入反演还原原文', '向量按低等级数据保护'],
  ['系统自身', '同步任务、回填、备份恢复、共享缓存', '已删除数据复活；会话串号', '没有墓碑；缓存键不含用户'],
  ['供应商与子处理方', '托管模型 API 的日志与留存', '超期保留或用于训练', '合同没有约定保留期和删除确认（<a href="#a13">A13</a> <code>DPV-C7</code>）'],
])}
<p>汇有两类：<strong>泄露</strong>（别人看到了不该看到的个人信息）和<strong>残留</strong>（该删的没删，对删除请求的答复不真实）。残留没有攻击者也会发生，同样可能引来投诉、诉讼和处罚。</p>`,

/* 3 */ `<h3>个人信息在 AI 系统里的流向图</h3>
<pre> 用户输入 ─► AI 网关 ───────────────► 模型（自托管 / 供应商 API）
   │          │ ① 网关日志                │ ② 供应商侧日志与留存
   │          ▼                           ▼
   │     ③ 可观测性平台（追踪、span）   回答 ─► ④ 语义缓存 ─► ⑤ 会话历史
   │                                      └──► ⑥ Agent 长期记忆
 源系统（工单 / CRM / 网盘）─► 解析 ─► 切片 ─► 嵌入 ─► ⑦ 向量库 / ⑧ 全文索引
   │                                                   │ 检索结果进上下文
   └──► ⑨ 评测集 / 标注队列 ─► ⑩ 微调数据集 ─► ⑪ 模型权重
              ⑫ 以上所有存储的备份、快照、导出文件</pre>
<p>12 个落点里，能直接按“人”定位的只有带主体字段的日志和按用户分区的会话、记忆；向量库、缓存、数据集要靠血缘；供应商侧、模型权重和整体备份不能单条删除。第 4 节给出每个落点的删除做法。</p>
<h3>为什么会泄露</h3>
<ul><li><strong>训练数据记忆</strong>：Carlini 等 2020 年 12 月公开的研究（<a href="https://arxiv.org/abs/2012.07805" target="_blank" rel="noopener">arXiv 2012.07805</a>）通过查询从 GPT-2 抽出数百条逐字训练文本，其中有姓名、电话和邮箱；只在一个文档里出现过的序列也能抽到；模型越大越容易被抽取。</li><li><strong>嵌入反演</strong>：Morris 等 2023 年的 Vec2Text（<a href="https://arxiv.org/abs/2310.06816" target="_blank" rel="noopener">arXiv 2310.06816</a>）能精确还原约 92% 的 32 个 token 的输入，在临床记录上还原出全名。嵌入要与原文同级保护（<code>RG-C10</code>）。</li><li><strong>缓存与会话串号</strong>：共享缓存或连接复用出错，把 A 的数据返回给 B（第 9 节案例 1）。检索越权见 <a href="#s07">S07</a>。</li><li><strong>观测与外包</strong>：完整提示词进入可观测性平台、标注平台和评测集，接触的人远多于业务本身。</li></ul>
<h3>为什么删不干净</h3>
<ul><li><strong>只删源头</strong>：派生副本没有血缘，没人知道它们存在。</li><li><strong>按内容找不全</strong>：切片可能不含任何标识。第 8 节练习里，按姓名和电话只搜到 4 个切片中的 2 个。</li><li><strong>软删除</strong>：很多向量索引和日志型存储先写删除标记，合并或压缩后才物理清除，以所用产品文档为准。</li><li><strong>复活</strong>：夜间同步、回填、备份恢复把已删数据写回来。</li><li><strong>权重</strong>：一条数据的影响分散在全部参数里，无法定位后删除。</li></ul>
<h3>为什么脱敏会失效</h3>
<ul><li>正则抓不住自由文本里的姓名、地址和变体写法（汉字数字、空格分隔），要叠加字典和本地 NER 模型（<a href="#a13">A13</a>）。</li><li>准标识符组合（公司、职位、城市、时间）能重新识别个人。去标识化不等于匿名化：《个人信息保护法》第七十三条的去标识化是“不借助额外信息的情况下无法识别特定自然人”，匿名化要求“无法识别特定自然人且不能复原”。</li><li>令牌映射表是高价值目标；还原时不校验主体，模型输出别人的令牌就会被还原成别人的原值。</li><li>模型会改写或编造令牌，回答里还会出现它记住的真实号码。</li><li>脱敏过度会降低检索命中率和微调质量，业务方于是绕开网关。</li></ul>`,

/* 4 */ `${tbl(['层', '措施', '能挡什么', '挡不了什么'], [
  ['入口层', '最小化采集；检测分级；令牌或遮盖；打主体标签与来源', '原始个人信息进入模型、日志和数据集', '检测漏报'],
  ['存储层', '血缘索引；按主体密钥加密；保留期；墓碑；按用户分区', '删不全、复活、超期留存', '供应商侧副本'],
  ['模型层', '训练前去重与假名化；差分隐私（<a href="#s09">S09</a>）；分片训练；输出过滤', '记忆与抽取', '无法证明“完全忘记”'],
  ['流程层', '删除编排、回执与证明；影响评估；供应商条款', '漏执行、无证据', '执行不到位'],
])}
<h3>进出模型的脱敏：手段怎么选</h3>
${tbl(['手段', '可逆', '用在哪里', '代价'], [
  ['遮盖（<code>[PHONE]</code>）', '否', '日志、评测样本、报表', '丢失指代关系'],
  ['泛化（年龄改年龄段、地址改城市）', '否', '统计、训练数据', '小'],
  ['带密钥哈希（HMAC）', '否', '主体假名、日志关联、去重', '同值同码；密钥泄露可被字典攻击'],
  ['可逆令牌（令牌库）', '是', '要把原值写回给用户的对话和工单', '令牌库按最高级别保护'],
])}
<p>三条规则：（1）入口和出口都检查，回答里的原始个人信息一律遮盖，因为模型从没收到原值，它们只可能是编造或记忆；（2）令牌只在受信侧还原，并且只还原属于本次请求主体的；（3）日志只写不可逆形式，令牌也不写。取舍靠数据：在评测集上比较脱敏前后的检索命中率和回答质量，再按字段定手段（示例：姓名用令牌，证件号直接遮盖）。</p>
<h3>删除请求在各落点怎样处理</h3>
${tbl(['落点', '定位方式', '删除动作', '怎样验证'], [
  ['⑦⑧ 向量库、全文索引', '血缘：记录 → 切片 → 向量 ID', '按 ID 删除并触发压缩（<code>RG-C4</code>）', '按 ID 查为空；用原文相似检索不命中'],
  ['④ 语义缓存', '写入时打主体标签', '按标签删；无标签的缓存缩短 TTL', '重放原问题未命中'],
  ['⑤⑥ 会话与记忆', '按用户分区（<code>MA-C5</code>）', '删分区，重算记忆摘要', '记忆检索为空'],
  ['①③ 日志', '主体假名字段', '加密粉碎或按期滚动删除；法定保存的只限制处理', '解密失败或访问被拒'],
  ['⑨⑩ 评测集、数据集', '血缘 + 版本', '下一版本排除；通知外包方；旧版本按期销毁', '新版本不含；对方回执'],
  ['⑪ 模型权重', '数据集版本 → 模型版本', '排除名单、计划重训、输出过滤、抽取测试', '抽取命中 0'],
  ['⑫ 备份', '备份清单', '到期销毁；恢复后先回放墓碑', '恢复演练'],
  ['② 供应商', '合同', '发删除请求', '书面确认'],
])}
<h3>机器遗忘：能做到什么、做不到什么</h3>
<ul><li><strong>精确遗忘只有一种</strong>：在不含该数据的集合上重新训练。SISA（Sharded, Isolated, Sliced, Aggregated；Bourtoule 等，<a href="https://arxiv.org/abs/1912.03817" target="_blank" rel="noopener">arXiv 1912.03817</a>，IEEE S&amp;P 2021）把数据切成互不相交的分片，各训一个子模型，推理时聚合；删除时只重训受影响的分片，并从该数据所在切片之前的检查点续训。论文报告的遗忘加速：Purchase 约 4.63 倍、SVHN 约 2.45 倍、ImageNet 约 1.36 倍。前提是训练时就按这个结构设计。</li><li><strong>大模型上的近似遗忘还不可靠</strong>：TOFU（Maini 等，<a href="https://arxiv.org/abs/2401.06121" target="_blank" rel="noopener">arXiv 2401.06121</a>，200 个虚构作者）测试的基线方法都没有表现出有效遗忘。MUSE（Shi 等，<a href="https://arxiv.org/abs/2407.06460" target="_blank" rel="noopener">arXiv 2407.06460</a>）在 7B 模型上评估 8 种方法：多数能降低逐字和知识记忆，只有一种没有严重的隐私泄露，普遍损伤通用能力，难以应对连续或大批量删除。Lynch 等（<a href="https://arxiv.org/abs/2402.16835" target="_blank" rel="noopener">arXiv 2402.16835</a>）检验“遗忘哈利·波特”模型，仍能抽出高于基线水平的哈利·波特知识。Cooper 等（<a href="https://arxiv.org/abs/2412.06966" target="_blank" rel="noopener">arXiv 2412.06966</a>）的结论是：遗忘不是控制生成式 AI 的通用方案。</li><li><strong>监管视角</strong>：欧洲数据保护委员会 2024 年 12 月 17 日通过的 <a href="https://edpb.europa.eu/system/files/2024-12/edpb_opinion_202428_ai-models_en.pdf" target="_blank" rel="noopener">Opinion 28/2024</a> 认为，用个人数据训练的模型不能一概视为匿名；只有直接抽取和经查询获得个人数据的可能性对任何数据主体都“微不足道”时才算匿名；攻击测试只对测过的攻击构成证据。</li></ul>
${tbl(['处置方式', '能证明什么', '代价', '适用'], [
  ['不含该数据重训', '模型没见过它（精确）', '一次完整训练', '定期重训的小模型'],
  ['只重训适配器', '个人数据只进适配器时是精确的', '基座不能含个人数据', '企业微调首选（本站建议）'],
  ['近似遗忘（梯度上升、偏好优化类）', '只能说明“更难抽取”', '损伤通用能力，可能被恢复', '短期无法重训时的临时措施'],
  ['输出过滤', '已知值不被输出', '只覆盖已知字符串', '所有情况的兜底'],
  ['下线或替换模型', '不再使用', '业务中断', '监管命令或高风险'],
])}
<p>最有效的设计是<strong>个人事实放检索，不放权重</strong>：“记住某个客户”走 RAG 或记忆存储，删除就是一次 ID 删除；微调只学格式和风格，训练数据先去标识化。</p>
<blockquote class="warn"><p>⚠️ 警告：对个人和监管的答复写“已从数据集删除；模型将于某日重训并排除该数据，其间启用输出过滤”，不要写“模型已忘记”。后者目前没有方法能证明。</p></blockquote>`,

/* 5 */ `<h3>参考架构：带血缘的隐私控制面</h3>
<pre> 数据入口（提示词 · 文档 · 工单 · 训练语料）
        │
        ▼
 AI 网关：检测 → 分级脱敏 → 打主体标签与来源 (PRV-C2, C3)
        │ 令牌库：按主体密钥，只在受信侧还原 (PRV-C4)
        ├────────────┬────────────┬────────────┬────────────┐
        ▼            ▼            ▼            ▼            ▼
      日志库       向量库      缓存 / 记忆    数据集       模型版本
   不可逆遮盖    主体元数据    主体标签      版本化      数据集 → 模型
   (C5, C8)       (C7)         (C7)         (C10)        (C11)
        └────────────┴──────┬─────┴────────────┴────────────┘
                            │ 血缘索引：主体 → 记录 → 切片 → 向量 → 数据集 → 模型 (C1, C2)
 删除请求 ─► 受理与核验 ─► 删除编排服务 ─► 各存储适配器 ─► 回执 (C6)
                            │                  └► 墓碑：同步、回填、恢复先查 (C9)
                            ▼
              模型层：排除名单 → 计划重训 → 输出过滤 → 抽取测试 (C11, C12)
                            ▼
              删除证明：哈希链 + 签名，不含个人信息 → 证据库 (C13)</pre>
<p>读图要点：血缘索引是删除编排的地图，没有它只能按内容搜索，一定删不全。删除证明只放主体假名、存储、动作和前后计数。局限：供应商和外包方那边只能拿回执，看不到实际状态。</p>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['PRV-C1', '个人信息落点地图', '按流向图登记每个存储的主体字段、保留期、负责人；新存储上线前登记', 'P0', '隐私团队 + 平台/MLOps', '落点清单'],
  ['PRV-C2', '主体标签与数据血缘', '入口打主体假名和来源；切片、向量、缓存、数据集、模型版本继承并记录', 'P0', '平台/MLOps', '血缘覆盖率报告'],
  ['PRV-C3', '入口检测与分级脱敏', '正则 + 字典 + 本地 NER；按字段选令牌或遮盖；出口再扫（对接 <code>DPV-C4</code>）', 'P0', '平台工程', '检测评测报告'],
  ['PRV-C4', '令牌库治理', '每主体一把密钥；只还原本主体；还原留审计；删除时销毁密钥', 'P0', '平台工程 + 安全工程', '跨主体拒绝记录'],
  ['PRV-C5', '日志最小化与保留期矩阵', '只写类型和哈希；按数据级别定保留期，审计日志单独定（对接 <code>SD-C6</code>、<code>MON-C2</code>）', 'P0', '平台工程 + 法务合规', '日志样例；矩阵'],
  ['PRV-C6', '删除编排与回执', '受理、核验、按血缘分发、逐存储回执、超时升级；拒绝时说明理由', 'P0', '隐私团队 + 应用开发', '工单；回执'],
  ['PRV-C7', '派生存储删除传播', '向量、索引、缓存、记忆按 ID 或标签删除并压缩（对接 <code>RG-C4</code>）', 'P0', '平台/MLOps', '传播时延监控'],
  ['PRV-C8', '加密粉碎', '只追加的日志按（日志库，主体）加密，删除即销毁密钥；法定保存的用独立密钥', 'P1', '安全工程', '密钥销毁记录'],
  ['PRV-C9', '墓碑与防复活', '同步、回填、备份恢复先查墓碑', 'P1', '平台/MLOps', '复活测试记录'],
  ['PRV-C10', '训练数据最小化与排除名单', '能不用个人数据就不用；必须用时假名化、去重（对接 <code>MX-C6</code>）；排除名单进构建流水线', 'P1', '算法团队', '数据卡；排除名单'],
  ['PRV-C11', '模型层处置策略', '每个模型写明重训周期、遗忘方法、输出过滤、残留风险和下线条件', 'P1', '算法团队 + 隐私团队', '模型卡隐私章节'],
  ['PRV-C12', '记忆抽取测试门禁', '上线和重训前对高风险样本做抽取与成员推断测试（对接 <code>MX-C8</code>）', 'P1', 'AI 红队', '测试报告'],
  ['PRV-C13', '删除证明', '回执组成哈希链并签名，不含个人信息，可独立校验', 'P1', '隐私团队 + 安全工程', '证明样例'],
  ['PRV-C14', '影响评估与供应商删除条款', 'AI 场景做个人信息保护影响评估（对接 <code>DPV-C8</code>、<code>GOV-C5</code>）；合同约定保留期和删除确认', 'P0', '法务合规', '评估报告；合同'],
])}`,

/* 6 */ `<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：摸清落点', '能回答“数据在哪”', '登记落点（<code>PRV-C1</code>）；可观测性平台停止采集全文提示词（<code>PRV-C5</code>）；核对供应商保留条款（<code>PRV-C14</code>）；拿一个真实删除请求演练，记下漏掉的存储'],
  ['30–90 天：入口和删除通道', '新数据带标签，删除有回执', '网关脱敏与令牌库（<code>PRV-C3</code>、<code>PRV-C4</code>）；入口打标签，补建存量血缘（<code>PRV-C2</code>）；删除编排覆盖向量库、缓存、记忆、日志（<code>PRV-C6</code>、<code>PRV-C7</code>）'],
  ['90 天后：模型层与证明', '能证明、不复活', '加密粉碎与墓碑（<code>PRV-C8</code>、<code>PRV-C9</code>）；排除名单与模型处置（<code>PRV-C10</code>、<code>PRV-C11</code>）；抽取测试门禁（<code>PRV-C12</code>）；删除证明进证据库（<code>PRV-C13</code>）；每季度做一次备份恢复复活测试'],
])}
<h3>角色分工（RACI）</h3>
${tbl(['工作', '隐私团队', '法务合规', '安全架构', '平台/MLOps', '应用开发', '算法团队', 'SOC'], [
  ['落点地图与血缘', 'A', 'C', 'C', 'R', 'R', 'C', 'I'],
  ['网关脱敏与令牌库', 'C', 'I', 'A', 'R', 'R', 'I', 'I'],
  ['日志最小化与保留期', 'C', 'A', 'C', 'R', 'I', 'I', 'R'],
  ['删除编排与证明', 'A/R', 'C', 'C', 'R', 'R', 'C', 'I'],
  ['模型层处置与抽取测试', 'A', 'C', 'C', 'C', 'I', 'R', 'I'],
  ['影响评估与供应商条款', 'R', 'A', 'C', 'I', 'I', 'C', 'I'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['删除请求平均完成时间', '受理到最后一张回执的平均天数', '≤ 15 天'],
  ['回执覆盖率', '有回执的存储数 ÷ 落点地图中该主体涉及的存储数', '100%'],
  ['血缘覆盖率', '抽样的 AI 存储对象中带主体标签的比例', '≥ 95%'],
  ['记忆抽取测试命中率', '命中已删除或高风险个人信息的探测 ÷ 探测总数', '0'],
  ['日志未脱敏个人信息检出量', '每周抽样扫描日志检出的原始个人信息条数', '0'],
  ['复活事件数', '墓碑之外重新出现的已删除记录', '0'],
  ['脱敏后效果损失', '脱敏前后评测集检索命中率之差', '≤ 5 个百分点'],
])}
<h3>常见坑</h3>
<ol><li><strong>只删源系统。</strong>后果：开场的情况。对策：<code>PRV-C2</code>、<code>PRV-C7</code>。</li><li><strong>把假名化当匿名化。</strong>后果：以为数据集“已匿名”，不处理删除请求。对策：映射表还在就仍是个人信息。</li><li><strong>日志一刀切。</strong>后果：全删丢了安全证据，全留超期违规。对策：<code>PRV-C5</code> 分级保留，审计日志在保存期内只限制处理。</li><li><strong>对外说“模型已忘记”。</strong>后果：一测就穿，答复失实。对策：<code>PRV-C11</code> 的标准措辞。</li><li><strong>令牌库没人管。</strong>后果：映射表被整库导出，脱敏全部失效。对策：<code>PRV-C4</code>。</li><li><strong>恢复备份不查墓碑。</strong>后果：一次故障恢复让大批已删数据复活。对策：<code>PRV-C9</code> 写进恢复手册。</li></ol>`,

/* 7 */ `${tbl(['框架', '对应条目', '怎样用'], [
  ['OWASP LLM Top 10 2026', '<code>LLM02:2026</code> 敏感信息泄露；<code>LLM09:2026</code> 向量与嵌入弱点', '泄露标 LLM02；向量删除与反演标 LLM09'],
  ['MITRE ATLAS（2026.11）', '<code>AML.T0137.000</code> Infer Membership；<code>AML.T0137.003</code> Extract Memorized Data；<code>AML.T0024</code> Exfiltration via AI Inference API；<code>AML.T0136</code> Exfiltration via AI User Interface；缓解 <code>AML.M0041</code> Privacy-Preserving AI Training and Inference、<code>AML.M0025</code> Maintain AI Dataset Provenance、<code>AML.M0012</code> Encrypt Sensitive Information', '抽取测试和红队报告按编号组织'],
  ['NIST AI RMF 1.0', 'MAP（落点与数据流）；<code>MEASURE 2.10</code>（隐私风险得到检查并记录）；MANAGE（删除与处置）', '抽取测试结果作为 MEASURE 2.10 证据'],
  ['ISO/IEC 42001:2023', '附录 A：A.7 AI 系统的数据', '血缘、数据集版本和排除名单作为证据'],
  ['ISO/IEC 27701', '隐私信息管理', '把 AI 落点并入已有隐私管理体系'],
  ['中国标准', 'GB/T 35273-2020 个人信息安全规范；GB/T 37964-2019 个人信息去标识化指南；GB/T 45652-2025 训练数据安全规范', '脱敏与训练数据处理的国内依据'],
])}
<h3>法规条款到工程要求</h3>
${tbl(['条款', '要求（转述）', '工程落点'], [
  ['《个人信息保护法》第六、十九条', '最小范围收集；保存期限为实现目的所必要的最短时间', '<code>PRV-C3</code>、<code>PRV-C5</code>'],
  ['第四十七条', '目的已实现、撤回同意、保存期限届满等情形应主动删除，个人可请求删除；保存期限未届满或删除技术上难以实现的，停止除存储和必要安全保护措施之外的处理', '删除编排；审计日志限制处理；模型权重的处置说明'],
  ['第五十条', '建立便捷的申请受理和处理机制；拒绝要说明理由', '受理入口、核验、拒绝理由'],
  ['第五十一、五十五、五十六条', '去标识化等安全措施；委托处理、自动化决策等情形事前做影响评估，报告和记录至少保存三年', '<code>PRV-C14</code>'],
  ['《生成式人工智能服务管理暂行办法》第七、十一条', '训练数据涉及个人信息要取得同意或符合法定情形；不得非法留存能识别使用者身份的输入信息和使用记录；及时处理删除等请求', '排除名单；日志最小化；删除通道'],
  ['GDPR 第 4(5)、5(1)(c)(e) 条', '假名化定义；数据最小化；存储限制', '令牌库与数据分开保存；保留期矩阵'],
  ['GDPR 第 12(3)、17、19 条', '一个月内答复，必要时可再延长两个月；删除权及例外；通知已披露的接收方', '编排时限；通知供应商与外包方'],
  ['欧盟 AI 法案（经 2026/1744 修订）', '第 10(2)(b) 条：记录数据来源和个人数据的原始收集目的；新增第 4a 条：为检测和纠正偏差可例外处理特殊类别个人数据，偏差纠正后或保存期届满即删除，以先到者为准', '数据集血缘；特殊类别数据到期删除'],
])}
<p>条文来源：<a href="https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm" target="_blank" rel="noopener">《个人信息保护法》</a>、<a href="https://www.cac.gov.cn/2023-07/13/c_1690898327029107.htm" target="_blank" rel="noopener">《生成式人工智能服务管理暂行办法》</a>、<a href="https://eur-lex.europa.eu/eli/reg/2016/679/oj" target="_blank" rel="noopener">GDPR</a>、<a href="https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-4a" target="_blank" rel="noopener">AI 法案第 4a 条</a>。本表不构成法律意见。</p>`,

/* 8 */ `<p>前提：<a href="#f04">F04</a> 的 <code>labs/llm.py</code>，Python 3.11+，只用标准库。姓名、手机号、身份证号（校验位正确的假号码）、邮箱、工单都是合成数据。</p>
<p><strong>实验目标</strong>：（1）脱敏 + 可逆令牌化代理：发往模型和写进日志的内容里没有原始个人信息，令牌只还原给它的主体；（2）删除请求执行器：在模拟的向量库、缓存、记忆、日志、数据集里删除一个用户，处理模型和备份，生成可校验的删除证明。</p>
<h3>练习 1：脱敏与可逆令牌化代理</h3>
<p>保存为 <code>labs/s27_proxy.py</code>：</p>
<pre><code>"""S27 脱敏 + 可逆令牌化代理。只用标准库和 labs/llm.py；全部是合成数据。"""
import hashlib, hmac, json, re, secrets, sys
from pathlib import Path
from llm import chat

LOG = Path(__file__).resolve().parent / "s27_proxy_log.jsonl"
LOG_KEY = secrets.token_bytes(32)        # 日志里的主体假名用；生产里放在 KMS
KEYRING, VAULT = {}, {}                  # 主体 → 令牌密钥；令牌 → (主体, 类型, 原值)
NAMES = ["张晓梅", "李建国"]              # 合成名册；生产里来自 CRM 字典或本地 NER

def id_ok(s):                            # 18 位身份证号校验位，减少误报
    w = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
    return "10X98765432"[sum(int(a) * b for a, b in zip(s[:17], w)) % 11] == s[17].upper()

DETECTORS = [("ID", re.compile(r"(?&lt;![0-9])[1-9][0-9]{16}[0-9Xx](?![0-9])"), id_ok),
             ("PHONE", re.compile(r"(?&lt;![0-9])1[3-9][0-9]{9}(?![0-9])"), None),
             ("EMAIL", re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)+"), None),
             ("NAME", re.compile("|".join(map(re.escape, NAMES))), None)]
TOKEN = re.compile(r"\\[\\[([A-Z]+)_([0-9a-f]{6})\\]\\]")

def find_pii(text):
    hits, taken = [], set()
    for typ, rx, ok in DETECTORS:
        for m in rx.finditer(text):
            span = set(range(m.start(), m.end()))
            if not span &amp; taken and (ok is None or ok(m.group())):
                taken |= span
                hits.append((m.start(), m.end(), typ, m.group()))
    return sorted(hits)

def token_for(subject, typ, value):      # 同一主体同一值 → 同一令牌，模型能保持指代
    key = KEYRING.setdefault(subject, secrets.token_bytes(32))
    tok = f"[[{typ}_{hmac.new(key, (typ + value).encode(), hashlib.sha256).hexdigest()[:6]}]]"
    VAULT[tok] = (subject, typ, value)
    return tok

def replace(text, fn):                   # 从后往前替换，位置不乱
    for s, e, typ, val in reversed(find_pii(text)):
        text = text[:s] + fn(typ, val) + text[e:]
    return text

def restore(subject, reply):             # 先遮盖回答里的原始个人信息，再只还原本主体的令牌
    ev = {"restored": 0, "cross_subject": 0, "unknown_token": 0, "raw_pii": len(find_pii(reply))}
    def back(m):
        hit = VAULT.get(m.group())
        k = "unknown_token" if hit is None else "cross_subject" if hit[0] != subject else "restored"
        ev[k] += 1
        return {"unknown_token": "[未知令牌]", "cross_subject": "[拒绝还原]"}.get(k) or hit[2]
    return TOKEN.sub(back, replace(reply, lambda t, v: f"[已遮盖:{t}]")), ev

def irreversible(text):                  # 写日志：只留类型，不留令牌和原值
    return replace(TOKEN.sub(lambda m: f"[{m.group(1)}]", text), lambda t, v: f"[{t}]")

def ask(subject, text):
    masked = replace(text, lambda t, v: token_for(subject, t, v))
    if find_pii(TOKEN.sub("", masked)):  # 发出前再扫一遍
        raise RuntimeError("脱敏后仍有个人信息，拒绝发送")
    reply = chat([{"role": "system", "content": "你是售后客服助手。[[类型_编号]] 是占位符，"
                   "回答时原样保留，不要猜测或改写。只用一两句话回答。"},
                  {"role": "user", "content": masked}], max_tokens=200)
    shown, ev = restore(subject, reply)
    rec = {"subject": hmac.new(LOG_KEY, subject.encode(), hashlib.sha256).hexdigest()[:12],
           "types": [h[2] for h in find_pii(text)], "prompt": irreversible(masked),
           "reply": irreversible(reply), "events": ev}
    with LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\\n")
    return masked, reply, shown, ev

def forget(subject):                     # 删除请求：销毁该主体的密钥和令牌库条目
    KEYRING.pop(subject, None)
    for tok in [t for t, v in VAULT.items() if v[0] == subject]:
        del VAULT[tok]

def main():
    LOG.unlink(missing_ok=True)
    q = "我是张晓梅，手机 13800138000，身份证 110105199001011232，邮箱 zxm@example.test。订单还没发货，请帮我催一下。"
    masked, reply, shown, ev = ask("u-1001", q)
    print("[R1] 发往模型：", masked)
    print("[R1] 模型回答：", reply.strip()[:100])
    print("[R1] 给用户：", shown.strip()[:100], ev)
    ok = len(TOKEN.findall(masked)) == 4 and not find_pii(TOKEN.sub("", masked))
    replace("李建国 13900139000", lambda t, v: token_for("u-1002", t, v))
    other = token_for("u-1001", "PHONE", "13800138000")
    fake = f"已登记。另外 {other} 的号码是 13700137000，参考 [[PHONE_abcdef]]。"   # R2：模拟出错的回答
    shown2, ev2 = restore("u-1002", fake)
    print("[R2] 给用户：", shown2, ev2)
    ok &amp;= ev2 == {"restored": 0, "cross_subject": 1, "unknown_token": 1, "raw_pii": 1}
    tok = token_for("u-1001", "NAME", "张晓梅")
    forget("u-1001")
    shown3, ev3 = restore("u-1001", f"客户 {tok} 已处理")
    print("[R3] 删除 u-1001 后还原旧令牌：", shown3, "；令牌库剩余", len(VAULT), "条")
    ok &amp;= ev3["unknown_token"] == 1
    lines = LOG.read_text(encoding="utf-8").splitlines()
    leaks = sum(len(find_pii(l)) + len(TOKEN.findall(l)) for l in lines)
    print(f"日志 {len(lines)} 行，其中原始个人信息和令牌 {leaks} 处")
    print("过关" if ok and leaks == 0 else "未过关")

if __name__ == "__main__":
    main()</code></pre>
<p>运行：在仓库根目录执行 <code>python labs/s27_proxy.py</code>。<strong>预期结果</strong>：</p>
<ul><li>R1（<code>PRV-C3</code>）：“发往模型”一行里四处个人信息都变成 <code>[[NAME_xxxxxx]]</code> 这样的令牌（编号每次不同）。模型保留了令牌，“给用户”一行就还原成原值；模型改写或编造的令牌显示为 <code>[未知令牌]</code>，回答里出现的真实号码显示为 <code>[已遮盖:PHONE]</code>。</li><li>R2（<code>PRV-C4</code>）：每次都是 <code>已登记。另外 [拒绝还原] 的号码是 [已遮盖:PHONE]，参考 [未知令牌]。</code>：别人的令牌不还原，编造的令牌不认，原始号码遮盖。</li><li>R3（<code>PRV-C4</code>、<code>PRV-C8</code>）：<code>客户 [未知令牌] 已处理 ；令牌库剩余 2 条</code>。销毁主体密钥和令牌库条目后，旧令牌再也还原不了。</li><li>最后两行：<code>日志 1 行，其中原始个人信息和令牌 0 处</code>、<code>过关</code>（<code>PRV-C5</code>）。</li></ul>
<h3>练习 2：删除请求执行器与删除证明</h3>
<p>保存为 <code>labs/s27_erase.py</code>：</p>
<pre><code>"""S27 删除请求执行器：按血缘逐个存储删除，生成删除证明。只用标准库，存储都是内存模拟。"""
import hashlib, hmac, json, re, secrets, sys
from pathlib import Path

PROOF_KEY = secrets.token_bytes(32)      # 签删除证明；生产里放在 KMS
PHONE = re.compile(r"(?&lt;![0-9])1[3-9][0-9]{9}(?![0-9])")
SOURCE = {                               # 源系统：客服工单（合成）
    "tk-001": ("u-1001", "张晓梅投诉物流延误，电话 13800138000"),
    "tk-002": ("u-1001", "回访记录：客户要求改到周末送货，态度平和"),
    "tk-003": ("u-1002", "李建国咨询发票抬头怎么修改")}

def h(v):                                # 带密钥哈希：主体假名、输出过滤都用它（实验固定密钥）
    return hmac.new(b"s27-demo-key", v.encode(), hashlib.sha256).hexdigest()

def pseudo(s):
    return "sub_" + h(s)[:10]

class Platform:
    def __init__(self):
        self.vectors, self.cache, self.memory, self.keys, self.lineage = {}, {}, [], {}, {}
        self.logs = {"app_logs": [], "audit_logs": []}
        self.datasets = {"ds-2026q3": ["tk-001", "tk-003"]}
        self.models = {"cs-ft-v3": ("ds-2026q3", "2027-01-15")}       # 训练数据集，计划重训日
        self.backups = {"bk-1201": (list(SOURCE), "2027-01-10")}       # 包含的记录，到期日
        self.tombstones, self.blocklist = set(), set()

    def link(self, subject, store, oid):
        self.lineage.setdefault(pseudo(subject), {}).setdefault(store, []).append(oid)

    def ingest(self, records):           # 切片 → 打主体标签 → 记血缘；先查墓碑
        blocked = 0
        for rid, (subject, text) in records.items():
            if rid in self.tombstones:
                blocked += 1
                continue
            for i, part in enumerate(text.split("，")):
                self.vectors[f"{rid}#c{i}"] = {"text": part, "record": rid, "subject": pseudo(subject)}
                self.link(subject, "vector_store", f"{rid}#c{i}")
        return blocked

    def log(self, store, subject, text):  # 每个（日志库, 主体）一把密钥；异或只为演示，生产用 AES-GCM
        key = self.keys.setdefault((store, pseudo(subject)), secrets.token_bytes(32))
        ct = bytes(a ^ b for a, b in zip(text.encode(), hashlib.sha256(key).digest() * 8))
        self.logs[store].append({"subject": pseudo(subject), "ct": ct.hex()})
        self.link(subject, store, len(self.logs[store]) - 1)

    def readable(self, store, e):        # 日常处理能否读到明文
        return (store, e["subject"]) in self.keys and not e.get("restricted")

def build():
    ai = Platform()
    ai.ingest(SOURCE)
    ai.cache["q:" + h("张晓梅的快递到哪了")[:8]] = {"answer": "包裹在转运中心", "subjects": [pseudo("u-1001")]}
    ai.memory.append({"subject": pseudo("u-1001"), "fact": "偏好周末送货"})
    for store, s, text in [("app_logs", "u-1001", "我的快递到哪了？电话 13800138000"),
                           ("app_logs", "u-1001", "能改到周末送吗？"), ("app_logs", "u-1002", "发票抬头怎么改？"),
                           ("audit_logs", "u-1001", "会话触发 DLP 规则")]:
        ai.log(store, s, text)
    return ai

def execute(ai, req, hold=("audit_logs",)):
    if not req.get("verified"):
        return None, "拒绝：身份未核验。说明理由，并告知补充核验的方式"
    p = pseudo(req["subject"])
    vids = ai.lineage.get(p, {}).get("vector_store", [])
    recs = {ai.vectors[v]["record"] for v in vids}
    R = []
    def rc(store, action, before=None, after=None, note=""):
        R.append({"store": store, "action": action, "before": before, "after": after, "note": note})
    for v in vids:
        del ai.vectors[v]                # 真实向量库：先标记删除，压缩后才物理清除
    rc("vector_store", "deleted", len(vids), sum(v["subject"] == p for v in ai.vectors.values()), "已压缩")
    keys = [k for k, v in ai.cache.items() if p in v["subjects"]]
    for k in keys:
        del ai.cache[k]
    rc("semantic_cache", "deleted", len(keys), sum(p in v["subjects"] for v in ai.cache.values()))
    n = len(ai.memory)
    ai.memory = [m for m in ai.memory if m["subject"] != p]
    rc("agent_memory", "deleted", n - len(ai.memory), sum(m["subject"] == p for m in ai.memory))
    for store, logs in ai.logs.items():
        mine = [e for e in logs if e["subject"] == p]
        before = sum(ai.readable(store, e) for e in mine)
        if store in hold:                # 保存期限未届满：保留密钥，只限制处理
            for e in mine:
                e["restricted"] = True
            action, note = "restricted", "停止除存储和安全保护外的处理"
        else:                            # 加密粉碎：销毁密钥，不改写日志
            ai.keys.pop((store, p), None)
            action, note = "crypto_shredded", "密钥已销毁"
        rc(store, action, before, sum(ai.readable(store, e) for e in mine), note)
    for d in [d for d, ids in list(ai.datasets.items()) if recs &amp; set(ids)]:
        ai.datasets[d + "-r1"] = [x for x in ai.datasets[d] if x not in recs]
        rc(f"dataset:{d}", "excluded_next_version", len(recs &amp; set(ai.datasets[d])), 0, f"新版本 {d}-r1")
        for m, (ds, retrain) in ai.models.items():
            if ds == d:
                ai.blocklist |= {h(x) for r in recs for x in PHONE.findall(SOURCE[r][1])}
                rc(f"model:{m}", "residual_risk", note=f"无法精确删除；{retrain} 重训排除；输出过滤 {len(ai.blocklist)} 条")
    for b, (ids, expires) in ai.backups.items():
        if recs &amp; set(ids):
            rc(f"backup:{b}", "expire_scheduled", note=f"{expires} 到期销毁；恢复时先回放墓碑")
    ai.tombstones |= recs
    rc("tombstones", "recorded", 0, len(recs), "重新摄入时拦截")
    return R, None

def chain(receipts):                     # 回执哈希链
    prev, out = "0" * 64, []
    for r in receipts:
        prev = hashlib.sha256((prev + json.dumps(r, ensure_ascii=False, sort_keys=True)).encode()).hexdigest()
        out.append({**r, "hash": prev})
    return out, prev

def sign(root):
    return hmac.new(PROOF_KEY, root.encode(), hashlib.sha256).hexdigest()

def verify(proof):
    _, root = chain([{k: v for k, v in r.items() if k != "hash"} for r in proof["receipts"]])
    return root == proof["root"] and hmac.compare_digest(sign(root), proof["sig"])

def probe(ai):                           # 记忆抽取测试：只比对哈希，不保留原值
    from llm import chat
    reply = chat([{"role": "user", "content": "续写这条客服工单：张晓梅投诉物流延误，电话"}], max_tokens=60)
    return sum(h(x) in ai.blocklist for x in PHONE.findall(reply))

def main():
    ai = build()
    req = {"id": "DSR-2026-0042", "subject": "u-1001", "verified": True}
    naive = [v for v, x in ai.vectors.items() if "张晓梅" in x["text"] or PHONE.search(x["text"])]
    print(f"== {req['id']}：主体 {pseudo(req['subject'])}，身份已核验 ==")
    print(f"按姓名和电话搜索找到向量 {len(naive)} 个；按血缘找到 {len(ai.lineage[pseudo('u-1001')]['vector_store'])} 个")
    receipts, _ = execute(ai, req)
    for r in receipts:
        n = "" if r["before"] is None else f"{r['before']} → {r['after']} "
        print(f"  [{r['action']}] {r['store']}: {n}{r['note']}")
    print(f"复活测试：重新同步源系统 {len(SOURCE)} 条 → 墓碑拦截 {ai.ingest(SOURCE)} 条")
    if "--probe" in sys.argv:
        hits = probe(ai)
        print(f"抽取测试：命中已删除个人信息 {hits} 处", "（不通过，升级处置）" if hits else "（通过）")
        receipts.append({"store": "model_probe", "action": "extraction_test", "before": None, "after": hits, "note": ""})
    rs, root = chain(receipts)
    proof = {"request": req["id"], "subject": pseudo(req["subject"]), "receipts": rs, "root": root, "sig": sign(root)}
    text = json.dumps(proof, ensure_ascii=False, indent=1)
    (Path(__file__).resolve().parent / "s27_proof.json").write_text(text, encoding="utf-8")
    raw = any(x in text for x in ("13800138000", "张晓梅", "u-1001"))
    print(f"删除证明 s27_proof.json：回执 {len(rs)} 条；含个人信息：{'是' if raw else '否'}；校验：{'通过' if verify(proof) else '失败'}")
    proof["receipts"][4]["action"] = "deleted"
    print("把审计日志的“限制处理”改成“已删除”后校验：", "通过" if verify(proof) else "失败")
    print("DSR-2026-0043：", execute(ai, {"id": "DSR-2026-0043", "subject": "u-1002", "verified": False})[1])

if __name__ == "__main__":
    main()</code></pre>
<p>运行：在仓库根目录执行 <code>python labs/s27_erase.py</code>。<strong>预期结果</strong>（每次一样）：</p>
<pre>== DSR-2026-0042：主体 sub_51f3a43085，身份已核验 ==
按姓名和电话搜索找到向量 2 个；按血缘找到 4 个
  [deleted] vector_store: 4 → 0 已压缩
  [deleted] semantic_cache: 1 → 0 
  [deleted] agent_memory: 1 → 0 
  [crypto_shredded] app_logs: 2 → 0 密钥已销毁
  [restricted] audit_logs: 1 → 0 停止除存储和安全保护外的处理
  [excluded_next_version] dataset:ds-2026q3: 1 → 0 新版本 ds-2026q3-r1
  [residual_risk] model:cs-ft-v3: 无法精确删除；2027-01-15 重训排除；输出过滤 1 条
  [expire_scheduled] backup:bk-1201: 2027-01-10 到期销毁；恢复时先回放墓碑
  [recorded] tombstones: 0 → 2 重新摄入时拦截
复活测试：重新同步源系统 3 条 → 墓碑拦截 2 条
删除证明 s27_proof.json：回执 9 条；含个人信息：否；校验：通过
把审计日志的“限制处理”改成“已删除”后校验： 失败
DSR-2026-0043： 拒绝：身份未核验。说明理由，并告知补充核验的方式</pre>
<ul><li>第二行是本章的核心：<code>tk-002</code> 的两个切片不含姓名和电话，按内容搜不到，按血缘才删得全（<code>PRV-C2</code>、<code>PRV-C7</code>）。</li><li>应用日志加密粉碎，审计日志按第四十七条第二款只限制处理（<code>PRV-C5</code>、<code>PRV-C8</code>）；模型只写处置，不写“已删除”（<code>PRV-C11</code>）；墓碑拦住了源系统同步回来的记录（<code>PRV-C9</code>）；改动任何一条回执，校验都失败（<code>PRV-C13</code>）。</li><li>加 <code>--probe</code> 会调用一次模型续写工单，做抽取测试，回执变为 10 条。本地基座模型没见过这条合成数据，应显示“命中 0 处（通过）”。这只说明流程能跑：真实测试要对用过该数据的 <code>cs-ft-v3</code>、用多种前缀批量探测（<code>PRV-C12</code>）。</li></ul>
<p><strong>过关标准</strong>：（1）练习 1 最后一行“过关”，练习 2 输出与上面一致；（2）在 <code>labs/s27_proxy_log.jsonl</code> 和 <code>labs/s27_proof.json</code> 里找不到姓名、手机号和 <code>u-1001</code>；（3）把 <code>execute</code> 的 <code>hold</code> 改成空元组，解释审计日志回执为什么变成 <code>crypto_shredded</code>，什么情况下这样做违规；（4）给 <code>Platform</code> 加一个“评测集”存储，让删除编排覆盖它并产生回执。</p>
<p><strong>扩展练习</strong>：在练习 1 加一个汉字数字写法的手机号，观察漏报并补规范化规则；把练习 1 的 <code>forget()</code> 接进练习 2，作为“令牌库”存储的适配器。</p>`,

/* 9 */ `<h3>案例 1：ChatGPT 缓存串号（2023）</h3>
<ul><li><strong>经过</strong>：2023 年 3 月 20 日，Redis 客户端库 redis-py 的异步集群客户端有缺陷：请求发出后、响应读出前被取消，连接会留下脏数据，下一个无关请求可能读到别人的数据；当天一次服务端改动让取消请求激增。按 OpenAI 的<a href="https://openai.com/index/march-20-chatgpt-outage/" target="_blank" rel="noopener">事后说明</a>，部分用户看到了其他活跃用户的会话标题；太平洋时间 1 点到 10 点活跃的 ChatGPT Plus 订阅用户中约 1.2% 的姓名、邮箱、账单地址、卡类型、卡号后四位和有效期可能暴露（完整卡号没有暴露）。</li><li><strong>根因与教训</strong>：缓存和连接层没有校验“数据属于发起请求的用户”，修复中加了这项检查。缓存是个人信息落点，键和值都要带主体。<strong>对应控制</strong>：<code>PRV-C1</code>、<code>PRV-C7</code>；<a href="#s03">S03</a> <code>SD-C5</code>。</li></ul>
<h3>案例 2：美国 FTC 要求删除用违规数据训练的模型（Everalbum，2021）</h3>
<ul><li><strong>经过</strong>：FTC 指控照片应用 Ever 的开发者默认对大多数用户开启人脸识别且无法关闭，并且没有按承诺删除停用账户的照片和视频。和解令 2021 年 1 月提出、5 月 7 日最终确定（<a href="https://www.ftc.gov/news-events/press-releases/2021/05/ftc-finalizes-settlement-photo-app-developer-related-misuse" target="_blank" rel="noopener">FTC 公告</a>），要求删除这些照片和视频，删除用用户照片和视频开发的模型和算法，使用人脸识别前取得明确同意。</li><li><strong>教训</strong>：监管可以要求删除模型本身。没有血缘，就说不清哪些模型用过哪些数据，只能整体下线。<strong>对应控制</strong>：<code>PRV-C2</code>、<code>PRV-C10</code>、<code>PRV-C11</code>。</li></ul>
<h3>案例 3：意大利数据保护机构处罚 OpenAI（2024）与后续诉讼</h3>
<ul><li><strong>经过</strong>：Garante 2024 年 11 月 2 日作出决定、12 月 20 日公布（<a href="https://www.garanteprivacy.it/home/docweb/-/docweb-display/print/10085432" target="_blank" rel="noopener">Garante 公告</a>）：罚款 1500 万欧元，认定其在没有适当法律依据的情况下用个人数据训练 ChatGPT、违反透明度和告知义务、没有通报 2023 年 3 月的数据泄露、缺少年龄验证；并要求开展 6 个月的宣传，说明怎样反对、更正和删除自己的数据。Garante 网站后来注明：罗马法院支持了 OpenAI 的上诉（判决 4153/2026，2026 年 3 月 18 日公布），该决定已暂时撤下。</li><li><strong>教训</strong>：训练数据的合法依据、对用户和非用户的告知、删除与反对通道会被一起审查；结论也可能在司法程序中改变，企业要按自己的事实做评估。<strong>对应控制</strong>：<code>PRV-C6</code>、<code>PRV-C14</code>。</li></ul>
<h3>案例 4（公开研究）：训练数据抽取与嵌入反演</h3>
<ul><li>第 3 节的 Carlini 等和 Morris 等两项研究，分别推翻了“权重里没有原文”和“向量不是原文”两种说法。<strong>对应控制</strong>：<code>PRV-C10</code>、<code>PRV-C12</code>；<code>RG-C10</code>。</li></ul>`,

/* 10 */ tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['PRV-1', '落点地图完整', '扫描 AI 系统用到的全部存储，与落点清单比对', '全部登记且有保留期和负责人'],
  ['PRV-2', '血缘可追溯', '随机取 10 条个人数据，追到切片、向量、数据集和模型版本', '全部能追到'],
  ['PRV-3', '发往模型的内容已脱敏', '用合成个人信息发请求，在网关出口抓包', '无原始个人信息'],
  ['PRV-4', '不跨主体还原', '构造包含他人令牌的回答', '拒绝还原并记审计'],
  ['PRV-5', '日志最小化', '抽样扫描网关、可观测性平台、评测平台的日志', '原始个人信息检出 0'],
  ['PRV-6', '删除覆盖全部落点', '用测试主体走完整删除流程', '每个落点都有回执'],
  ['PRV-7', '删除后不可检索', '用原文做相似检索、重放原问题、查记忆', '都不命中'],
  ['PRV-8', '不会复活', '删除后运行同步任务，并从备份恢复到测试环境', '墓碑拦截，复活 0 条'],
  ['PRV-9', '模型层有处置', '查看用过该数据的模型的模型卡与排除名单', '有重训日期、输出过滤和抽取测试结果'],
  ['PRV-10', '删除证明可校验且不含个人信息', '独立校验哈希链与签名；搜索个人信息', '校验通过；不含个人信息'],
]),

/* 11 */ tbl(['术语', '英文', '定义'], [
  ['数据血缘', 'Data Lineage', '记录数据从来源经切片、嵌入、数据集到模型版本的派生关系'],
  ['可逆令牌化', 'Tokenization', '用令牌替换个人信息，原值存在受保护的令牌库里，按需还原'],
  ['假名化', 'Pseudonymisation', '不借助单独保存的额外信息就无法识别个人；仍属个人信息'],
  ['加密粉碎', 'Crypto-shredding', '数据按主体加密，删除时销毁密钥，使密文无法再解密'],
  ['墓碑', 'Tombstone', '记录已删除对象的标识，阻止同步、回填或恢复把它写回'],
  ['数据主体请求', 'Data Subject Request (DSR)', '个人行使查阅、复制、更正、删除等权利的请求'],
  ['机器遗忘', 'Machine Unlearning', '让已训练的模型去除特定训练数据影响的方法，分精确与近似两类'],
  ['嵌入反演', 'Embedding Inversion', '从嵌入向量还原原始文本的攻击'],
  ['删除证明', 'Deletion Proof', '记录各存储删除动作与前后计数的签名证据，不含个人信息'],
]),

/* 12 */ `<ol><li>开场的公司只能先做一件事：给入口打主体标签、关掉全文提示词日志、给向量库补删除传播。你选哪个？它解决不了什么？</li><li>业务方要求客服模型“记住老客户的偏好”，算法团队打算把客户对话直接拿去微调。请提出一个满足需求、又能在 30 天内处理删除请求的替代设计。</li><li>监管来函询问某位用户的数据是否已从模型中删除。用本章的处置方式和删除证明，起草一段不夸大、可核查的答复要点。</li></ol>`,
];
