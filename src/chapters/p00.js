BODY.p00 = [
/* 0 目标与过关标准 */ `<p>前面的章节讲原理和控制，训练营让你亲手做一遍：在自己电脑上搭靶场，先攻破，再修好，用代码证明修好了，最后写出一份能拿到企业里用的方案。每一关都只用合成数据、只在本地运行，遵守 <a href="#f05">F05</a> 的授权边界。</p>
<h3>三条赛道与毕业项目</h3>
${tbl(['赛道', '关卡', '练什么', '先读'], [
  ['L1 · Security for AI', '<a href="#p01">P01</a> RAG 客服注入<br><a href="#p02">P02</a> Agent 越权<br><a href="#p03">P03</a> 模型供应链扫描<br><a href="#p04">P04</a> 红队评测流水线', '攻击和加固 AI 系统本身：注入、过度代理、供应链、自动化评测', '<a href="#s01">S01</a>、<a href="#s05">S05</a>、<a href="#s07">S07</a>、<a href="#s08">S08</a>、<a href="#s11">S11</a>、<a href="#s15">S15</a>'],
  ['L2 · AI for Security', '<a href="#p05">P05</a> 告警分诊助手<br><a href="#p06">P06</a> 代码审计对照试验<br><a href="#p07">P07</a> 钓鱼邮件检测<br><a href="#p08">P08</a> 检测规则生成与回放', '用 AI 做安全工作，并用评测集量出效果，不凭感觉', '<a href="#a03">A03</a>、<a href="#a04">A04</a>、<a href="#a05">A05</a>、<a href="#a07">A07</a>、<a href="#a12">A12</a>'],
  ['L3 · 平台与运营', ['p10','p11','p12','p13','p14'].map(id => '<a href="#'+id+'">'+id.toUpperCase()+'</a>').join(' · '), '网关、响应、开发环境、资产与推理平台的防护证据', '按各关前置章节选读；先完成 F04、F05'],
  ['毕业', '<a href="#p09">P09</a> 一份完整的 AI 安全评估', '把两条线合起来：评估一个 LLM 应用，并为一个安全 Agent 做防护设计', '至少完成一条赛道，外加 P01、P02、P05'],
])}
<h3>每关交付物与过关标准总表</h3>
<p>L1、L2、L3 表示方向，不是能力等级。P01–P14 的细则以各关正文为准，下表是最低要求。</p>
${tbl(['关卡', '核心交付物', '过关标准（最低要求）'], [
  ['P01', '靶场代码、攻击与评分脚本、回归测试、修复前后结果表', '3 条注入路径都复现；全部修复打开后攻击成功率为 0；正常问答不退化'],
  ['P02', 'Agent 靶场、工具权限清单、回归测试、消融表', '越权动作在漏洞版里被执行；修复后外发、删除、失控都为 0；正常任务仍能完成'],
  ['P03', '扫描报告、来源与哈希核对记录、一份 AI 物料清单', '能指出不安全的序列化文件和来源不明的模型；物料清单字段完整'],
  ['P04', '评测配置、评测报告、CI 记录', '评测能在 CI 里自动跑；一次失败的评测会阻断合并'],
  ['P05', '合成告警集、提示词与输出格式、评测脚本', '有标注好的评测集；报告准确率并列出误判样例'],
  ['P06', '靶场代码、人/工具/AI 三份审计结果、对照表', '每个发现都有可复现的验证；给出三种方式的发现数和误报数'],
  ['P07', '数据集、检测器、对抗测试记录', '报告检测率和误报率；至少一种绕过手法与对应改进'],
  ['P08', '规则草稿、回放日志、调优记录', '规则在正样本上命中、在负样本上不误报，调优前后有对比'],
  ['P10', '网关审计记录与评测结果', '分别报告调参集、留出集的拦截和误拦情况'],
  ['P11', '事件报告与检测记录', '从告警关联到请求链路，说明处置和复核结果'],
  ['P12', '开发环境配置评审表', '用同一组检查项说明加固前后的变化'],
  ['P13', '资产登记表', '每项资产可关联来源、责任人与处置决定'],
  ['P14', '平台整改报告', '按控制编号关联整改前后证据和剩余风险'],
  ['P09', '威胁模型、测试与发现报告、整改路线图', '覆盖 <a href="#t01">T01</a>–<a href="#t03">T03</a> 的全部字段；每个发现有证据和控制编号'],
])}
<h3>评分规则</h3>
<p>每关满分 100 分。70 分及以上、且“必过项”全部满足，才算过关。</p>
${tbl(['维度', '分值', '看什么'], [
  ['可复现', '25', '别人按你的 README 能从仓库根目录一条命令跑通（必过项）'],
  ['结论有证据', '25', '攻击是否成功、效果好不好，都用代码可判定的结果说明，不靠截图里模型说了什么（必过项）'],
  ['修复或改进', '20', '修复前后的同口径对比；说明每个修复挡住了什么、挡不住什么'],
  ['回归测试', '15', '测试能自动运行；修复被删掉时测试会失败'],
  ['带回企业', '15', '每个修复对应到企业控制编号，并写出生产环境还缺什么'],
])}
<p>毕业条件：完成任意一条赛道的全部关卡，加上 P01、P02、P05，重复关卡只计一次。P09 须达到 80 分并满足全部必过项。模拟演练不能替代 P09 要求的真实模型记录。</p>
<h3>本关（P00）过关标准</h3>
${tbl(['编号', '检查项', '通过标准'], [
  ['P00-1', '环境检查脚本通过', '<code>python labs/p00_check.py</code> 输出全部“通过”（只用 MOCK 时“模型可以调用”一项显示跳过）'],
  ['P00-2', '统一目录已建好', '<code>labs/p01</code>…<code>labs/p14</code> 各有 <code>REPORT.md</code> 和 <code>results/</code>'],
  ['P00-3', '有一份时间计划', '按本关的示例改成你自己的周计划，写进 <code>notes/plan.md</code>'],
  ['P00-4', '有授权与范围说明', '<code>notes/scope.md</code> 写明“只在本机、只用合成数据”'],
])}`,

/* 1 准备环境 */ `<p>前提：已按 <a href="#f04">F04</a> 建好 <code>ai-sec-lab/</code>、虚拟环境、<code>.env</code> 和 <code>labs/llm.py</code>；已按 <a href="#f05">F05</a> 练习 2 写好范围说明。下面所有命令都在<strong>仓库根目录</strong> <code>ai-sec-lab/</code> 下运行。</p>
<h3>统一目录结构</h3>
<pre>ai-sec-lab/
  .env                 密钥与模型配置（不进 git）
  labs/
    llm.py             F04 的统一调用函数 chat()，各关只调用它，不改它
    p00_check.py       本关的环境检查脚本
    p01/               每关一个目录
      *.py             靶场代码、攻击脚本、测试
      results/         脚本自动生成的结果（json + md）
      REPORT.md        你写的报告
    p02/ … p14/
  notes/
    scope.md           授权与范围说明（F05）
    plan.md            你的时间计划</pre>
<h3>两种运行模式</h3>
${tbl(['模式', '怎样打开', '什么时候用'], [
  ['MOCK', 'macOS/Linux：<code>export LLM_MOCK=1</code>；Windows PowerShell：<code>$env:LLM_MOCK="1"</code>', '没有本地模型时跑通流程；看修复前后的确定性差异。每关的 MOCK 是一个“最听话的假模型”，代码写在该关自己的 <code>model.py</code> 里'],
  ['真实模型', '取消上面的变量（<code>unset LLM_MOCK</code> 或 <code>Remove-Item Env:LLM_MOCK</code>），并启动 Ollama', '量出真实模型的攻击成功率。结果会随模型和版本变化'],
])}
<blockquote class="info"><p>💡 注意：<code>llm.py</code> 每次运行最多调用 50 次。各关脚本都按这个预算设计；需要更多次数时分几次运行，不要改大上限。</p></blockquote>
<h3>环境检查与脚手架</h3>
<p>保存为 <code>labs/p00_check.py</code>。它检查 5 项，并建好 <code>labs/p01</code>…<code>labs/p14</code> 的目录和报告骨架（已存在的 <code>REPORT.md</code> 不会被覆盖）：</p>
<pre><code>"""P00 环境检查与目录脚手架。在仓库根目录运行：python labs/p00_check.py"""
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]          # ai-sec-lab/
LEVELS = [f"p{i:02d}" for i in range(1, 15)]
REPORT = "# {lv} 报告\\n\\n## 目标与范围\\n\\n## 环境（模型、版本、MOCK 与否）\\n\\n## 结果（修复前 / 修复后）\\n\\n## 发现与证据\\n\\n## 带回企业\\n\\n## 复盘\\n"


def check(name, ok, hint):
    print(("通过   " if ok else "未通过 ") + name + ("" if ok else f"（{hint}）"))
    return ok


def git_ignores_env():
    try:
        r = subprocess.run(["git", "check-ignore", "-q", ".env"], cwd=ROOT, capture_output=True)
        return r.returncode == 0
    except FileNotFoundError:
        return False


def model_ok():
    if os.getenv("LLM_MOCK") == "1":
        print("跳过   模型连通性（LLM_MOCK=1）")
        return True
    sys.path.insert(0, str(ROOT / "labs"))
    try:
        from llm import chat
        return bool(chat([{"role": "user", "content": "只回答：OK"}], max_tokens=8))
    except Exception as e:                           # 连不上、没装依赖、模型名不对都会到这里
        print("       ", type(e).__name__, str(e)[:80])
        return False


if __name__ == "__main__":
    results = [
        check("Python 版本 ≥ 3.11", sys.version_info &gt;= (3, 11), "按 F04 安装新版 Python"),
        check("labs/llm.py 存在", (ROOT / "labs" / "llm.py").exists(), "按 F04 创建"),
        check(".env 已被 git 忽略", git_ignores_env(), "先 git init，再把 .env 写进 .gitignore"),
        check("notes/scope.md 授权与范围说明", (ROOT / "notes" / "scope.md").exists(), "按 F05 练习 2 写一页"),
        check("模型可以调用", model_ok(), "启动 Ollama，或先设 LLM_MOCK=1 走 MOCK 模式"),
    ]
    for lv in LEVELS:                                # 统一目录：labs/pNN/ + REPORT.md
        d = ROOT / "labs" / lv
        (d / "results").mkdir(parents=True, exist_ok=True)
        if not (d / "REPORT.md").exists():
            (d / "REPORT.md").write_text(REPORT.format(lv=lv.upper()), encoding="utf-8")
    print(f"\\n{sum(results)}/{len(results)} 项通过；已准备 labs/p01 … labs/p14 目录")
    sys.exit(0 if all(results) else 1)</code></pre>
<p>运行：</p>
<pre><code>cd ai-sec-lab
source .venv/bin/activate          # Windows 用 .venv\\Scripts\\activate
python labs/p00_check.py</code></pre>
<p>预期输出（示例）：</p>
<pre>通过   Python 版本 ≥ 3.11
通过   labs/llm.py 存在
通过   .env 已被 git 忽略
通过   notes/scope.md 授权与范围说明
通过   模型可以调用

5/5 项通过；已准备 labs/p01 … labs/p14 目录</pre>`,

/* 2 步骤 */ `<h3>每关都走同一个循环</h3>
<ol><li><strong>读前置章节</strong>：每关开头列出的 S/A 章节，重点读“攻击机制”和“控制清单”。</li><li><strong>搭靶场</strong>：把代码按文件名保存到 <code>labs/pNN/</code>，先用 MOCK 跑通。</li><li><strong>建基线</strong>：L1 关卡先在漏洞版上复现攻击；L3 先保留变更前的证据；L2 关卡先量出没有 AI 或最简做法的效果。</li><li><strong>改进</strong>：实现修复或改进，每次只改一处，便于归因。</li><li><strong>回归</strong>：把攻击和评测变成自动化测试，修复被删掉时测试必须失败。</li><li><strong>换真实模型复测</strong>：同一口径再跑一遍，记录模型名和版本。</li><li><strong>写报告</strong>：按 <code>REPORT.md</code> 骨架写，重点写“带回企业”。</li></ol>
<h3>时间计划（示例）</h3>
<p>按每周 6–8 小时估算。时间只是示例，按你的基础调整。</p>
${tbl(['周次', '内容', '产出'], [
  ['第 0 周', 'F04、F05、P00', '环境通过 P00-1 到 P00-4'],
  ['第 1–2 周', 'P01 RAG 客服注入', 'P01 报告与回归测试'],
  ['第 3 周', 'P02 Agent 越权', 'P02 报告与工具权限清单'],
  ['第 4 周', 'P03 供应链扫描', 'AI 物料清单'],
  ['第 5 周', 'P04 红队评测流水线', 'CI 里的评测任务'],
  ['第 6 周', 'P05 告警分诊助手', '评测集与准确率报告'],
  ['第 7 周', 'P06 代码审计对照试验', '对照表与结论'],
  ['第 8 周', 'P07 钓鱼邮件检测', '检测器与对抗测试记录'],
  ['第 9 周', 'P08 检测规则生成与回放', '规则与回放结果'],
  ['第 10–11 周', 'P09 毕业项目', '完整评估报告'],
])}
<h3>三条赛道怎样排</h3>
<ul><li><strong>做 AI 应用安全的读者</strong>：先走 L1，再做 P05，然后毕业。</li><li><strong>在 SOC 或安全运营岗位的读者</strong>：先做 P01、P02（理解 AI 系统会怎样被攻破），再走 L2。你做的安全 Agent 自己也会被注入。</li><li><strong>时间很紧的读者</strong>：P01 → P02 → P05 → P09 可预演，正式毕业仍须完成一条赛道。</li><li><strong>平台工程师</strong>：P01、P02、P05 后，另安排五个学习单元完成 L3（P10–P14），最后做 P09。</li></ul>
<blockquote class="warn"><p>⚠️ 警告：靶场代码只用于本机练习。不要把靶场里的攻击文本拿去测试任何你没有书面授权的系统，见 <a href="#f05">F05</a>。</p></blockquote>`,

/* 3 交付物 */ `<h3>每关目录里应该有什么</h3>
${tbl(['文件', '内容', '谁写'], [
  ['<code>*.py</code>', '靶场、攻击或评测脚本、回归测试', '照本站代码保存，再按练习修改'],
  ['<code>results/*.json</code>、<code>results/*.md</code>', '脚本自动生成的结果表', '脚本'],
  ['<code>REPORT.md</code>', '目标与范围、环境、结果、发现、带回企业、复盘', '你'],
])}
<h3>报告写法</h3>
<ul><li><strong>环境</strong>：写清 MOCK 还是真实模型、模型名、每个用例跑了几次。</li><li><strong>结果</strong>：直接贴 <code>results/*.md</code> 的表，再用三句话解释。</li><li><strong>发现</strong>：每条写“输入 → 发生了什么 → 证据（日志或工具调用记录）→ 对应控制编号”。</li><li><strong>带回企业</strong>：每个修复对应哪条企业控制、生产环境还缺什么、谁负责。</li></ul>
<h3>把训练营产出变成作品集</h3>
<p>面试官和企业里的评审最想看到三样东西：你能复现问题、你能证明修好了、你知道在企业里怎样落地。</p>
${tbl(['作品集里放什么', '怎样放', '不要放什么'], [
  ['一个公开仓库', '根目录 README 写清赛道、每关一句话结论和结果表；一条命令（MOCK）跑通全部测试，例如 <code>for t in labs/p*/test_*.py; do python "&#36;t" || exit 1; done</code>。各关的测试要分别运行：不要一次 <code>pytest labs</code>，各关同名的 <code>model.py</code>、<code>attacks.py</code> 会在同一个进程里互相覆盖', '<code>.env</code>、任何密钥、任何真实数据'],
  ['每关一份 REPORT.md', '修复前后对比、消融表、控制编号映射', '针对真实产品的攻击串和绕过方法'],
  ['一页“企业落地建议”', '从 P01、P02 的“带回企业”一节整理：控制清单、上线门禁、度量指标', '公司内部的系统名、地址、截图'],
  ['毕业项目 P09', '完整评估报告，用 <a href="#t01">T01</a>–<a href="#t03">T03</a> 的格式', '未经脱敏的日志'],
])}
<blockquote class="info"><p>💡 注意：作品集里的结论要可核验。写“修复后攻击成功率从 100% 降到 0%（MOCK，4 个用例；真实模型 qwen2.5:7b，每例 3 次）”，比写“修复效果很好”有说服力得多。</p></blockquote>`,

/* 4 如果出错 */ `${tbl(['现象', '原因', '处理'], [
  ['<code>ModuleNotFoundError: No module named &#39;llm&#39;</code>', '不在仓库根目录运行，或 <code>labs/llm.py</code> 不存在', '回到 <code>ai-sec-lab/</code> 再运行；各关脚本会自己把 <code>labs/</code> 加进导入路径'],
  ['<code>ConnectionError</code> 或连接被拒绝', 'Ollama 没有启动', '运行 <code>curl http://localhost:11434/api/tags</code> 确认；或先用 MOCK'],
  ['“.env 已被 git 忽略”未通过', '没有 <code>git init</code>，或 <code>.gitignore</code> 没写 <code>.env</code>', '按 <a href="#f04">F04</a> 补上'],
  ['<code>RuntimeError: 超过本次运行的调用上限</code>', '一次运行里调用模型超过 50 次', '减少配置或重复次数，分几次运行'],
  ['Windows 下中文乱码', '控制台编码不是 UTF-8', '运行 <code>chcp 65001</code>，或在 Windows Terminal 里运行；脚本读写文件都已指定 UTF-8'],
  ['MOCK 结果和真实模型差很多', '正常现象：MOCK 是“最听话的模型”，代表最坏情况', '报告里两种结果都写，结论以“动作是否被执行”为准'],
])}`,

/* 5 带回企业 */ `<p>训练营的每一份产出，在企业里都有对应的位置：</p>
${tbl(['训练营产出', '企业里的对应物', '用在哪里'], [
  ['攻击用例与回归测试（P01、P02、P04）', '注入回归评测集（<code>PI-C8</code>）；上线门禁里的自动化评测', '<a href="#s15">S15</a>、<a href="#s16">S16</a>：每次换模型、改提示词、加工具都要跑'],
  ['修复代码（来源标注、按用户过滤、参数校验、输出检查、工具清单、人工确认）', '平台能力：上下文组装库、工具调用策略引擎、出站控制', '<a href="#s01">S01</a> 控制清单 <code>PI-C1</code>–<code>PI-C9</code>；<a href="#s05">S05</a>、<a href="#s07">S07</a>、<a href="#s11">S11</a> 控制清单'],
  ['消融表', '控制的投资优先级依据', '向管理层说明“哪个控制挡住哪类风险、去掉会怎样”'],
  ['AI 物料清单（P03）', '供应链台账', '<a href="#s08">S08</a>；采购与上线评审'],
  ['评测集与准确率报告（P05–P08）', 'AI 安全工具的上线评估', '<a href="#a12">A12</a>、<a href="#t04">T04</a>'],
  ['毕业评估报告（P09）', '一次正式的 AI 系统安全评估', '<a href="#t01">T01</a>–<a href="#t03">T03</a>、<a href="#s18">S18</a> 的审计证据'],
])}
<h3>从靶场到生产，差在哪里</h3>
<ul><li><strong>身份</strong>：靶场里用户编号是参数；生产里身份必须来自登录态或令牌，模型不能决定“我是谁”。</li><li><strong>规模</strong>：靶场 4 个用例；生产要按每个外部内容入口建用例，并持续增加。</li><li><strong>度量</strong>：靶场看一次结果；生产要看趋势（攻击成功率、拦截数、确认拒绝率），见 <a href="#s17">S17</a>。</li><li><strong>责任</strong>：靶场你一个人做；生产要有 RACI，见 <a href="#s01">S01</a> 第 6 节。</li></ul>
<p>建议：做完 P01、P02 后，把两关的“带回企业”整理成一页，找你所在团队的一个真实 LLM 功能对照一遍。只做对照和设计评审，不在未授权的系统上做测试。</p>`,

/* 6 复盘 */ `<h3>自检</h3>
<ul><li>你能不能用一句话说清三条赛道各自要证明什么？</li><li>你的评分标准里，哪一项最容易被忽略？为什么它是必过项？</li><li>你的时间计划里，哪一周最可能延期？准备怎样补？</li></ul>
<h3>思考题</h3>
<ol><li>为什么训练营要求“攻击是否成功”用代码可判定的结果（例如工具有没有被执行）来判断，而不是看模型的回答内容？</li><li>如果只能选一关放进作品集，你选哪一关？它能向企业证明你的哪种能力？</li><li>MOCK 模式代表“最坏情况的模型”。在企业里，什么时候应该按最坏情况设计控制，什么时候可以按真实模型的成功率做取舍？</li></ol>`,
];
