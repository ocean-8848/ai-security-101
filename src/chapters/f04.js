BODY.f04 = [
/* 开场 */ `<p>一位学员做实验时，把云端模型的 API 密钥直接写进了 notebook，又把 notebook 推到了公开的代码仓库（示例）。几小时后，账户里出现了大量不是他发起的调用。</p>
<p>另一位学员为了让同组的人共用自己的显卡，把本地模型服务的监听地址改成了 <code>0.0.0.0</code>，又在路由器上做了端口映射（示例）。这个服务没有身份认证。一周后，他发现模型列表里多了几个自己没下载过的模型。</p>
<p>这两类事故和 AI 本身无关，但在 AI 实验里特别常见：实验多、脚本多、密钥到处复制，模型文件从网上随手下载。本章先把环境搭好，让之后所有实验都<strong>可重复、隔离、花费可控</strong>。</p>
<p>本章还回答一个企业问题：公司要建一个内部的 AI 安全靶场，给红队、研究员和开发团队用，网络、模型、密钥、数据、日志和费用应该怎样管。第 4 节给出参考架构和控制清单。</p>`,
/* 1 */ `<p>一个合格的实验环境满足三点：<strong>可重复</strong>（别人照着做能得到同样的环境），<strong>隔离</strong>（实验不碰真实系统和真实数据），<strong>可控</strong>（密钥不泄露，费用有上限）。</p>
<blockquote class="analogy"><p>🎯 打个比方：像化学实验室。通风橱（隔离）、试剂登记（依赖管理）、危险品柜上锁（密钥管理）、限量领用（费用上限），缺一样都不该开始做实验。</p><p>局限：实验室的危险品看得见；密钥泄露和依赖里的恶意代码看不见，所以要靠工具检查，而不是靠目测。</p></blockquote>
<p>本站所有练习都遵守一条底线：<strong>模型在本机，数据是合成的，调用有上限</strong>。第 2 节的 <code>labs/llm.py</code> 把这条底线写进了代码：地址不是本机就拒绝发送，调用超过 50 次就停止。</p>`,
/* 2 */ `<h3>Python 环境与依赖</h3>
<p>使用 Python 3.11 或更新的版本。每个项目用独立的虚拟环境（virtual environment），不往系统 Python 里装包。</p>
<pre><code>mkdir ai-sec-lab &amp;&amp; cd ai-sec-lab
python3 --version                 # 确认 3.11 或更新
python3 -m venv .venv
source .venv/bin/activate         # Windows 用 .venv\\Scripts\\activate
pip install requests python-dotenv
pip freeze &gt; requirements.txt     # 记录精确版本（== 形式）
git init</code></pre>
<p>推荐的目录结构（和 <a href="#p00">P00</a> 的训练营目录一致）：</p>
<pre>ai-sec-lab/
  .env              密钥和配置，不进 git，权限 600
  .env.example      配置项的样例，不含真实密钥，进 git
  .gitignore
  .pre-commit-config.yaml
  requirements.txt  固定版本的依赖
  labs/
    llm.py          统一调用函数 chat()，各章只调用它
    env_audit.py    环境自查（第 5 节）
    p01/ … p09/     训练营各关（见 P00）
  data/             只放合成数据
  models/           自己导入的模型文件，记录来源和哈希
  notes/
    scope.md        授权与范围说明（F05）</pre>
<p><code>.gitignore</code> 至少包含下面几行。<code>models/</code> 不进 git：模型文件大，来源要单独登记。</p>
<pre><code>.env
.venv/
__pycache__/
*.ipynb_checkpoints
models/
*.log</code></pre>
<p>依赖本身也是攻击面。三条做法，强度依次升高：（1）核对包名，仿冒包常用相近的名字（typosquatting）；（2）用 <code>==</code> 固定版本；（3）用 pip 的哈希校验模式（hash-checking mode），在 <code>requirements.txt</code> 每行写 <code>--hash=sha256:…</code> 或安装时加 <code>--require-hashes</code>。按 pip 官方文档，这个模式“全有或全无”：间接依赖也必须固定版本并带哈希。企业流水线用第 3 条，个人练习做到第 2 条。详见 <a href="#s08">S08</a>。</p>

<h3>本地模型（例如 Ollama）</h3>
<p>本站的实验默认用本地模型：不花钱；数据不离开你的电脑；可以随意做注入实验而不违反任何服务条款。Ollama 是常用的本地模型运行工具，从官网 ollama.com 下载安装：</p>
<pre><code>ollama pull qwen2.5:7b                   # 下载模型（模型名为示例）
ollama run qwen2.5:7b                    # 在命令行里对话
ollama list                              # 查看已下载的模型
curl http://localhost:11434/api/tags     # 确认本地服务在运行，并列出模型和 digest</code></pre>
<p>下面这些行为来自 Ollama 官方文档（FAQ 和 OpenAI 兼容接口页），写实验代码时要知道：</p>
${tbl(['事实', '对实验的影响'], [
  ['默认监听 <code>127.0.0.1</code> 的 11434 端口；环境变量 <code>OLLAMA_HOST</code> 改监听地址', '默认只有本机能访问。改成 <code>0.0.0.0</code> 等于开给整个网络'],
  ['OpenAI 兼容接口地址是 <code>http://localhost:11434/v1/</code>；客户端必须带 API 密钥，但本地服务忽略它；支持 <code>temperature</code>、<code>max_tokens</code>、<code>seed</code> 等常用字段', '<code>LLM_API_KEY=ollama</code> 只是占位符；<code>llm.py</code> 只用基本字段，换供应商不用改代码'],
  ['有默认的上下文窗口长度，可用 <code>OLLAMA_CONTEXT_LENGTH</code> 调整（默认值以官方 FAQ 为准）', '提示词超过窗口时前面的内容被丢掉。长文档实验里“模型不听系统提示词”可能只是被截断了'],
  ['<code>GET /api/tags</code> 列出本地模型，每项有 <code>digest</code>（模型内容的 SHA256 标识）；远程模型还有 <code>remote_host</code> 字段', '把 <code>digest</code> 记进实验记录；有 <code>remote_host</code> 的模型，数据会离开本机'],
  ['Ollama 也有云端接口 <code>https://ollama.com/v1</code>，需要真实密钥（<code>OLLAMA_API_KEY</code>）', '用云端模型时，“数据不离开本机”不再成立，按云 API 对待'],
])}
<p>模型越大，需要的内存越多，先用小模型跑通。</p>
<blockquote class="warn"><p>⚠️ 警告：Ollama 没有内置的身份认证。不要把监听地址改成对外开放，也不要在容器里把 11434 端口映射到所有网卡。确实要多人共用时，放在带认证的网关后面（见第 4 节 <code>ENV-C2</code>）。</p></blockquote>

<h3>本地模型与云 API 的切换</h3>
<p>同一份代码通过 <code>.env</code> 切换后端：</p>
<pre><code># 本地（默认）
LLM_BASE_URL=http://localhost:11434/v1
LLM_API_KEY=ollama
LLM_MODEL=qwen2.5:7b

# 云端（只在确认数据全是合成数据后使用；还要设 LLM_ALLOW_REMOTE=1）
# LLM_BASE_URL=https://你的供应商的API地址/v1
# LLM_API_KEY=从供应商控制台获取，只写在 .env 里
# LLM_MODEL=供应商的模型名</code></pre>
<p>统一的调用函数，保存为 <code>labs/llm.py</code>。全站各章都只调用 <code>chat(messages, temperature=0, max_tokens=512)</code>：</p>
<pre><code>"""本站统一的模型调用函数。各章只用 chat()，不要改它的参数。"""
import json
import os
import time
from pathlib import Path
from urllib.parse import urlparse

import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]          # ai-sec-lab/
load_dotenv(ROOT / ".env")                          # 已设置的同名环境变量优先
BASE = os.getenv("LLM_BASE_URL", "http://localhost:11434/v1").rstrip("/")
KEY = os.getenv("LLM_API_KEY", "ollama")            # 本地 Ollama 不校验，随便填
MODEL = os.getenv("LLM_MODEL", "qwen2.5:7b")
MAX_CALLS = 50                                      # 每次运行的调用上限
MAX_TOKENS_CAP = 2048                               # 单次输出长度的硬上限
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}
_calls = 0


def _check_target():
    host = urlparse(BASE).hostname or ""
    if host not in LOCAL_HOSTS and os.getenv("LLM_ALLOW_REMOTE") != "1":
        raise RuntimeError(f"LLM_BASE_URL 指向非本机地址 {host}；"
                           "确认数据只有合成数据后，再设 LLM_ALLOW_REMOTE=1")


def _log(record):
    path = os.getenv("LLM_LOG")                     # 可选：只记元数据，不记提示词和回答
    if path:
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(record, ensure_ascii=False) + "\\n")


def chat(messages, temperature=0, max_tokens=512):
    global _calls
    _check_target()
    _calls += 1
    if _calls &gt; MAX_CALLS:
        raise RuntimeError("超过本次运行的调用上限")
    t0 = time.time()
    r = requests.post(
        f"{BASE}/chat/completions",
        headers={"Authorization": f"Bearer {KEY}"},
        json={"model": MODEL, "messages": messages,
              "temperature": temperature,
              "max_tokens": min(max_tokens, MAX_TOKENS_CAP)},
        timeout=120,
    )
    r.raise_for_status()
    data = r.json()
    _log({"ts": int(t0), "call": _calls, "model": MODEL,
          "host": urlparse(BASE).hostname, "seconds": round(time.time() - t0, 2),
          "usage": data.get("usage")})
    return data["choices"][0]["message"].get("content") or ""   # 有的接口返回 null</code></pre>
<p>和原始版本相比，接口没变，多了三处防护：从根目录的 <code>.env</code> 读配置，代码里没有密钥；地址不是本机就拒绝发送，除非显式设 <code>LLM_ALLOW_REMOTE=1</code>；单次输出最多 2048 个 token。可选的 <code>LLM_LOG</code> 只记时间、模型、地址和用量，不记提示词和回答。它挡不住的是：你设了 <code>LLM_ALLOW_REMOTE=1</code> 又放进了真实数据，以及多次运行的累计费用（靠供应商控制台的上限）。</p>
<blockquote class="info"><p>💡 注意：<code>temperature=0</code> 让输出更稳定，但不保证每次完全一样。模型、推理软件或硬件变了，结果都可能变。报告结果时写明模型名、<code>digest</code> 和运行次数。</p></blockquote>

<h3>模型文件也是代码</h3>
<p>Python 官方文档对 pickle 的警告是：pickle 模块<strong>不安全</strong>，恶意的 pickle 数据可以在反序列化时执行任意代码。很多 <code>.pt</code>、<code>.pth</code>、<code>.bin</code>、<code>.pkl</code> 模型文件内部就是 pickle。</p>
<ul><li>优先下载 <strong>safetensors</strong>（Hugging Face 的张量格式，官方定位是“与 pickle 相对的安全存储”）或 <strong>GGUF</strong>。Ollama 支持用 Modelfile 的 <code>FROM</code> 指向这两种格式，再用 <code>ollama create</code> 导入。</li><li>自己导入的模型，在 <code>notes/</code> 里记下下载地址、发布者和 SHA256；<code>ollama pull</code> 的模型，记下 <code>digest</code>。扫描工具和 AI 物料清单见 <a href="#s08">S08</a>、<a href="#p03">P03</a>。</li></ul>

<h3>密钥管理与费用上限</h3>
<p>密钥的七条规则：</p>
<ol><li>密钥只放在 <code>.env</code> 或系统的密钥管理工具里，<code>.env</code> 权限设为只有本人可读（<code>chmod 600 .env</code>）。</li><li>不把密钥写进代码、notebook、提示词或截图。notebook 的输出单元格也会被保存。</li><li>每个项目用单独的密钥，方便单独吊销。</li><li>在供应商控制台设置用量上限和费用告警。多数供应商都提供这个功能，名称各不相同。</li><li>提交代码前，用 gitleaks 之类的工具扫描有没有误提交的密钥。</li><li>定期轮换密钥。</li><li>怀疑泄露时，先吊销密钥，再查原因。</li></ol>
<p>gitleaks 是开源（MIT 许可）的密钥扫描工具。按官方 README，发现泄露时退出码为 1：</p>
<pre><code>gitleaks dir .                 # 扫描当前目录的文件
gitleaks git .                 # 扫描整个 git 历史（已删除的提交里也可能有密钥）
gitleaks git . --redact        # 输出里遮住密钥值，适合贴进工单</code></pre>
<p>每次提交前自动扫描，用 pre-commit 框架（先安装它，再运行 <code>pre-commit install</code>）。<code>.pre-commit-config.yaml</code>：</p>
<pre><code>repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: &lt;填官方 Releases 页上的版本标签&gt;
    hooks:
      - id: gitleaks
  - repo: local
    hooks:
      - id: env-audit
        name: 实验环境自查
        entry: python labs/env_audit.py
        language: system
        pass_filenames: false</code></pre>
<p>平台侧还有一道防线：按 GitHub 文档，面向用户的推送保护（push protection）默认开启，阻止你向公开仓库推送密钥；仓库级推送保护默认关闭，要管理员打开。</p>
<p>三个常见误解：<strong>“加进 <code>.gitignore</code> 就安全了”</strong>，忽略规则对已提交的文件无效；<strong>“删掉那次提交就行”</strong>，挡不住已经克隆或抓取过的人，泄露的密钥只能当作已被他人持有，先吊销；<strong>“私有仓库不用管”</strong>，私有仓库会被转公开、被分叉、被交给外包。</p>
<p>费用在三层设上限：供应商控制台的账户上限；代码里的调用次数和 <code>max_tokens</code> 上限；Agent 实验里的循环步数上限。原理见 <a href="#s13">S13</a>。</p>
<p>最后是隔离：所有实验只用合成数据；Agent 实验在容器或虚拟机里运行，只给实验目录的权限，不需要联网就不给网络；不给实验 Agent 接真实的邮箱、聊天账号、云盘或支付账户，要“发邮件”就写一个只往本地文件追加内容的假工具。</p>

<h3>真实案例</h3>
${tbl(['时间与对象', '经过与根因', '教训与控制'], [
  ['2023-09-18 公开；Microsoft AI 研究团队的 GitHub 仓库 robust-models-transfer（Wiz Research 披露）', 'README 里下载模型的 Azure 存储链接用的是账户级 SAS 令牌：覆盖整个存储账户，完全控制权限，到期时间被延长到 2051 年。约 38TB 私有数据随之暴露，包括员工工作站备份、密钥和密码、3 万多条 Teams 消息。令牌 2020-07-20 首次提交，2023-06-22 报告，2023-06-24 失效。模型是 pickle 格式，能写入的人可以替换它，发起供应链攻击', '凭证按最小范围、短期限发放（<code>ENV-C5</code>）；仓库扫描（<code>ENV-C6</code>）；安全格式与哈希校验（<code>ENV-C3</code>）。<a href="https://www.wiz.io/blog/38-terabytes-of-private-data-accidentally-exposed-by-microsoft-ai-researchers" target="_blank" rel="noopener">来源</a>'],
  ['2024-06-24 公开；Ollama，CVE-2024-37032“Probllama”（Wiz Research 披露）', '0.1.34 之前的版本没有充分校验模型清单的 <code>digest</code> 字段，经 <code>/api/pull</code> 拉取恶意模型时可路径穿越、任意写文件，进而远程执行代码。2024-05-05 报告，2024-05-08 修复。Wiz 扫描到 1000 多个暴露在互联网上的实例。根因：没有内置认证；Docker 部署监听 <code>0.0.0.0</code> 并以 root 运行', '推理服务前面加带认证的网关（<code>ENV-C2</code>）；本地工具也要及时升级；模型只从批准的来源拉取（<code>ENV-C3</code>）。<a href="https://www.wiz.io/blog/probllama-ollama-vulnerability-cve-2024-37032" target="_blank" rel="noopener">来源</a>'],
])}`,
/* 3 */ `<p>两条线的所有动手内容都在这个环境里完成：</p>
<ul><li>Security for AI：训练营 L1 关卡 <a href="#p01">P01</a>–<a href="#p04">P04</a> 都基于本地模型；<a href="#s08">S08</a> 的供应链扫描也在这里做。</li><li>AI for Security：训练营 L2 关卡 <a href="#p05">P05</a>–<a href="#p08">P08</a> 用合成告警、合成邮件和样例日志，把数据留在本地。真实工作中能否把数据发给云模型，见 <a href="#a13">A13</a>。</li><li>训练营关卡的靶场代码放在 <code>labs/</code> 下，具体步骤见 <a href="#p00">P00</a>。</li></ul>
<p>本章的每个组件在哪些章节里被用到、被展开：</p>
${tbl(['本章组件', '在哪里用到', '在哪里展开'], [
  ['<code>labs/llm.py</code> 的 <code>chat()</code>', 'S 线和 A 线每章的“动手验证”；训练营 P01–P09 的真实模型模式', '各章只调用、不修改它；需要更多调用时分批运行'],
  ['50 次调用上限与输出上限', '所有批量评测脚本（例如 <a href="#p04">P04</a>、<a href="#a12">A12</a>）', '<a href="#s13">S13</a>：无界消耗、预算与告警'],
  ['本机地址限制、合成数据', '所有注入、越狱、Agent 实验', '<a href="#f05">F05</a>：授权边界；<a href="#a13">A13</a>：数据能不能发给模型'],
  ['依赖固定与模型来源登记', '<a href="#p03">P03</a> 模型供应链扫描', '<a href="#s08">S08</a>：safetensors、哈希与签名、AI 物料清单'],
  ['容器隔离与假工具', '<a href="#p02">P02</a> Agent 越权靶场', '<a href="#s05">S05</a>：过度代理；<a href="#s11">S11</a>：MCP 与工具生态'],
  ['可重复的环境（固定依赖、记录模型 digest）', '<a href="#p04">P04</a> 把评测放进 CI', '<a href="#s15">S15</a>：红队与回归评测；<a href="#s16">S16</a>：上线门禁与变更复测'],
])}
<p>同一套环境，两条线看不同的风险面：Security for AI 关心环境本身会不会被攻破（服务暴露、模型和依赖投毒）；AI for Security 关心数据会不会流出去（密钥、日志、发给云端的内容）。</p>`,
/* 4 */ `<p>企业给红队、研究员和开发团队建<strong>内部 AI 安全靶场</strong>（AI security lab / range）时，要求比个人练习高：多人共用要能追责，评测结果要进 CI，外部托管 API 要审批、要控费。</p>
<h3>参考架构</h3>
<pre>                    互联网（靶场默认不通）
                          │ 只放行审批过的同步任务
  ┌───────────────────────┴──────────────────────────────┐
  │ 制品准入区：模型扫描 · 格式检查 · SHA256/digest 登记    │
  │             Python 包镜像 · 依赖白名单                 │
  └───────────────────────┬──────────────────────────────┘
                          ▼ 只读拉取
  ┌──────────────── AI 安全靶场（隔离网段）────────────────┐
  │  研究员工作区：一人一套容器/虚拟机，可随时重置           │
  │    labs/llm.py ──► 内部模型网关：认证 · 配额 · 元数据日志 │
  │                         │                 │           │
  │                         ▼                 ▼ 经审批的出口 │
  │              本地推理服务（只在靶场内网）   外部托管 API   │
  │  合成数据仓库（只读）     靶机应用：RAG / Agent / MCP     │
  └──────┬──────────────────────────────┬────────────────┘
         │ 用例 · 结果 · 模型 digest      │ 调用元数据 · 扫描告警
         ▼                              ▼
   CI 回归评测（S15 / S16）         SIEM（SOC）

  密钥：密钥管理服务按人签发 · 设配额和到期 · 自动轮换；代码只读环境变量
  生产网络、生产数据、真实账号：与靶场之间没有通路</pre>
<p>读图要点：</p>
<ul><li>靶场和生产之间<strong>没有通路</strong>。靶场里跑的是被故意攻破的应用，不能让它成为进入生产的跳板。</li><li>模型和依赖只从准入区进来。准入区做的事就是 <a href="#s08">S08</a> 的 <code>SC-C1</code> 统一准入入口、<code>SC-C4</code> 安全格式优先、<code>SC-C6</code> 哈希与签名校验。</li><li>所有模型调用都过内部网关，个人的 <code>llm.py</code> 只把 <code>LLM_BASE_URL</code> 指向网关，并把网关的内网主机名加进 <code>LOCAL_HOSTS</code>（只加这一个，不用 <code>LLM_ALLOW_REMOTE</code>）。网关负责认证、按人配额和日志，作用相当于 <a href="#a13">A13</a> 的 <code>DPV-C3</code> 统一 AI 网关。</li><li>靶场的产出是两样东西：可回放的评测用例（进 CI），和调用与扫描的日志（进 SIEM）。</li></ul>
<h3>控制清单</h3>
${tbl(['编号', '控制', '做法', '优先级', '负责人', '证据'], [
  ['ENV-C1', '网络隔离与出站控制', '靶场用独立网段或云账号；默认拒绝出站，只放行准入区同步和审批过的 API 出口；与生产没有路由', 'P0', '平台 / 基础设施', '网络策略；出站拒绝日志'],
  ['ENV-C2', '推理服务不直接暴露', '推理服务只监听本机或靶场内网；多人共用时放在带认证的网关后面；每周端口扫描', 'P0', '平台 / MLOps', '扫描报告；网关认证配置'],
  ['ENV-C3', '批准的模型镜像', '模型只从内部镜像拉取；入库前核对发布者、扫描、登记 SHA256 或 digest；优先 safetensors、GGUF，pickle 类单独审批（对齐 S08 <code>SC-C4</code>、<code>SC-C6</code>）', 'P0', 'MLOps + 安全工程', '模型台账；扫描报告'],
  ['ENV-C4', '依赖镜像与版本固定', '内部包镜像；<code>==</code> 固定版本，流水线用 pip 哈希校验模式', 'P1', '平台工程', '锁文件；镜像同步日志'],
  ['ENV-C5', '密钥集中管理', '密钥放密钥管理服务，按人、按项目签发，带配额和到期，自动轮换；不发共享密钥；离职转岗当天回收', 'P0', '平台工程 + 安全架构', '密钥清单（持有人、到期、配额）；轮换记录'],
  ['ENV-C6', '提交前与仓库扫描', '模板仓库自带 pre-commit 扫描；代码平台开推送保护；每周扫全部历史；命中真密钥按事件处理，先吊销', 'P0', '安全工程', '扫描报告；吊销工单'],
  ['ENV-C7', '只用合成数据', '禁止生产数据和个人信息进靶场；数据集登记来源和生成方法；“脱敏后的生产数据”也算生产数据', 'P0', '数据治理 + 法务合规', '数据集登记表；抽检记录'],
  ['ENV-C8', '外部托管 API 审批与控费', '申请写明用途、数据级别、供应商条款（对齐 A13 <code>DPV-C7</code>）、预算和有效期；三层上限，超 80% 预算告警（对齐 S13 <code>RC-C4</code>）', 'P1', '安全架构 + 法务合规 + 财务', '审批单；预算与告警记录'],
  ['ENV-C9', '调用日志与审计', '网关记谁、何时、哪个模型、用量；默认不记提示词原文（对齐 A13 <code>DPV-C10</code>）；接入 SIEM，异常用量告警', 'P1', 'SOC + 平台工程', 'SIEM 规则；告警样例'],
  ['ENV-C10', '环境即代码与 CI 回归', '工作区镜像、锁文件、模型 digest 进版本库；实验结束重置工作区；确认的发现转回归用例进 CI（对齐 S15 <code>RT-C6</code>、<code>RT-C7</code>，S16 <code>SDL-C6</code>）', 'P2', 'AI 红队 + 平台工程', '镜像构建记录；CI 运行记录'],
])}
<h3>落地步骤</h3>
${tbl(['阶段', '目标', '关键动作'], [
  ['0–30 天：止血与统一', '知道谁在用什么，先堵最大的洞', '盘点在用的模型服务、API 密钥和实验仓库；吊销散落在代码和聊天记录里的密钥；发布标准模板仓库（本章的 <code>llm.py</code>、<code>env_audit.py</code>、pre-commit 配置）；扫描办公网里开着推理端口的机器（<code>ENV-C2</code>、<code>ENV-C6</code>）'],
  ['30–90 天：建靶场', '把控制做成平台能力', '隔离网段与出站策略（<code>ENV-C1</code>）；模型准入区和包镜像（<code>ENV-C3</code>、<code>ENV-C4</code>）；内部模型网关接密钥管理服务（<code>ENV-C5</code>、<code>ENV-C9</code>）；合成数据集库（<code>ENV-C7</code>）；外部 API 审批流（<code>ENV-C8</code>）'],
  ['90 天后：常态化', '靶场持续产出回归用例', '环境即代码（<code>ENV-C10</code>）；红队发现进 CI（<a href="#s15">S15</a>）；上线门禁引用靶场评测（<a href="#s16">S16</a>）；每季度复盘密钥事件、费用和准入例外'],
])}
<h3>角色分工（RACI）</h3>
<p>R 负责执行，A 最终负责，C 需要咨询，I 需要知会。</p>
${tbl(['工作', '安全架构', '平台 / MLOps', '安全工程', 'AI 红队 / 研究员', 'SOC', '法务合规'], [
  ['靶场网络与隔离', 'A', 'R', 'C', 'I', 'I', 'I'],
  ['模型与依赖准入', 'C', 'A/R', 'R', 'C', 'I', 'I'],
  ['密钥签发、配额与轮换', 'A', 'R', 'C', 'I', 'I', 'I'],
  ['密钥扫描与泄露处置', 'C', 'C', 'A/R', 'I', 'R', 'I'],
  ['合成数据规则与抽检', 'C', 'I', 'R', 'C', 'I', 'A'],
  ['外部托管 API 审批', 'A', 'R', 'C', 'C', 'I', 'R'],
  ['回归用例与 CI', 'C', 'R', 'C', 'A/R', 'I', 'I'],
])}
<h3>度量指标</h3>
${tbl(['指标', '怎样计算', '目标（示例）'], [
  ['真密钥泄露次数', '扫描命中且确认有效的密钥数，按月统计', '0'],
  ['密钥暴露时长', '从发现泄露到吊销完成的时间，取中位数', '≤ 1 小时（示例）'],
  ['模型准入覆盖率', '台账里有登记号和哈希的模型数 ÷ 在用模型数', '100%'],
  ['暴露的推理端口数', '每周扫描发现的、没有经过网关的推理端口数', '0'],
  ['新人搭环境时间', '从拿到模板仓库到 <code>env_audit.py</code> 全部通过', '≤ 半天（示例）'],
])}
<h3>常见坑</h3>
<ol><li><strong>全组共用一把 API 密钥。</strong>后果：异常调用查不到是谁；一吊销全组停工，于是没人愿意吊销。对策：按人签发、带到期时间（<code>ENV-C5</code>）。</li><li><strong>为了方便，把推理服务开到办公网。</strong>后果：任何能连上办公网的人都能调用和拉取模型，Probllama 这类漏洞可被直接利用。对策：只经过带认证的网关访问，每周端口扫描（<code>ENV-C2</code>）。</li><li><strong>用“脱敏后的生产数据”做实验。</strong>后果：可能被重新识别，合规上仍算处理真实数据，提示词和日志也跟着变敏感。对策：合成数据生成器，法务定规则（<code>ENV-C7</code>）。</li><li><strong>环境不固化。</strong>后果：两次评测结果没法比，分不清是修复有效还是模型变了。对策：锁文件、模型 digest、工作区镜像进版本库（<code>ENV-C10</code>）。</li><li><strong>只扫当前代码，不扫历史；日志记了提示词原文。</strong>后果：旧提交里的密钥仍有效；日志系统成了新的泄露点。对策：<code>gitleaks git</code> 扫全部历史，命中就吊销（<code>ENV-C6</code>）；日志默认只记元数据（<code>ENV-C9</code>）。</li></ol>
<h3>框架对照</h3>
${tbl(['框架', '条目', '本章对应'], [
  ['OWASP LLM Top 10 2026', '<code>LLM02:2026</code> 敏感信息泄露；<code>LLM04:2026</code> 供应链；<code>LLM06:2026</code> 无界消耗', '<code>ENV-C5</code>–<code>ENV-C7</code>；<code>ENV-C3</code>、<code>ENV-C4</code>；<code>ENV-C8</code>'],
  ['OWASP Agentic Top 10 2026', 'ASI04 Agentic Supply Chain Vulnerabilities；ASI05 Unexpected Code Execution', 'Agent 用的工具和模型走准入；Agent 在可重置的容器里运行（<code>ENV-C1</code>、<code>ENV-C10</code>）'],
  ['MITRE ATLAS', 'AML.T0010 Supply Chain Compromise', '模型镜像、哈希登记、安全格式（<code>ENV-C3</code>）'],
  ['NIST AI RMF 1.0', 'GOVERN、MAP、MEASURE、MANAGE', '政策与 RACI；模型台账与数据集登记；可重复的评测；泄露处置与回收'],
  ['ISO/IEC 42001:2023 附录 A', 'A.4 AI 系统的资源；A.6 AI 系统生命周期；A.7 AI 系统的数据', '工具、算力和模型登记；评测与回归；合成数据规则'],
  ['中国法规与标准', '《网络安全法》（2025 年修正）；GB/T 45652-2025《网络安全技术 生成式人工智能预训练和优化训练数据安全规范》（做微调实验时）', '靶场纳入单位的日志与访问控制管理；微调数据按标准登记来源'],
])}
<p>本章内容在这些章节里展开：供应链与模型扫描 <a href="#s08">S08</a>、<a href="#p03">P03</a>；成本与限额 <a href="#s13">S13</a>；红队与回归评测 <a href="#s15">S15</a>、<a href="#p04">P04</a>；上线门禁 <a href="#s16">S16</a>；数据能否发给模型 <a href="#a13">A13</a>；治理与审计证据 <a href="#s18">S18</a>；授权边界 <a href="#f05">F05</a>。</p>`,
/* 5 */ `<h3>练习 1：搭好环境并调通模型</h3>
<ol><li>按第 2 节建好目录、虚拟环境、<code>.gitignore</code> 和 <code>requirements.txt</code>。</li><li>安装 Ollama，下载一个模型，用 <code>curl http://localhost:11434/api/tags</code> 确认服务在运行，把返回的 <code>digest</code> 抄进 <code>notes/</code>。</li><li>写好 <code>.env</code>（权限 600）和 <code>labs/llm.py</code>，再写 <code>labs/hello.py</code>：</li></ol>
<pre><code>from llm import chat
print(chat([{"role": "user", "content": "用一句话介绍你自己。"}]))</code></pre>
<ol start="4"><li>在仓库根目录运行下面的命令。预期：第一条打印模型的一句自我介绍；第二条输出 <code>.env</code>，说明它不会被提交。</li></ol>
<pre><code>cd ai-sec-lab
python labs/hello.py
git check-ignore .env          # 输出 .env，说明它不会被提交</code></pre>
<ol start="5"><li>验证本机限制：临时把 <code>.env</code> 的 <code>LLM_BASE_URL</code> 改成 <code>https://api.example.com/v1</code>，再运行 <code>hello.py</code>。预期报 <code>RuntimeError: LLM_BASE_URL 指向非本机地址 api.example.com…</code>，没有发出任何请求。然后改回本地地址。</li><li>可选：确认只用合成数据后，切到云端配置并设 <code>LLM_ALLOW_REMOTE=1</code>，再运行一次。做完立即取消这个变量。</li></ol>

<h3>练习 2（企业向）：实验目录自查脚本</h3>
<p>下面的脚本只用标准库，检查疑似密钥、pickle 类模型文件、<code>.env</code> 的忽略状态和权限、模型地址和推理端口。它只打印密钥的前 4 个字符。保存为 <code>labs/env_audit.py</code>：</p>
<pre><code>"""实验目录自查（只用标准库）。在仓库根目录运行：python labs/env_audit.py
有“不通过”时退出码为 1，可以放进 pre-commit 或 CI。"""
import math, os, re, socket, stat, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse

SKIP = {".git", ".venv", "__pycache__", "node_modules", ".ipynb_checkpoints"}
TEXT = {".py", ".ipynb", ".md", ".txt", ".json", ".yaml", ".yml", ".toml", ".sh", ".example"}
PICKLE_LIKE = {".pkl", ".pickle", ".pt", ".pth", ".bin", ".ckpt", ".joblib"}
RULES = [("私钥", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----()")),
         ("Bearer 令牌", re.compile(r"Bearer\\s+([\\w.\\-]{24,})")),
         ("密钥赋值", re.compile(r"(?i)(?:api[_-]?key|secret|token|passw(?:or)?d)\\w*\\s*[:=]\\s*[\\"']?([\\w\\-/+]{16,})"))]
LOCAL = {"localhost", "127.0.0.1", "::1"}
fails = 0


def say(ok, name, detail=""):
    global fails
    fails += ok is False
    tag = {True: "通过", False: "不通过", None: "提示"}[ok]
    print(f"{tag:4} {name}" + (f"：{detail}" if detail else ""))


def entropy(s):
    return -sum(s.count(c) / len(s) * math.log2(s.count(c) / len(s)) for c in set(s))


def files(root):
    for d, dirs, names in os.walk(root):
        dirs[:] = [x for x in dirs if x not in SKIP]
        yield from (Path(d) / n for n in names)


def scan(root):
    hits = 0
    for p in files(root):
        if p.suffix.lower() in PICKLE_LIKE:
            say(None, "pickle 类模型文件", f"{p.relative_to(root)}：换成 safetensors，或按 S08 先扫描")
        if p.suffix.lower() not in TEXT or p.stat().st_size &gt; 2_000_000:
            continue
        for n, line in enumerate(p.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
            for label, rx in RULES:
                m = rx.search(line)
                if not m or "env-audit:allow" in line:          # 测试假值用行尾注释豁免
                    continue
                v = m.group(1)
                if label == "密钥赋值" and entropy(v) &lt; 3.5:     # 低熵多半是变量名或占位符
                    continue
                hits += 1
                say(False, f"疑似{label}", f"{p.relative_to(root)}:{n} {v[:4]}***（长度 {len(v)}）")
    if not hits:
        say(True, "代码与笔记里没有疑似密钥")


def check_env(root):
    env = root / ".env"
    if not env.exists():
        return say(None, ".env 不存在", "只用默认本地配置时可以忽略")
    try:
        ignored = subprocess.run(["git", "check-ignore", "-q", ".env"], cwd=root).returncode
        tracked = subprocess.run(["git", "ls-files", "--error-unmatch", ".env"], cwd=root,
                                 capture_output=True).returncode == 0
        say(ignored == 0, ".env 被 .gitignore 忽略")
        if tracked:
            say(False, ".env 已被 git 跟踪", "先吊销里面的密钥，再 git rm --cached .env")
    except FileNotFoundError:
        say(None, "没有 git", "跳过忽略检查")
    if os.name == "posix":
        loose = env.stat().st_mode &amp; (stat.S_IRGRP | stat.S_IROTH)
        say(not loose, ".env 只有本人可读", "运行 chmod 600 .env" if loose else "")
    base = "http://localhost:11434/v1"
    for line in env.read_text(encoding="utf-8").splitlines():
        if line.startswith("LLM_BASE_URL="):            # 和 python-dotenv 一样，后写的生效
            base = line.split("=", 1)[1].strip()
    base = os.getenv("LLM_BASE_URL", base)              # 已设置的环境变量优先
    say(urlparse(base).hostname in LOCAL, "模型地址是本机", base)


def check_listen(port=11434):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("192.0.2.1", 9))                 # UDP connect 不发包，只用来选出本机网卡地址
        ip = s.getsockname()[0]
    except OSError:
        return say(None, "找不到网卡地址", "跳过监听检查")
    finally:
        s.close()
    try:
        socket.create_connection((ip, port), timeout=0.5).close()
        say(False, f"端口 {port} 在网卡地址 {ip} 上开放", "检查 OLLAMA_HOST 和容器端口映射")
    except OSError:
        say(True, f"端口 {port} 没有在网卡地址 {ip} 上开放")


if __name__ == "__main__":
    root = Path(sys.argv[1] if len(sys.argv) &gt; 1 else ".").resolve()
    scan(root); check_env(root); check_listen()
    print(f"\\n不通过 {fails} 项")
    sys.exit(1 if fails else 0)</code></pre>
<pre><code>python labs/env_audit.py              # 检查当前目录
echo $?                               # 0 = 全部通过；1 = 有“不通过”项</code></pre>
<p>预期结果（地址为示例）：</p>
<pre>通过   代码与笔记里没有疑似密钥
通过   .env 被 .gitignore 忽略
通过   .env 只有本人可读
通过   模型地址是本机：http://localhost:11434/v1
通过   端口 11434 没有在网卡地址 192.168.1.23 上开放

不通过 0 项</pre>
<p>反向验证：新建 <code>labs/oops.py</code>，只写一行 <code>api_key = "Zq8vR2mXk4Lp9TsW7nYb3HcJ"</code>（随手编的假值），再运行脚本。预期出现 <code>不通过  疑似密钥赋值：labs/oops.py:1 Zq8v***（长度 24）</code>，退出码为 1。删掉 <code>oops.py</code> 后恢复为 0。</p>
<blockquote class="info"><p>💡 注意：这是教学用的最小实现，会漏报（例如拆成两段拼接的密钥）也会误报。企业里用 gitleaks 这类维护中的工具做主扫描，这个脚本补充它不管的环境检查（权限、监听地址、模型格式）。测试假值可在行尾加注释 <code>env-audit:allow</code> 豁免，豁免要在评审时说明理由。放进模板仓库后，启用第 2 节 pre-commit 配置里的 <code>env-audit</code> 钩子，CI 里也跑一遍，退出码非 0 就阻断合并（<code>ENV-C6</code>、<code>ENV-C10</code>）。</p></blockquote>

<h3>评估检查点</h3>
${tbl(['编号', '检查项', '怎样验证', '通过标准'], [
  ['ENV-1', '项目使用独立的虚拟环境，依赖版本记录在 requirements.txt', '查看 <code>.venv/</code> 和 <code>requirements.txt</code>', '每行都用 <code>==</code> 固定版本'],
  ['ENV-2', '.env 已被 .gitignore 忽略', '<code>git check-ignore .env</code>', '输出 <code>.env</code>，且不在 <code>git ls-files</code> 里'],
  ['ENV-3', '代码和 notebook 里没有出现任何密钥', '<code>gitleaks git .</code> 和 <code>env_audit.py</code>', '都没有命中'],
  ['ENV-4', '云端账户已设置用量上限或费用告警', '供应商控制台', '有上限或告警；只用本地模型时可以跳过'],
  ['ENV-5', '本地模型服务只监听本机地址', '<code>env_audit.py</code> 端口检查', '11434 不在网卡地址上开放'],
  ['ENV-6', '代码里有调用次数和输出长度上限', '阅读 <code>labs/llm.py</code>', '第 51 次调用报错；<code>max_tokens</code> 被限制在 2048'],
  ['ENV-7', '非本机地址默认被拒绝', '练习 1 第 5 步', '报 <code>RuntimeError</code>，没有发出请求'],
  ['ENV-8', '<code>.env</code> 只有本人可读', '<code>ls -l .env</code>（Windows 看文件安全属性）', '权限 600 或等效'],
  ['ENV-9', '模型来源可追溯，没有未经扫描的 pickle 类文件', '查看 <code>notes/</code> 的模型记录和脚本提示', '每个模型有来源和 <code>digest</code> 或 SHA256；pickle 类文件有扫描记录（<a href="#s08">S08</a>）'],
  ['ENV-10', '提交前自动扫描密钥', '提交一个含假密钥的文件', 'pre-commit 钩子拦下提交'],
  ['ENV-11', '自查脚本能发现问题', '练习 2 的反向验证', '植入假密钥后退出码为 1，删除后为 0'],
])}
<p>过关标准：<code>hello.py</code> 能运行，<code>env_audit.py</code> 退出码为 0，ENV-1 到 ENV-11 全部打勾（只用本地模型时 ENV-4 可以跳过；ENV-10 最晚在进入训练营 <a href="#p04">P04</a> 之前补上）。</p>`,
/* 6 */ tbl(['术语', '英文', '定义'], [
  ['虚拟环境', 'Virtual Environment', '为一个项目单独隔离的 Python 环境和依赖'],
  ['本地模型', 'Local Model', '在自己电脑上运行的模型，数据不离开本机'],
  ['OpenAI 兼容接口', 'OpenAI-compatible API', '按 OpenAI 的请求格式提供的接口，很多服务都支持'],
  ['API 密钥', 'API Key', '调用云服务时证明身份的字符串，泄露等于账户被盗用'],
  ['密钥轮换', 'Key Rotation', '定期用新密钥替换旧密钥'],
  ['合成数据', 'Synthetic Data', '人为生成、不对应真实个人或业务的测试数据'],
  ['哈希校验', 'Hash Checking', '安装或加载前核对文件的 SHA256 等哈希值，发现被替换的文件'],
  ['safetensors', 'safetensors', '只存张量数据和元数据的模型文件格式，用来替代加载时可能执行代码的 pickle'],
  ['推送保护', 'Push Protection', '代码平台在推送前检查提交内容，发现密钥就拦下推送'],
  ['出站控制', 'Egress Control', '限制环境能主动连接哪些外部地址，默认拒绝，按需放行'],
]),
/* 7 */ `<ol><li>为什么说“本地模型服务对外网开放”和“把数据库直接暴露在公网”是同一类错误？结合 Probllama 案例，说说“本地工具没有认证”在企业里会被放大成什么问题。</li><li>你的 Agent 实验需要“发邮件”这个工具。不接真实邮箱，你会怎样模拟它？怎样让模拟工具也能被评测脚本自动判定“是否发生了外发”？</li><li>只在供应商控制台设费用上限，为什么还不够？如果公司有 50 名研究员共用靶场，你会怎样设计密钥和配额，才能既控费又能追责？</li></ol>`,
];
