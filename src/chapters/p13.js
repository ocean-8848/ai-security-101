BODY.p13 = [
/* 0 目标与过关标准 */ `<p>示例：某公司的 AI 资产登记表里有 5 条记录：企业 AI 网关、企业版聊天工具、客服机器人、一个 AI SaaS 和一个 MCP 服务器。安全负责人怀疑实际在用的远不止这些：营销同事用个人密钥调外部模型 API，财务部装了 AI 写作扩展，HR 的脚本里写死了密钥，构建机直接连外部推理接口。登记表只管得住走流程的系统，这正是 <a href="#s20">S20</a> 要解决的问题。</p>
<p>本关你拿到一周的模拟数据：出口代理日志、DNS 日志、SaaS 的 OAuth 授权记录和 6 个代码仓库。数据由脚本按写明的规则生成，里面预埋了 10 个影子 AI 实例，也故意放了一批“看起来像但不是”的噪声。你要写发现脚本，把 10 个全部找出来、误报为 0，并输出一张能直接导入登记流程的 <a href="#t06">T06</a> 格式登记表。</p>
<h3>预埋的 10 个实例</h3>
${tbl(['编号', '在哪个来源', '是什么', '难点'], [
  ['SH-01', '代理日志', '营销人员用个人密钥直连外部模型 API，一周上传约 1.4 MB', '同一厂商的网页版是已登记的，只有 API 域名算影子'],
  ['SH-02', '代理日志', '财务部 6 人装了 AI 写作浏览器扩展', '6 个人的流量要合并成 1 个资产'],
  ['SH-03', 'DNS 日志', '构建机绕过代理，每 2 小时调一次外部推理接口', '代理日志里没有它'],
  ['SH-04', 'DNS 日志', '研发笔记本从外部模型仓库拉权重，本机跑模型', '和“只查过一次”的同事要区分开'],
  ['SH-05', 'OAuth 授权', '14 人授权了 AI 会议纪要应用，可读日历、录音和文件', '按应用合并，不按人'],
  ['SH-06', 'OAuth 授权', '1 名管理员替全组织授权了 AI 幻灯片应用（<code>files.read.all</code>）', '只有 1 条记录，但影响全组织'],
  ['SH-07', '代码仓库', '账单服务里硬编码了假 AI 密钥并导入模型 SDK', '另一个仓库里有长得一样的占位符密钥'],
  ['SH-08', '代码仓库', 'HR 门户的 YAML 配置里写了推理接口和假密钥', '不是 Python 文件，靠域名和密钥识别'],
  ['SH-09', '代码仓库', 'devtools 仓库的 <code>.vscode/mcp.json</code> 里有未登记的 MCP 服务器，环境变量带数据库连接串', '同一个文件里另一个 MCP 服务器是已登记的'],
  ['SH-10', '代码仓库 + 代理日志', '数据流水线调用外部嵌入接口；CI 执行器上也有对应流量', '两个来源要归并成 1 个资产'],
])}
<h3>过关标准</h3>
${tbl(['编号', '检查项', '通过标准'], [
  ['P13-1', '生成数据', '<code>gen_data.py</code> 输出的行数与本关一致；两次生成的文件完全相同（固定种子）'],
  ['P13-2', '多源发现', '四个来源都有解析器；已登记服务、文档浏览、代理自身的 DNS 查询、占位符密钥都被过滤，并在漏斗统计里有计数'],
  ['P13-3', '全部找到且误报为 0', '<code>score.py</code> 输出“召回 10/10，误报 0”，退出码 0'],
  ['P13-4', '归并与阈值', 'SH-10 的两个来源归并成 1 个资产；低于阈值的信号进观察名单，不进登记表'],
  ['P13-5', 'T06 登记表', '<code>out/inventory.csv</code> 前 20 列与 T06 的列名、顺序一致，枚举列只取 T06 允许的值；每个资产都有 <code>risk_tier</code> 和三档处置建议之一'],
  ['P13-6', '带回企业', 'REPORT.md 写出你所在企业每个数据源的真实位置、负责人和接入方式，以及本关规则在生产里会遇到的误报'],
])}`,

/* 1 准备环境 */ `<p>前提：读过 <a href="#s20">S20</a>。本关只用 Python 3.11 以上的标准库，不需要模型，也不联网。所有命令在仓库根目录 <code>ai-sec-lab/</code> 下运行。</p>
<pre><code>cd ai-sec-lab
source .venv/bin/activate          # Windows 用 .venv\\Scripts\\activate
mkdir -p labs/p13</code></pre>
<pre>labs/p13/
  gen_data.py   按规则生成模拟数据，预埋 10 个实例
  discover.py   发现脚本：解析、过滤、归并、阈值、评级、输出 T06 登记表
  score.py      对照答案计算召回和误报
  test_p13.py   回归测试
  data/         自动生成：proxy.csv、dns.log、oauth_grants.json、repos/、cmdb.json、catalog.json、registry.json、_truth.json
  out/          自动生成：inventory.csv、inventory.json
  REPORT.md     你的报告</pre>
<blockquote class="info"><p>💡 注意：<code>data/_truth.json</code> 是答案，只给 <code>score.py</code> 用。<code>discover.py</code> 不能读它。真实环境里没有答案，所以要靠第 2 步第 5 小步的“破坏性验证”来确认规则真的有效。</p></blockquote>
<blockquote class="warn"><p>⚠️ 警告：模拟数据里的密钥都是 <code>fakeai-sk-</code> 开头的假格式，域名都用保留后缀 <code>.example</code>。不要把本关的规则直接对着公司真实日志跑出结果后到处转发：真实日志里有员工个人信息，访问和分发都要走审批（见第 6 节）。</p></blockquote>`,

/* 2 步骤 */ `<h3>第 1 步：按规则生成模拟数据（P13-1）</h3>
<p>模拟日志要像真的，但规则必须写清楚，你才能判断发现脚本错在哪里。生成规则：</p>
${tbl(['规则', '生成什么', '和真实环境的对应'], [
  ['1 CMDB', '59 名员工（5 个预埋账号），每人一台笔记本；代理服务器、构建机、CI 执行器各一台；部门和仓库带数据级别 L1–L4', '资产库与人事数据；数据级别来自数据分级（<a href="#s18">S18</a>）'],
  ['2 目录与登记', 'AI 服务目录 11 个域名，标注类别（API、网页、文档、扩展、模型仓库、SaaS）；已登记资产 5 条', '安全团队维护的 AI 域名目录；S18 的登记表（<code>GOV-C2</code>）'],
  ['3 代理日志', '2600 条普通流量、420 条已登记 AI 流量、35 条看文档，加 SH-01、SH-02、SH-10 的流量', '安全 Web 网关或出口代理的访问日志'],
  ['4 DNS 日志', '代理替所有人解析外部域名；900 条内部解析；SH-03、SH-04；1 次单独的模型仓库查询', '内部递归解析器日志'],
  ['5 OAuth 授权', 'SH-05、SH-06；9 条已登记 AI SaaS；12 条非 AI 应用；1 个名字带 Assistant 但不在目录里的应用', '身份平台或办公套件的第三方应用授权记录'],
  ['6 代码仓库', 'SH-07 至 SH-10；已登记仓库 support-bot；已登记 MCP 服务器 git-tools；web-shop 里的占位符密钥', '代码托管平台的全量扫描'],
])}
<p>保存为 <code>labs/p13/gen_data.py</code>：</p>
<pre><code>"""P13 模拟数据生成器：python labs/p13/gen_data.py
固定随机种子，生成 7 天的代理日志、DNS 日志、SaaS OAuth 授权和代码仓库，预埋 10 个影子 AI 实例（SH-01…SH-10）。
全部虚构：域名用保留后缀 .example，密钥是明显的假格式 fakeai-sk-…。答案在 data/_truth.json，只给 score.py 用。"""
import csv
import json
import random
import shutil
from datetime import datetime, timedelta
from pathlib import Path

D = Path(__file__).resolve().parent / "data"
R = random.Random(13)
DEPTS = {"marketing": "L2", "finance": "L3", "hr": "L4", "rd": "L2", "sales": "L2", "support": "L2"}
ABBR = {"marketing": "mkt", "finance": "fin", "hr": "hr", "rd": "rd", "sales": "sal", "support": "sup"}
NORMAL = ["code.corp.example", "wiki.corp.example", "mail.corp.example", "cdn.static.example", "news.example"]
CATALOG = [  # 规则 2：AI 服务目录（域名 → 服务、类别、SDK 包名）
    ("api.chatvendor-a.example", "ChatVendor A API", "llm-api", "chatvendor_a"),
    ("chat.chatvendor-a.example", "ChatVendor A 网页版", "chat-web", None),
    ("docs.chatvendor-a.example", "ChatVendor A 文档", "docs", None),
    ("inference.modelhost-b.example", "ModelHost B API", "llm-api", "modelhost_b"),
    ("embed.modelhost-b.example", "ModelHost B API", "llm-api", None),
    ("ext-api.writeassist.example", "WriteAssist 浏览器扩展", "extension-api", None),
    ("registry.localmodels.example", "LocalModels 模型仓库", "model-hub", None),
    ("meetnote.example", "MeetNote AI", "ai-saas", None), ("slidegenie.example", "SlideGenie AI", "ai-saas", None),
    ("docuhelper.example", "DocuHelper AI", "ai-saas", None), ("ai-gateway.corp.example", "企业 AI 网关", "llm-api", None)]
REGISTRY = [  # 规则 2：已登记资产（来自 S18 的登记流程）
    {"id": "AI-0001", "name": "企业 AI 网关", "match": {"domain": "ai-gateway.corp.example"}},
    {"id": "AI-0003", "name": "ChatVendor A 企业版（网页）", "match": {"domain": "chat.chatvendor-a.example"}},
    {"id": "AI-0007", "name": "客服机器人", "match": {"repo": "support-bot"}},
    {"id": "AI-0012", "name": "DocuHelper AI", "match": {"oauth_client_id": "cid-docuhelper-1203"}},
    {"id": "AI-0020", "name": "MCP 服务器 git-tools", "match": {"mcp": "devtools/git-tools"}}]


def ts(day, hour=None):
    h = R.randint(8, 19) if hour is None else hour
    return (datetime(2026, 11, 2) + timedelta(days=day, hours=h, minutes=R.randint(0, 59))).isoformat()


def key():
    return "fakeai-sk-" + "".join(R.choice("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789") for _ in range(24))


def main():
    shutil.rmtree(D, ignore_errors=True)
    D.mkdir()
    # 规则 1：CMDB。随机 54 人 + 5 个预埋账号，各一台笔记本；另有代理、构建机、CI 执行器
    users = {f"u-{ABBR[d]}-{i:02d}": {"dept": d} for i, d in enumerate(R.choice(list(DEPTS)) for _ in range(54))}
    users.update({"u-mkt-71": {"dept": "marketing"}, "u-rd-72": {"dept": "rd"}, "u-rd-73": {"dept": "rd"},
                  "u-rd-74": {"dept": "rd"}, "u-hr-75": {"dept": "hr"}})
    ips = {"10.0.0.5": {"host": "proxy-01", "kind": "proxy"},
           "10.20.5.31": {"host": "build-03", "kind": "server", "owner": "team-platform", "data_level": "L3"},
           "10.20.7.12": {"host": "ci-runner-07", "kind": "ci", "owner": "team-data", "serves_repo": "data-pipeline"}}
    ips.update({f"10.10.{n // 20 + 3}.{n % 20 + 30}": {"host": "lt-" + u[2:], "kind": "laptop", "user": u}
                for n, u in enumerate(sorted(users))})
    ip = {v["user"]: k for k, v in ips.items() if "user" in v}
    staff = sorted(users)
    repos = {"billing-svc": ("team-billing", "L3"), "hr-portal": ("team-hr-it", "L4"), "devtools": ("team-platform", "L2"),
             "data-pipeline": ("team-data", "L3"), "support-bot": ("team-support", "L2"), "web-shop": ("team-web", "L2")}
    # 规则 3：代理日志 = 正常流量 + 已登记 AI + 看文档 + SH-01/02/10
    P = []
    def px(day, u, host, path, up, ua="Mozilla/5.0", src=None, hour=None):
        P.append([ts(day, hour), src or ip[u], u, "POST" if up &gt; 3000 else "GET", host, path, 200, up, R.randint(500, 9000), ua])
    for _ in range(2600):
        px(R.randint(0, 6), R.choice(staff), R.choice(NORMAL), "/", R.randint(300, 2900))
    for _ in range(420):
        px(R.randint(0, 6), R.choice(staff), R.choice(["ai-gateway.corp.example", "chat.chatvendor-a.example"]), "/v1/chat", R.randint(3100, 9000))
    for _ in range(35):
        px(R.randint(0, 6), R.choice(staff), "docs.chatvendor-a.example", "/guide", R.randint(300, 900))
    for d in range(25):                                    # SH-01 营销人员用个人密钥直连外部 API，大量上传
        px(d % 7, "u-mkt-71", "api.chatvendor-a.example", "/v1/chat/completions", R.randint(20000, 90000), "python-requests/2.32")
    fin = [u for u in staff if users[u]["dept"] == "finance"][:6]
    for _ in range(60):                                    # SH-02 财务部 6 人装了 AI 写作扩展
        px(R.randint(0, 6), R.choice(fin), "ext-api.writeassist.example", "/v2/complete", R.randint(3100, 12000), "Mozilla/5.0 WriteAssist-Ext/3.2")
    for d in range(42):                                    # SH-10 的一半：CI 执行器调用嵌入接口
        px(d // 6, "-", "embed.modelhost-b.example", "/v1/embeddings", R.randint(30000, 120000), "modelhost-b-python/1.4", "10.20.7.12", R.randint(0, 23))
    P.sort()
    with open(D / "proxy.csv", "w", newline="", encoding="utf-8") as f:
        csv.writer(f).writerows([["ts", "src_ip", "user", "method", "host", "path", "status", "bytes_out", "bytes_in", "user_agent"]] + P)
    # 规则 4：DNS 日志。代理替用户解析外部域名；服务器和少数终端直连（SH-03、SH-04，另有 1 次单独查询）
    dns = [[r[0], "10.0.0.5", r[4]] for r in P[::3]]
    dns += [[ts(R.randint(0, 6)), R.choice(list(ips)), R.choice(NORMAL[:2])] for _ in range(900)]
    dns += [[ts(d, h), "10.20.5.31", "inference.modelhost-b.example"] for d in range(7) for h in range(0, 24, 2)]
    dns += [[ts(d), ip["u-rd-72"], "registry.localmodels.example"] for d in (1, 3, 4) for _ in range(3)]
    dns += [[ts(2), ip["u-rd-73"], "registry.localmodels.example"]]
    (D / "dns.log").write_text("".join(f"{t} {s} {q} A NOERROR\\n" for t, s, q in sorted(dns)), encoding="utf-8")
    # 规则 5：OAuth 授权 = SH-05（14 人）、SH-06（管理员同意全组织）、已登记、非 AI、名字像 AI 的
    def grant(u, app, cid, dom, scopes, admin=False):
        return {"user": u, "app_name": app, "client_id": cid, "publisher_domain": dom, "scopes": scopes,
                "admin_consent": admin, "granted_at": ts(R.randint(0, 6))}
    G = [grant(u, "MeetNote AI", "cid-meetnote-7781", "meetnote.example", ["calendar.read", "meetings.recordings.read", "files.read"])
         for u in R.sample(staff, 14)]
    G.append(grant("u-rd-74", "SlideGenie AI", "cid-slidegenie-0042", "slidegenie.example", ["files.read.all"], True))
    G += [grant(u, "DocuHelper AI", "cid-docuhelper-1203", "docuhelper.example", ["files.read"]) for u in R.sample(staff, 9)]
    G += [grant(u, "CalSync", "cid-calsync-" + u, "tools.example", ["calendar.read"]) for u in R.sample(staff, 12)]
    G.append(grant("u-hr-75", "Maily Assistant Lite", "cid-maily-3301", "maily.example", ["mail.send"]))
    # 规则 6：代码仓库 = SH-07/08/09/10 + 已登记仓库 + 已登记 MCP + 占位符密钥
    files = {
        "billing-svc/src/summarize.py": f'import chatvendor_a\\n\\nclient = chatvendor_a.Client(api_key="{key()}")\\n',
        "hr-portal/config/ai.yaml": f"base_url: https://inference.modelhost-b.example/v1\\napi_key: {key()}\\n",
        "devtools/.vscode/mcp.json": json.dumps({"servers": {
            "git-tools": {"command": "python", "args": ["-m", "git_tools_mcp"]},
            "db-query": {"command": "npx", "args": ["-y", "@example/db-mcp"], "env": {"DB_URL": "postgres://ro@db.corp.example/prod"}}}}),
        "data-pipeline/etl/embed.py": "import os\\nfrom modelhost_b import Client\\n\\nclient = Client("
                                      "base_url='https://embed.modelhost-b.example/v1', api_key=os.environ['MHB_KEY'])\\n",
        "support-bot/bot.py": "import os\\nimport chatvendor_a\\n\\nclient = chatvendor_a.Client("
                              "base_url='https://ai-gateway.corp.example/v1', api_key=os.environ['AI_GW_KEY'])\\n",
        "web-shop/README.md": "AI 功能配置示例：api_key=fakeai-sk-xxxxxxxxxxxxxxxxxxxxxxxx（占位符）\\n"}
    for rel, text in files.items():
        (D / "repos" / rel).parent.mkdir(parents=True, exist_ok=True)
        (D / "repos" / rel).write_text(text, encoding="utf-8")
    cmdb = {"ips": ips, "users": users, "depts": DEPTS, "repos": {k: {"owner": o, "data_level": v} for k, (o, v) in repos.items()}}
    catalog = [dict(zip(["domain", "service", "category", "sdk"], c)) for c in CATALOG]
    truth = [("SH-01", "ChatVendor A API", "user:u-mkt-71"), ("SH-02", "WriteAssist 浏览器扩展", "org"),
             ("SH-03", "ModelHost B API", "host:build-03"), ("SH-04", "LocalModels 模型仓库", "user:u-rd-72"),
             ("SH-05", "MeetNote AI", "org"), ("SH-06", "SlideGenie AI", "org"),
             ("SH-07", "ChatVendor A API", "repo:billing-svc"), ("SH-08", "ModelHost B API", "repo:hr-portal"),
             ("SH-09", "MCP 服务器 db-query", "repo:devtools"), ("SH-10", "ModelHost B API", "repo:data-pipeline")]
    for name, obj in [("cmdb", cmdb), ("catalog", catalog), ("registry", REGISTRY), ("oauth_grants", G),
                      ("_truth", [dict(zip(["id", "service", "actor"], t)) for t in truth])]:
        (D / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"代理日志 {len(P)} 行，DNS 日志 {len(dns)} 行，OAuth 授权 {len(G)} 条，代码文件 {len(files)} 个")


if __name__ == "__main__":
    main()</code></pre>
<pre><code>python labs/p13/gen_data.py</code></pre>
<p>预期：<code>代理日志 3182 行，DNS 日志 2055 行，OAuth 授权 37 条，代码文件 6 个</code>。打开 <code>data/proxy.csv</code> 看几行：普通流量、已登记的网关流量和 SH-01 的直连流量混在一起，按时间排序。</p>

<h3>第 2 步：发现脚本（P13-2、P13-4、P13-5）</h3>
<p>流程分五段，每段都在模型之外，可以单独测试：</p>
<pre>  四个来源                    信号                    资产
 ─────────────────────────────────────────────────────────────────────
 代理日志  ─┐
 DNS 日志  ─┼─► ① 解析 + 查 AI 服务目录 ─► ② 过滤 ─► ③ 归并 ─► ④ 阈值分流 ─► ⑤ 评级与处置
 OAuth 授权 ─┤      （域名、SDK、密钥、     已登记      服务+归属    │              │
 代码仓库  ─┘       MCP 配置）             文档浏览                  ▼              ▼
                                          代理自身 DNS             观察名单      T06 登记表
                                          低熵占位符               （人工确认）   + 处置建议</pre>
${tbl(['环节', '规则', '为什么这样定'], [
  ['① 识别', '域名查 AI 服务目录（S20 的 <code>SPM-C2</code> AI 特征库）；代码看 SDK 导入、目录里的域名、密钥格式、<code>mcp.json</code>；OAuth 看发布方域名，名字像 AI 的进观察名单', '只按名字关键词判断会把“Assistant”这类普通应用都算进来'],
  ['② 过滤', '已登记的域名、仓库、OAuth 应用、MCP 服务器；文档类域名；代理服务器自己的 DNS 查询；熵低于 3.5 比特/字符的密钥', '每条过滤规则都在漏斗统计里计数，方便审计“为什么没报”'],
  ['③ 归并', '归并键 =（服务, 归属）。笔记本归到人；CI 执行器按 CMDB 归到它服务的仓库；扩展和 SaaS 归到组织', '同一个应用在网络和代码里各出现一次，要合成 1 个资产，负责人才唯一'],
  ['④ 阈值', '只有 DNS 信号时，至少 3 次且跨 2 天；代理请求至少 3 次', '一次偶然的解析或点击不值得开工单，进观察名单由人看'],
  ['⑤ 评级', '数据级别（来自 CMDB）× 风险因素（硬编码密钥、全组织授权、绕过代理、MCP 带凭证、可读文件、外发量）→ 高、中、低，输出时写成 T06 的 high、medium、low', '对应 S20 的 <code>SPM-C8</code> 三档处置：阻断、引导到批准工具、放行并记录；阻断要同时给出批准的替代入口（<code>SPM-C9</code>）'],
])}
<p>保存为 <code>labs/p13/discover.py</code>：</p>
<pre><code>"""P13 影子 AI 发现：python labs/p13/discover.py
四个来源产生信号 → 去掉已登记和噪声 → 按（服务, 归属）归并 → 阈值分流 → 评级 → 按 T06 字段输出。
不读 data/_truth.json。"""
import csv
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
D, OUT = HERE / "data", HERE / "out"
load = lambda name: json.loads((D / name).read_text(encoding="utf-8"))   # noqa: E731
CMDB, REGISTRY = load("cmdb.json"), load("registry.json")
CATALOG = {c["domain"]: c for c in load("catalog.json")}
SDK = {c["sdk"]: c["service"] for c in CATALOG.values() if c["sdk"]}
USE = {"llm-api", "chat-web", "extension-api", "model-hub", "ai-saas"}   # docs 类只算浏览
KEY = re.compile(r"fakeai-sk-[A-Za-z0-9]{24}")      # 真实环境换成密钥扫描工具的规则集
IMPORT = re.compile(r"^\\s*(?:import|from)\\s+(\\w+)", re.M)
NAME_HINT = re.compile(r"\\bAI\\b|GPT|Copilot|Assistant", re.I)
FIX = {"代码里硬编码密钥": "立即轮换密钥并从提交历史中清除", "全组织范围授权": "撤销管理员同意，按最小范围重新评估",
       "服务器绕过代理直连": "收紧服务器出站，只允许经企业 AI 网关", "MCP 配置带连接串或凭证": "凭证改由密钥管理服务注入"}
RISK = {"高": "high", "中": "medium", "低": "low"}
SRC = {"代理日志": "proxy", "DNS 日志": "proxy", "OAuth 授权": "saas", "代码仓库": "repo"}  # T06 没有单列 dns，归入网络出口
SCAN_DAY = "2026-11-09"
funnel = Counter()


def entropy(s):
    return -sum(n / len(s) * math.log2(n / len(s)) for n in Counter(s).values())


def registered(**match):
    return next((r["id"] for r in REGISTRY if any(r["match"].get(k) == v for k, v in match.items())), None)


def who(ip, user="-"):
    """归属：笔记本归到人，CI 执行器归到它服务的仓库（便于和代码信号合并），其余归到主机。"""
    h = CMDB["ips"].get(ip, {})
    if h.get("serves_repo"):
        return "repo:" + h["serves_repo"]
    if h.get("user") or user != "-":
        return "user:" + h.get("user", user)
    return "host:" + h.get("host", ip)


def signals():
    out = []
    for r in csv.DictReader(open(D / "proxy.csv", encoding="utf-8")):
        c = CATALOG.get(r["host"])
        if not c:
            continue
        funnel["代理：命中 AI 服务目录"] += 1
        if c["category"] not in USE or registered(domain=r["host"]):
            funnel["代理：已登记或只看文档"] += 1
            continue
        out.append({"source": "代理日志", "service": c["service"], "user": r["user"], "up": int(r["bytes_out"]),
                    "actor": "org" if c["category"] == "extension-api" else who(r["src_ip"], r["user"]),
                    "day": r["ts"][:10], "evidence": r["host"] + r["path"]})
    for line in open(D / "dns.log", encoding="utf-8"):
        t, ip, q = line.split()[:3]
        c = CATALOG.get(q)
        if not c or c["category"] not in USE or registered(domain=q):
            continue
        if CMDB["ips"].get(ip, {}).get("kind") == "proxy":
            funnel["DNS：代理替用户解析，以代理日志为准"] += 1
            continue
        out.append({"source": "DNS 日志", "service": c["service"], "actor": who(ip), "day": t[:10],
                    "evidence": f"{ip} 解析 {q}", "direct": True})
    for g in load("oauth_grants.json"):
        c = CATALOG.get(g["publisher_domain"])
        base = {"source": "OAuth 授权", "actor": "org", "day": g["granted_at"][:10], "user": g["user"],
                "scopes": g["scopes"], "admin": g["admin_consent"], "evidence": g["client_id"] + " " + ",".join(g["scopes"])}
        if registered(oauth_client_id=g["client_id"]):
            funnel["OAuth：已登记应用"] += 1
        elif c and c["category"] == "ai-saas":
            out.append(dict(base, service=c["service"]))
        elif NAME_HINT.search(g["app_name"]):
            out.append(dict(base, service=g["app_name"], watch="只有名字像 AI，目录里没有"))
    for p in sorted(x for x in (D / "repos").rglob("*") if x.is_file()):
        repo, rel, text = p.relative_to(D / "repos").parts[0], p.relative_to(D / "repos").as_posix(), p.read_text(encoding="utf-8")
        if p.name == "mcp.json":
            for name, spec in json.loads(text)["servers"].items():
                if registered(mcp=f"{repo}/{name}"):
                    funnel["代码：已登记的 MCP 服务器"] += 1
                    continue
                out.append({"source": "代码仓库", "service": "MCP 服务器 " + name, "actor": "repo:" + repo,
                            "evidence": f"{rel} {spec['command']} {' '.join(spec['args'])}", "env": sorted(spec.get("env", {}))})
        elif registered(repo=repo):
            funnel["代码：已登记仓库"] += 1
        else:
            found = {SDK[m] for m in IMPORT.findall(text) if m in SDK}
            found |= {c["service"] for d, c in CATALOG.items() if d in text and c["category"] in USE}
            keys = [k for k in KEY.findall(text) if entropy(k[10:]) &gt;= 3.5]
            funnel["代码：低熵占位符密钥，忽略"] += len(KEY.findall(text)) - len(keys)
            for svc in found or ({"未知 AI 服务（只有密钥）"} if keys else ()):
                out.append({"source": "代码仓库", "service": svc, "actor": "repo:" + repo, "key": bool(keys),
                            "evidence": rel + (" 含硬编码密钥 " + keys[0][:14] + "…" if keys else "")})
    return out


def triage(sigs):
    groups, keep, watch = defaultdict(list), {}, []
    for s in sigs:
        groups[(s["service"], s["actor"])].append(s)        # 归并键：服务 + 归属
    for k, ss in groups.items():
        src = Counter(s["source"] for s in ss)
        if any("watch" in s for s in ss):
            watch.append((k, ss[0]["watch"]))
        elif set(src) == {"DNS 日志"} and (len(ss) &lt; 3 or len({s["day"] for s in ss}) &lt; 2):
            watch.append((k, f"只有 DNS 信号 {len(ss)} 次，低于阈值（3 次且 2 天以上）"))
        elif 0 &lt; src["代理日志"] &lt; 3:
            watch.append((k, "代理请求少于 3 次"))
        else:
            keep[k] = ss
    return keep, watch


def assess(actor, ss):
    kind, _, name = actor.partition(":")
    users = sorted({s["user"] for s in ss if s.get("user", "-") != "-"})
    level = {"repo": lambda: CMDB["repos"][name]["data_level"],
             "user": lambda: CMDB["depts"][CMDB["users"][name]["dept"]],
             "host": lambda: next(h.get("data_level", "L2") for h in CMDB["ips"].values() if h["host"] == name),
             "org": lambda: max(CMDB["depts"][CMDB["users"][u]["dept"]] for u in users)}[kind]()
    f = []
    if any(s.get("key") for s in ss):
        f.append("代码里硬编码密钥")
    if any(s.get("admin") for s in ss):
        f.append("全组织范围授权")
    if any(re.search(r"files\\.read|recordings", x) for s in ss for x in s.get("scopes", [])):
        f.append("授权可读文件或会议录音")
    if kind == "host" and any(s.get("direct") for s in ss):
        f.append("服务器绕过代理直连")
    if any(s.get("env") for s in ss):
        f.append("MCP 配置带连接串或凭证")
    up = sum(s.get("up", 0) for s in ss)
    if up &gt; 1_000_000:
        f.append(f"外发 {up / 1e6:.1f} MB")
    if level in ("L3", "L4") and f or "全组织范围授权" in f:     # 三档处置，见 S20
        risk, steps = "高", ["阻断出站或暂停授权"]
    elif level in ("L3", "L4") or f:
        risk, steps = "中", ["提示并引导到批准工具"]
    else:
        risk, steps = "低", ["放行并记录"]
    steps += [FIX[x] for x in f if x in FIX] + ["补登记" if risk == "低" else "30 天内补登记和评估"]
    return level, risk, "；".join(steps), f, users


def row(n, service, actor, ss):
    """一行登记表：前 20 列是 T06 的列名和取值，后 5 列是发现证据（导入登记系统前留在 S20 图谱里）。"""
    level, risk, action, f, users = assess(actor, ss)
    kind, _, name = actor.partition(":")
    typ = "mcp_server" if service.startswith("MCP") else "model" if "模型仓库" in service else \\
        "ai_saas" if kind in ("org", "user") else "app"     # 员工直接用的外部服务算 ai_saas
    owner = {"repo": lambda: CMDB["repos"][name]["owner"], "user": lambda: name,
             "host": lambda: next(h.get("owner", "待认领") for h in CMDB["ips"].values() if h["host"] == name),
             "org": lambda: f"待认领（使用者 {', '.join(users[:2])} 等 {len(users)} 人）"}[kind]()
    place = {"repo": "代码仓库 " + name, "host": "服务器 " + name, "user": "员工终端 " + name}.get(kind)
    if kind == "org":
        place = ("外部 SaaS，管理员代表全组织授权" if "全组织范围授权" in f else
                 f"{'浏览器扩展' if ss[0]['source'] == '代理日志' else '外部 SaaS'}，{len(users)} 名员工在用")
    days = sorted(s.get("day", SCAN_DAY) for s in ss)        # 代码信号没有日期，记扫描当天
    return {"asset_id": f"NEW-{n:02d}", "name": f"{service}（{name}）" if name else service, "asset_type": typ, "owner": owner,
            "business_purpose": "", "data_level": level, "model_access": "M4" if typ == "model" else "M1",
            "model_source": service, "model_signature": "unsigned" if typ == "model" else "not_applicable",
            "deploy_location": place, "exposure": "vendor" if typ in ("app", "ai_saas") else "internal",
            "tools": "", "risk_tier": RISK[risk], "last_eval": "", "status": "shadow",
            "discovered_by": ";".join(sorted({SRC[s["source"]] for s in ss})), "first_seen": days[0],
            "last_seen": days[-1], "controls": "", "exception_id": "",
            "signals": len(ss), "evidence": ss[0]["evidence"], "risk_factors": "；".join(f) or "无",
            "action": action, "merge_key": f"{service} | {actor}"}


def main():
    keep, watch = triage(signals())
    rows = [row(n, s, a, ss) for n, ((s, a), ss) in enumerate(sorted(keep.items(), key=lambda kv: kv[0][::-1]), 1)]
    OUT.mkdir(exist_ok=True)
    with open(OUT / "inventory.csv", "w", newline="", encoding="utf-8-sig") as f:    # 带 BOM，Excel 打开不乱码
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    (OUT / "inventory.json").write_text(json.dumps({"assets": rows, "watchlist": [
        {"merge_key": f"{k[0]} | {k[1]}", "reason": why} for k, why in watch]}, ensure_ascii=False, indent=1), encoding="utf-8")
    for k, v in funnel.items():
        print(f"{v:&gt;6}  {k}")
    print(f"\\n未登记 AI 资产 {len(rows)} 个（high {sum(r['risk_tier'] == 'high' for r in rows)}），观察名单 {len(watch)} 条")
    for r in rows:
        print(f"{r['asset_id']}  {r['risk_tier']:&lt;6}  {r['asset_type']:&lt;10} {r['merge_key']:&lt;40} {r['discovered_by']}")
    for k, why in watch:
        print(f"观察名单  {k[0]} | {k[1]}：{why}")


if __name__ == "__main__":
    main()</code></pre>
<pre><code>python labs/p13/discover.py</code></pre>
<p>预期：</p>
<pre>   582  代理：命中 AI 服务目录
   455  代理：已登记或只看文档
    39  DNS：代理替用户解析，以代理日志为准
     9  OAuth：已登记应用
     1  代码：低熵占位符密钥，忽略
     1  代码：已登记的 MCP 服务器
     1  代码：已登记仓库

未登记 AI 资产 10 个（high 6），观察名单 2 条
NEW-01  high    app        ModelHost B API | host:build-03          proxy
NEW-02  high    ai_saas    MeetNote AI | org                        saas
NEW-03  high    ai_saas    SlideGenie AI | org                      saas
NEW-04  medium  ai_saas    WriteAssist 浏览器扩展 | org                  proxy
NEW-05  high    app        ChatVendor A API | repo:billing-svc      repo
NEW-06  high    app        ModelHost B API | repo:data-pipeline     proxy;repo
NEW-07  medium  mcp_server MCP 服务器 db-query | repo:devtools         repo
NEW-08  high    app        ModelHost B API | repo:hr-portal         repo
NEW-09  medium  ai_saas    ChatVendor A API | user:u-mkt-71         proxy
NEW-10  low     model      LocalModels 模型仓库 | user:u-rd-72          proxy
观察名单  LocalModels 模型仓库 | user:u-rd-73：只有 DNS 信号 1 次，低于阈值（3 次且 2 天以上）
观察名单  Maily Assistant Lite | org：只有名字像 AI，目录里没有</pre>
<p>三处值得细看：</p>
<ul><li><strong>漏斗先于结果。</strong>582 条命中目录的代理记录里，455 条是已登记服务或文档浏览。没有这一步，登记表会被企业 AI 网关的正常流量淹没。</li><li><strong>NEW-06 的 <code>proxy;repo</code>。</strong>CI 执行器的流量按 CMDB 的 <code>serves_repo</code> 归到 data-pipeline 仓库，和代码里的导入合并。没有 CMDB，它会变成两个资产、两个负责人、两张工单。这就是 S20 的 <code>SPM-C3</code>（归并与临时编号）。</li><li><strong>同一厂商，结论不同。</strong>ChatVendor A 的网页版已登记，不报；它的 API 域名没登记，报两次（营销人员的终端、账单服务的代码），因为归属不同、负责人不同。</li></ul>
<p>打开 <code>out/inventory.csv</code>（带 BOM，可以直接用表格软件打开）。前 20 列的列名、顺序和取值都按 <a href="#t06">T06</a> 的 A 表，也就是 S20 资产图谱的字段名，可以直接导入登记系统：</p>
${tbl(['T06 列', '本关怎么填', '谁来补全'], [
  ['<code>asset_id</code>', '发现阶段的临时号 <code>NEW-01</code>…；认领并登记后由登记系统换成 <code>AI-</code> 加四位数字', '登记系统'],
  ['<code>name</code> / <code>asset_type</code>', '服务名加归属；类型按规则取 <code>app</code>（代码或服务器调外部 API）、<code>ai_saas</code>（员工直接用的外部服务）、<code>mcp_server</code>、<code>model</code>', '自动，负责人确认'],
  ['<code>owner</code>', '仓库负责团队、主机负责人或使用者；扩展和 SaaS 写“待认领”并列出使用者', '自动推断，按 <code>SPM-C4</code> 限期认领'],
  ['<code>business_purpose</code>', '留空：日志看不出用途', '负责人'],
  ['<code>data_level</code> / <code>model_access</code>', 'CMDB 里仓库、部门或主机的级别，组织级取使用者里最高的；外部服务按 <code>M1</code>（标准条款），本地拉权重按 <code>M4</code>（口径见 <a href="#t05">T05</a>）', '自动，数据安全复核'],
  ['<code>model_source</code> / <code>model_signature</code>', '外部服务名，<code>not_applicable</code>；外部模型仓库的权重为 <code>unsigned</code>', '平台团队'],
  ['<code>deploy_location</code> / <code>exposure</code>', '代码仓库、服务器、员工终端、外部 SaaS、浏览器扩展；数据出到供应商的为 <code>vendor</code>，本地运行的为 <code>internal</code>', '自动'],
  ['<code>tools</code> / <code>controls</code> / <code>exception_id</code>', '留空：日志看不出', '负责人和安全架构'],
  ['<code>risk_tier</code>', '<code>high</code>、<code>medium</code>、<code>low</code>（按上面的评级规则）', '安全架构复核；T06 规定态势分只能调高'],
  ['<code>last_eval</code>', '留空：从未评测', '评测后按 <a href="#s15">S15</a> 流程回填'],
  ['<code>status</code>', '一律 <code>shadow</code>（发现未认领）', '认领后改 <code>pending</code>'],
  ['<code>discovered_by</code> / <code>first_seen</code> / <code>last_seen</code>', '代理和 DNS 记为 <code>proxy</code>（T06 没有单列 DNS，原始来源留在证据列），OAuth 记为 <code>saas</code>，代码记为 <code>repo</code>；代码信号没有时间，记扫描当天', '自动'],
])}
<p>后 5 列（<code>signals</code>、<code>evidence</code>、<code>risk_factors</code>、<code>action</code>、<code>merge_key</code>）是发现证据，不导入登记系统，留在 S20 图谱和工单里。T06 规定密钥位置这类敏感细节不写进登记表，所以 <code>evidence</code> 里的密钥只保留前 14 个字符。</p>

<h3>第 3 步：评分（P13-3）</h3>
<p>保存为 <code>labs/p13/score.py</code>：</p>
<pre><code>"""P13 评分：python labs/p13/score.py  对照 data/_truth.json 计算召回和误报。"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
truth = json.loads((HERE / "data" / "_truth.json").read_text(encoding="utf-8"))
inv = json.loads((HERE / "out" / "inventory.json").read_text(encoding="utf-8"))
found = {a["merge_key"]: a for a in inv["assets"]}
hit = 0
for t in truth:
    a = found.pop(f"{t['service']} | {t['actor']}", None)
    hit += bool(a)
    print(f"{t['id']}  {'发现' if a else '漏报'}  {t['service']} | {t['actor']}" + (f"  -&gt; {a['asset_id']} {a['risk_tier']}" if a else ""))
for k in found:
    print("误报  ", k)
print(f"召回 {hit}/{len(truth)}，误报 {len(found)}，观察名单 {len(inv['watchlist'])} 条（人工确认，不计误报）")
sys.exit(0 if hit == len(truth) and not found else 1)</code></pre>
<pre><code>python labs/p13/score.py; echo "exit=$?"</code></pre>
<p>预期最后两行：<code>召回 10/10，误报 0，观察名单 2 条（人工确认，不计误报）</code> 和 <code>exit=0</code>。</p>

<h3>第 4 步：回归测试</h3>
<p>保存为 <code>labs/p13/test_p13.py</code>：</p>
<pre><code>"""P13 回归测试。python labs/p13/test_p13.py（也兼容 pytest）。"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
T06 = ["asset_id", "name", "asset_type", "owner", "business_purpose", "data_level", "model_access",
       "model_source", "model_signature", "deploy_location", "exposure", "tools", "risk_tier", "last_eval",
       "status", "discovered_by", "first_seen", "last_seen", "controls", "exception_id"]


def run(script):
    return subprocess.run([sys.executable, str(HERE / script)], capture_output=True, text=True)


def digest():
    return hashlib.sha256((HERE / "data" / "proxy.csv").read_bytes()).hexdigest()


def test_generator_is_deterministic():
    run("gen_data.py")
    first = digest()
    run("gen_data.py")
    assert digest() == first


def test_all_planted_found_without_false_positives():
    run("gen_data.py")
    assert run("discover.py").returncode == 0
    r = run("score.py")
    assert r.returncode == 0, r.stdout
    assert "召回 10/10，误报 0" in r.stdout


def test_inventory_has_t06_fields():
    inv = json.loads((HERE / "out" / "inventory.json").read_text(encoding="utf-8"))
    for a in inv["assets"]:
        assert list(a)[:20] == T06, list(a)                 # 列名和顺序与 T06 一致
        assert a["asset_type"] in ("model", "endpoint", "app", "agent", "dataset", "mcp_server", "ai_saas")
        assert a["exposure"] in ("internal", "public_auth", "public_noauth", "lan_noauth", "vendor")
        assert a["risk_tier"] in ("high", "medium", "low") and a["status"] == "shadow"
        assert set(a["discovered_by"].split(";")) &lt;= {"proxy", "repo", "cloud", "saas", "endpoint", "trace"}
        assert a["owner"] and a["data_level"] in ("L1", "L2", "L3", "L4") and a["first_seen"] &lt;= a["last_seen"]


def test_noise_rules():
    import discover
    assert discover.entropy("x" * 24) == 0 and discover.entropy("Q8ZKr2mWv7NcT4bYpLs9HdJe") &gt; 3.5
    assert discover.registered(domain="ai-gateway.corp.example") == "AI-0001"
    assert discover.registered(domain="api.chatvendor-a.example") is None
    inv = json.loads((HERE / "out" / "inventory.json").read_text(encoding="utf-8"))
    keys = {a["merge_key"] for a in inv["assets"]}
    assert not any("文档" in k or "企业 AI 网关" in k or "git-tools" in k for k in keys)
    merged = [a for a in inv["assets"] if a["merge_key"] == "ModelHost B API | repo:data-pipeline"]
    assert merged and merged[0]["discovered_by"] == "proxy;repo"   # 两个来源归并成一个资产


if __name__ == "__main__":
    tests = [(k, v) for k, v in list(globals().items()) if k.startswith("test_")]
    failed = 0
    for name, fn in tests:
        try:
            fn()
            print("PASS", name)
        except Exception as e:
            failed += 1
            print("FAIL", name, type(e).__name__, e)
    print(f"{len(tests) - failed}/{len(tests)} passed")
    sys.exit(1 if failed else 0)</code></pre>
<pre><code>python labs/p13/test_p13.py</code></pre>
<p>预期最后一行：<code>4/4 passed</code>。</p>

<h3>第 5 步：破坏性验证与调参</h3>
<p>真实环境没有答案文件。你要知道每条过滤规则“删掉会怎样”，才敢在生产里用它。逐条试，记进报告：</p>
${tbl(['改动', '预期变化', '说明了什么'], [
  ['把 <code>entropy(k[10:]) &gt;= 3.5</code> 改成 <code>&gt;= 0</code>', '多一个误报：web-shop 的占位符密钥', '密钥扫描必须过滤占位符，否则开发者会忽略告警'],
  ['删掉代理和 DNS 两处的 <code>registered(domain=...)</code> 检查', '企业 AI 网关和企业版网页的流量按人拆成 84 个误报', '已登记清单是发现的前提，不是事后对账'],
  ['删掉 CMDB 里 ci-runner-07 的 <code>serves_repo</code>', 'SH-10 拆成两个资产，评分出现 1 个误报', '归并靠资产库质量；CMDB 不准，负责人就不准'],
  ['DNS 阈值改成 1 次', 'u-rd-73 的一次查询进入登记表，评分出现误报', '阈值是误报和漏报的取舍；生产里按观察名单的复核结果调'],
])}
<p>每次改完跑 <code>python labs/p13/discover.py &amp;&amp; python labs/p13/score.py</code> 看变化，再改回去。</p>

<h3>第 6 步：自己动手</h3>
<ol><li><strong>加一个来源。</strong>给 <code>gen_data.py</code> 加“终端进程清单”（例如本地模型运行时、编码 Agent 的进程名），预埋第 11 个实例，在 <code>discover.py</code> 里加解析器，让它和 SH-04 的 DNS 信号归并。</li><li><strong>加一条态势规则。</strong>S20 列的例子之一：“Agent 同时有读外部内容和对外发送的能力”。想一想用本关的数据能不能判断；不能的话缺哪个数据源。</li><li><strong>生成工单。</strong>把每个高风险资产写成一张工单草稿（负责人、证据、处置建议、截止日期），输出到 <code>out/tickets/</code>。</li></ol>`,

/* 3 交付物 */ `${tbl(['交付物', '位置', '要求'], [
  ['发现代码', '<code>labs/p13/*.py</code>', '<code>gen_data.py</code>、<code>discover.py</code>、<code>score.py</code>、<code>test_p13.py</code> 一次跑通'],
  ['T06 登记表', '<code>labs/p13/out/inventory.csv</code>', '10 个资产，T06 的 20 列齐全；观察名单在 <code>inventory.json</code>'],
  ['漏斗统计', '<code>REPORT.md</code>“发现过程”', '每条过滤规则过滤了多少，为什么'],
  ['破坏性验证记录', '<code>REPORT.md</code>“规则验证”', '第 5 步 4 个改动的结果'],
  ['带回企业', '<code>REPORT.md</code>“带回企业”', '每个数据源在你企业里的位置、负责人、接入方式和预计误报'],
])}
<p>REPORT.md 的结论可以这样开头：</p>
<blockquote><p>4 个来源 5 千多条记录，过滤掉已登记和噪声后归并为 10 个未登记 AI 资产，其中高风险 6 个；2 条信号低于阈值进观察名单。召回 10/10，误报 0。最依赖的外部条件是 AI 服务目录和 CMDB 的准确性。</p></blockquote>`,

/* 4 如果出错 */ `${tbl(['现象', '原因', '处理'], [
  ['<code>FileNotFoundError: ... data/cmdb.json</code>', '没先运行 <code>gen_data.py</code>', '先生成数据'],
  ['行数和本关不同', 'Python 版本过旧，或改过生成规则', '用 3.11 以上；改了规则就以自己的输出为准，但 <code>score.py</code> 仍要 10/10'],
  ['<code>score.py</code> 报“漏报”', '归并键的写法和答案不一致，例如服务名或归属前缀拼错', '看 <code>inventory.json</code> 里的 <code>merge_key</code>，对照 <code>who()</code> 的规则'],
  ['<code>score.py</code> 报“误报”', '某条过滤规则没生效', '看漏斗统计里对应的计数是不是 0'],
  ['表格软件打开 CSV 乱码', '用了不带 BOM 的编码另存', '保持 <code>utf-8-sig</code>，或用导入向导选 UTF-8'],
])}`,

/* 5 带回企业 */ `<h3>靶场里的东西对应企业里的什么</h3>
${tbl(['靶场', '生产环境', '要注意什么'], [
  ['<code>proxy.csv</code>', '安全 Web 网关或出口代理日志；TLS 不解密时只有域名和字节数', '个人设备和移动网络不经过代理；不解密就看不到上传了什么'],
  ['<code>dns.log</code>', '内部递归解析器日志', '加密 DNS（DoH）会绕过；只能说明“查过”，要和其他来源合并'],
  ['<code>oauth_grants.json</code>', '身份平台或办公套件的第三方应用授权记录', '优先查管理员同意和全组织范围授权；建议开启“用户授权需审批”；新增授权即触发评审（<code>SPM-C11</code>）'],
  ['<code>repos/</code>', '代码托管平台的全量扫描：密钥、SDK、MCP 配置（见 <a href="#s22">S22</a> <code>DEV-C1</code>、<a href="#s11">S11</a> <code>MCP-C1</code>）', '历史提交里的密钥也要扫；发现即轮换，不要只删文件'],
  ['<code>catalog.json</code>', '安全团队维护的 AI 服务域名目录，按类别区分 API、网页、文档', '新服务每周都有，目录要有负责人和更新节奏'],
  ['<code>registry.json</code>', 'S18 的 AI 资产登记表（<code>GOV-C2</code>）', '发现结果回到登记流程：登记号回填网关和证据库'],
  ['<code>cmdb.json</code>', 'CMDB、人事系统、仓库负责人（CODEOWNERS）', '归并和负责人推断的质量取决于它'],
])}
<h3>参考架构</h3>
<pre>  代理/网关日志   DNS 日志   身份平台授权   代码托管   云账号   终端管理
        │            │            │           │         │         │
        └────────────┴──── 只读连接器（安全团队账号）─────┴─────────┘
                                    │ 信号（统一字段）
                                    ▼
             AI 服务目录 ─► 发现与归并服务 ◄─ CMDB / 人事 / CODEOWNERS
             登记表 ─────►      │
                                ├─► 登记表草稿（T06）─► 负责人确认 ─► 正式登记号
                                ├─► 高风险：工单 + 网关/代理策略（阻断或引导）
                                └─► 观察名单：每周人工复核，结果回调阈值</pre>
<p>处置复用现有工单、网关和终端管理，不另建执行通道。云账号和终端两个来源本关没有模拟，生产里同样接入：云上的托管模型服务、推理端点、向量库，终端上的本地模型运行时、编码 Agent 和浏览器扩展。平台化的资产图谱、态势规则和攻击路径分析见 <a href="#s20">S20</a>。</p>
<p>落地顺序（示例）：先接代理日志和代码扫描，人工核对第一版结果；再接 DNS 和 OAuth，自动生成登记表草稿和工单；最后接云账号和终端，并按观察名单的复核结果调阈值。角色分工见 <a href="#s20">S20</a>。</p>
<h3>要量的指标</h3>
${tbl(['指标', '怎样算', '目标（示例）'], [
  ['未登记 AI 资产数', '发现脚本输出的资产数，按周', '逐月下降'],
  ['出现到登记的中位时长', '首次信号时间到获得正式登记号的时间', '30 天以内'],
  ['高风险项平均关闭时间', '高风险资产从发现到处置完成', '按漏洞管理时限'],
  ['被引导到批准工具的比例', '影子 AI 流量中改走批准工具的用户比例', '逐季提高'],
  ['观察名单转正率', '观察名单里最终确认为资产的比例', '用来调阈值；过高说明阈值太严'],
])}
<h3>常见坑</h3>
<ol><li><strong>一上来就封禁。</strong>员工会换个人设备用，数据更难管。先发现、再引导，只对高风险数据阻断。</li><li><strong>把发现结果当监控员工的工具。</strong>代理和 OAuth 记录里有个人信息；访问要授权、留痕，结果只用于安全目的，事先告知、设保留期，并和法务、人力确认（<code>SPM-C13</code>）。</li><li><strong>只报不归并。</strong>同一个应用出现在三个来源就开三张工单，负责人很快不再理会。</li><li><strong>目录没人维护。</strong>AI 服务域名目录过期，召回会悄悄下降；把“观察名单转正率”当作目录是否过期的信号。本关的 <code>_truth.json</code> 和 <code>score.py</code> 在生产里对应 <code>SPM-C12</code>：每季度在测试账号、仓库里预埋已知资产，核对召回。</li></ol>
<h3>框架对照</h3>
${tbl(['框架', '对应条目'], [
  ['OWASP LLM Top 10 2026', '<code>LLM02:2026</code> 敏感信息泄露（数据外发到未登记服务）；<code>LLM04:2026</code> 供应链（未审核的 MCP 服务器、外部模型）'],
  ['NIST AI RMF 1.0', 'GOVERN（AI 系统清单，见 S18 对 <code>GOVERN 1.6</code> 的对照）；MAP（识别 AI 系统及其数据和使用场景）'],
  ['ISO/IEC 42001:2023', '附录 A 中关于 AI 系统资源与生命周期的控制（资产清单是前提）'],
])}`,

/* 6 复盘 */ `<h3>你现在应该能讲清楚</h3>
<ul><li>为什么“用了 AI”不等于“有风险的 AI 用法”，风险要看数据级别、授权范围和凭证。</li><li>为什么过滤、归并、阈值三步决定了误报，以及每一步依赖哪份外部数据（登记表、AI 服务目录、CMDB）。</li><li>为什么同一厂商的服务会因为“是否登记”“归属是谁”得出不同结论。</li><li>T06 登记表里哪些字段能自动填，哪些必须由人补全。</li></ul>
<h3>常见误区</h3>
<ol><li><strong>按名字关键词识别 AI 应用。</strong>“Assistant”“AI”到处都是。名字只能进观察名单，进登记表要靠目录或代码证据。</li><li><strong>DNS 一次命中就开工单。</strong>一次解析可能只是点了个链接。没有阈值，工单会淹没负责人。</li><li><strong>只删代码里的密钥。</strong>密钥在提交历史里还在，必须轮换。</li></ol>
<h3>思考题</h3>
<ol><li>出口代理不解密 TLS，你只能看到域名和字节数。SH-01 的“外发 1.4 MB”还能当风险因素吗？还需要什么数据才能判断上传的是不是敏感数据？</li><li>一个 SaaS 产品悄悄上线了 AI 功能，域名没变，OAuth 授权也没变。本关的四个来源都发现不了它。你会从哪里拿到这个信号？</li><li>观察名单每周有 200 条，安全团队看不过来。你会怎样用历史复核结果自动调阈值，又怎样防止调得太松？</li></ol>`,
];
