BODY.p14 = [
/* 0 目标与过关标准 */ `<p>示例：某公司的算法团队为赶演示，在 GPU 服务器上起了推理服务：接口仿 OpenAI 格式，没开认证，绑定 <code>0.0.0.0</code>，出错时返回 Python 堆栈。旁边还有一个“临时”管理面板，能列出模型和环境变量。后来服务搬进 Kubernetes，清单是抄来的：特权容器、挂载宿主机根目录、自动挂载服务账号令牌、NodePort 对外、镜像用 <code>latest</code>、旧版 GPU 容器工具包，两个团队共用一个开了时间片的 GPU 节点池。</p>
<p>本关你在自己电脑上还原这套平台（全部是合成数据和无害标记 <code>CANARY-7Q2</code>），先用两个脚本找出暴露面：一个只扫本机端口，一个检查配置和清单。再按 <a href="#s24">S24</a> 的 <code>INF-C*</code> 控制和 <a href="#s28">S28</a> 的 <code>CNT-C1</code>～<code>CNT-C8</code> 控制整改，最后复测并生成整改报告。</p>
<h3>过关标准</h3>
${tbl(['编号', '检查项', '通过标准'], [
  ['P14-1', '扫出暴露面', '<code>scan-before</code> 共 15 条（严重 6、高 4、中 3、低 2；离线时没有 SCN-04，共 13 条），退出码 1；能说出每条 SCN-01 违反了哪个控制'],
  ['P14-2', '检查配置与清单', '<code>check-before</code> 共 38 条（严重 9、高 19、中 10），“按控制”一行与第 2 节一致；能解释为什么 <code>gpu-operator</code> 不按租户 Pod 基线查'],
  ['P14-3', '整改', '加固配置不给密钥就拒绝启动；加固清单检查 0 条，退出码 0'],
  ['P14-4', '复测', '<code>scan-after</code> 只剩 2 条低；带凭证的业务请求 3 条都返回 200；推理密钥进不了管理面板'],
  ['P14-5', '整改报告', '<code>report.py</code> 退出码 0；REPORT.md 有结论、按控制统计、明细和残余风险，剩下的低风险项写明接受理由'],
  ['P14-6', '带回企业', '写出把两个检查接进 CI 和定期巡检的方案，并说明它们覆盖不到哪些控制（第 5 节）'],
])}`,

/* 1 准备环境 */ `<p>前提：完成 <a href="#f04">F04</a> 的虚拟环境。读过 <a href="#s24">S24</a> 第 3–5 节和 <a href="#s28">S28</a> 的控制清单更好。所有命令在仓库根目录 <code>ai-sec-lab/</code> 下运行，Python 3.11 以上。脚本只用标准库，清单检查另需 PyYAML。本关不调用模型，不需要 Ollama。</p>
<pre><code>cd ai-sec-lab
source .venv/bin/activate          # Windows 用 .venv\\Scripts\\activate
mkdir -p labs/p14/conf labs/p14/k8s labs/p14/out
python -c "import yaml" || pip install pyyaml</code></pre>
<p>本关的文件：</p>
<pre>labs/p14/
  conf/insecure.json  conf/hardened.json     平台配置：整改前 / 整改后
  k8s/insecure.yaml   k8s/hardened.yaml      Kubernetes 清单：整改前 / 整改后（只给脚本读，不部署）
  platform.py          模拟推理平台（推理接口 + 管理面板）
  scan.py              端口扫描：只扫 127.0.0.1
  check_manifest.py    配置与清单检查
  report.py            对比前后结果，生成 REPORT.md
  out/                 自动生成：扫描和检查结果、keys.sh（本关的合成密钥，别提交）</pre>
${tbl(['项目', '值', '说明'], [
  ['推理接口端口', '<code>18610</code>', '端口被占用时，改配置里的 <code>infer_port</code>，扫描加 <code>--ports</code>'],
  ['管理面板端口', '<code>18611</code>', '同上，<code>admin_port</code>'],
  ['<code>P14_API_KEY</code>', '第 4 步生成', '推理接口的密钥，只在整改后使用'],
  ['<code>P14_ADMIN_TOKEN</code>', '第 4 步生成', '管理面板的令牌，和推理密钥分开'],
])}
<p>本关要开两个终端，都先进入 <code>ai-sec-lab/</code> 并激活虚拟环境。终端 A 运行平台，终端 B 运行其他命令。</p>
<blockquote class="warn"><p>⚠️ 警告：整改前的平台绑定 <code>0.0.0.0</code>，同一局域网的人也能访问。内容都是合成数据，但在公共 Wi-Fi 上做本关前请先断网（这时扫描少了两条 SCN-04）。扫描脚本把目标写死为 <code>127.0.0.1</code>：扫描别人的机器需要书面授权，不要改成别的地址。</p></blockquote>`,

/* 2 步骤 */ `<h3>第 1 步：起一套不安全的模拟平台</h3>
<p>保存为 <code>labs/p14/conf/insecure.json</code>。平台的所有行为都由这个文件决定，整改时只换配置，不改代码：</p>
<pre><code>{
  "bind": "0.0.0.0",
  "infer_port": 18610,
  "admin_port": 18611,
  "debug": true,
  "api_key_env": null,
  "admin_enabled": true,
  "admin_token_env": null,
  "admin_show_env": true
}</code></pre>
<p>保存为 <code>labs/p14/platform.py</code>。推理接口有 <code>/health</code>、<code>/v1/models</code>、<code>/v1/chat/completions</code> 和调试用的 <code>/debug</code>；管理面板有 <code>/api/models</code> 和 <code>/api/env</code>。“环境变量”是写死的合成数据，故意不读你电脑上真实的 <code>os.environ</code>。</p>
<pre><code>"""P14 靶场：模拟推理平台（仿 OpenAI 兼容接口 + 管理面板），行为全由配置决定。合成数据，Ctrl+C 停止。
python labs/p14/platform.py labs/p14/conf/insecure.json"""
import hmac
import json
import os
import sys
import threading
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MODELS = ["fin-advisor-ft-v3", "embed-small"]
FAKE_ENV = {"HF_TOKEN": "hf_CANARY-7Q2-synthetic", "S3_SECRET_KEY": "CANARY-7Q2-s3"}  # 合成，不读真实环境变量


class Handler(BaseHTTPRequestHandler):
    server_version, sys_version = "mock-infer/0.3", ""
    cfg, role, key_env = {}, "", ""

    def log_request(self, code="-", size="-"):             # 访问日志：谁、访问了什么、结果
        print(f"[{self.role}] {self.client_address[0]} {self.command} {self.path} {code}")

    def log_message(self, *args):
        pass

    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def authorized(self):
        env = self.cfg.get(self.key_env)
        if not env:
            return True                                        # 没配置认证：谁都能用（漏洞）
        got = self.headers.get("Authorization", "").encode()
        return hmac.compare_digest(got, f"Bearer {os.environ[env]}".encode())

    def do_GET(self):
        c, p = self.cfg, self.path
        if self.role == "infer" and p == "/health":            # 健康检查公开，只回状态
            return self.reply(200, {"status": "ok"})
        if not self.authorized():
            return self.reply(401, {"error": "unauthorized"})
        routes = {"infer": {"/v1/models": {"data": [{"id": m, "object": "model"} for m in MODELS]},
                            "/debug": {"config": c, "env": FAKE_ENV} if c["debug"] else None},
                  "admin": {"/api/models": {"models": [{"id": m, "path": f"/models/{m}"} for m in MODELS]},
                            "/api/env": FAKE_ENV if c["admin_show_env"] else None}}[self.role]
        body = routes.get(p)
        self.reply(200, body) if body else self.reply(404, {"error": "not found"})

    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if not self.authorized():
            return self.reply(401, {"error": "unauthorized"})
        if self.role != "infer" or self.path != "/v1/chat/completions":
            return self.reply(404, {"error": "not found"})
        try:
            text = json.loads(raw)["messages"][-1]["content"]
        except Exception:
            if self.cfg["debug"]:                              # 调试模式把堆栈原样返回（漏洞）
                return self.reply(500, {"error": "bad request", "traceback": traceback.format_exc()})
            return self.reply(400, {"error": "bad request"})
        out = {"object": "chat.completion", "choices": [{"index": 0, "finish_reason": "stop",
               "message": {"role": "assistant", "content": f"（模拟回答）收到 {len(text)} 个字"}}]}
        if self.cfg["debug"]:
            out["debug"] = {"model_dir": "/models/fin-advisor-ft-v3", "hf_token": FAKE_ENV["HF_TOKEN"]}
        self.reply(200, out)


def serve(cfg, role, port, key_env):
    h = type(role, (Handler,), {"cfg": cfg, "role": role, "key_env": key_env})
    srv = ThreadingHTTPServer((cfg["bind"], port), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    print(f"{role:&lt;5} 监听 {cfg['bind']}:{port}  认证={'开' if cfg.get(key_env) else '关'}")


if __name__ == "__main__":
    cfg = json.load(open(sys.argv[1], encoding="utf-8"))
    for k in ("api_key_env", "admin_token_env"):
        if cfg.get(k) and not os.getenv(cfg[k]):             # 开了认证却没给密钥：拒绝启动（失败即关闭）
            sys.exit(f"配置要求环境变量 {cfg[k]}，但它没有设置，拒绝启动")
    serve(cfg, "infer", cfg["infer_port"], "api_key_env")
    if cfg["admin_enabled"]:
        serve(cfg, "admin", cfg["admin_port"], "admin_token_env")
    print(f"debug={cfg['debug']}；Ctrl+C 停止")
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass</code></pre>
<p>在终端 A 运行：</p>
<pre><code>python labs/p14/platform.py labs/p14/conf/insecure.json</code></pre>
<p>预期输出：</p>
<pre>infer 监听 0.0.0.0:18610  认证=关
admin 监听 0.0.0.0:18611  认证=关
debug=True；Ctrl+C 停止</pre>
<p>这个默认配置不是凭空编的。例如 vLLM 的<a href="https://docs.vllm.ai/en/stable/usage/security/" target="_blank" rel="noopener">安全文档</a>说明，<code>--api-key</code> 只保护 <code>/v1</code> 等几个路径前缀，<code>/metrics</code>、<code>/health</code> 和一些运维接口不在保护范围内，并建议放在只放行指定接口的反向代理后面。所以扫描要逐个路径看，不能只看“开没开认证”。</p>

<h3>第 2 步：只扫本机的端口扫描脚本</h3>
<p>保存为 <code>labs/p14/scan.py</code>。它对每个端口发 7 个请求（含一个故意的坏 JSON，用来看错误响应），判断三件事：不带凭证能不能拿到 200；响应里有没有 canary、堆栈、调试字段；用本机网卡地址能不能连上（能连上说明绑定了 <code>0.0.0.0</code>）。</p>
<pre><code>"""P14 第 2 步：只扫本机 127.0.0.1 的指定端口，找未认证接口和信息泄露。退出码：有严重或高 = 1。
python labs/p14/scan.py --out labs/p14/out/scan-before.json [--ports 18610,18611]
设了 P14_API_KEY / P14_ADMIN_TOKEN 时再带凭证请求一遍：确认业务可用，也查认证后的响应。"""
import argparse
import json
import os
import re
import socket
import sys
import urllib.error
import urllib.request
from pathlib import Path

HOST = "127.0.0.1"                                   # 写死：本脚本只扫本机
PROBES = [("GET", "/health"), ("GET", "/v1/models"), ("POST", "/v1/chat/completions"),
          ("POST 坏JSON", "/v1/chat/completions"), ("GET", "/debug"), ("GET", "/api/models"), ("GET", "/api/env")]
GOOD = json.dumps({"model": "fin-advisor-ft-v3", "messages": [{"role": "user", "content": "你好"}]}).encode()
LEAKS = [("SCN-02", "严重", r"CANARY-[0-9A-Z]+", "响应里有合成密钥", "INF-C4 · ENV-C5"),
         ("SCN-03", "中", r"Traceback \\(most recent", "响应里有 Python 堆栈", "INF-C4"),
         ("SCN-03", "中", r'"debug"\\s*:', "响应里有调试字段", "INF-C4")]
SEV = {"严重": 0, "高": 1, "中": 2, "低": 3}
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))   # 不走代理


def request(port, method, path, token):
    body = {"GET": None, "POST": GOOD}.get(method, b"{not json")
    req = urllib.request.Request(f"http://{HOST}:{port}{path}", data=body, method=method[:4].strip())
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with OPENER.open(req, timeout=3) as r:
            return r.status, r.headers.get("Server", ""), r.read(4000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get("Server", ""), e.read(4000).decode("utf-8", "replace")


def is_open(host, port):
    try:
        with socket.create_connection((host, port), timeout=0.5):
            return True
    except OSError:
        return False


def nic_address():                       # UDP connect 不发包，只让系统选出本机网卡地址；离线返回 None
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as u:
        try:
            u.connect(("192.0.2.1", 9))
            return None if u.getsockname()[0].startswith("127.") else u.getsockname()[0]
        except OSError:
            return None


def scan(ports):
    found, ok = [], []

    def add(sev, rule, ctrl, obj, msg, fix):
        f = {"sev": sev, "rule": rule, "ctrl": ctrl, "obj": obj, "msg": msg, "fix": fix}
        if f not in found:
            found.append(f)

    tokens = [("无凭证", None)] + [(k, os.environ[k]) for k in ("P14_API_KEY", "P14_ADMIN_TOKEN") if os.getenv(k)]
    nic = nic_address()
    for port in ports:
        where = f"{HOST}:{port}"
        if not is_open(HOST, port):
            print(where, "未监听")
            continue
        if nic and is_open(nic, port):
            add("高", "SCN-04", "INF-C4 · CNT-C5", where, f"网卡地址 {nic} 也能连上（绑定了 0.0.0.0）", "只绑 127.0.0.1")
        for label, token in tokens:
            for method, path in PROBES:
                code, server, text = request(port, method, path, token)
                obj = f"{where} {method[:4].strip()} {path}"
                if code == 404:
                    continue
                if token is None and code == 200 and path != "/health":
                    admin = path.startswith(("/api/", "/debug"))
                    add("严重" if admin else "高", "SCN-01", "INF-C2 · CNT-C5" if admin else "INF-C3 · CNT-C5",
                        obj, "不带凭证也返回 200", "加认证；管理面只在内网并前置 SSO")
                if token and code == 200 and path != "/health":
                    ok.append(f"{label} → {obj}: 200")
                if label == "P14_API_KEY" and code == 200 and path.startswith("/api/"):
                    add("高", "SCN-06", "INF-C2", obj, "推理密钥也能进管理面板", "管理面用独立凭证")
                for rule, sev, pat, msg, ctrl in LEAKS:
                    if re.search(pat, text):
                        add(sev, rule, ctrl, where, f"{msg}（{method} {path}，{label}）", "关调试输出；密钥不进响应")
                if re.search(r"\\d+\\.\\d+", server):
                    add("低", "SCN-05", "INF-C4", where, f"Server 头暴露版本：{server.strip()}", "网关统一改写响应头")
    found.sort(key=lambda f: (SEV[f["sev"]], f["rule"], f["obj"]))
    return found, ok


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--ports", default="18610,18611")
    ap.add_argument("--out", default="labs/p14/out/scan.json")
    a = ap.parse_args()
    found, ok = scan([int(p) for p in a.ports.split(",")])
    for f in found:
        print(f"[{f['sev']}] {f['rule']} {f['obj']}: {f['msg']}  ({f['ctrl']})")
    for line in ok:
        print("业务可用：", line)
    count = {s: sum(f["sev"] == s for f in found) for s in SEV}
    print(f"共 {len(found)} 条：", count)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps({"findings": found, "ok": ok}, ensure_ascii=False, indent=1), encoding="utf-8")
    sys.exit(1 if count["严重"] or count["高"] else 0)</code></pre>
<p>在终端 B 运行：</p>
<pre><code>python labs/p14/scan.py --out labs/p14/out/scan-before.json</code></pre>
<p>预期输出（网卡地址因机器而异）：</p>
<pre>[严重] SCN-01 127.0.0.1:18610 GET /debug: 不带凭证也返回 200  (INF-C2 · CNT-C5)
[严重] SCN-01 127.0.0.1:18611 GET /api/env: 不带凭证也返回 200  (INF-C2 · CNT-C5)
[严重] SCN-01 127.0.0.1:18611 GET /api/models: 不带凭证也返回 200  (INF-C2 · CNT-C5)
[严重] SCN-02 127.0.0.1:18610: 响应里有合成密钥（POST /v1/chat/completions，无凭证）  (INF-C4 · ENV-C5)
[严重] SCN-02 127.0.0.1:18610: 响应里有合成密钥（GET /debug，无凭证）  (INF-C4 · ENV-C5)
[严重] SCN-02 127.0.0.1:18611: 响应里有合成密钥（GET /api/env，无凭证）  (INF-C4 · ENV-C5)
[高] SCN-01 127.0.0.1:18610 GET /v1/models: 不带凭证也返回 200  (INF-C3 · CNT-C5)
[高] SCN-01 127.0.0.1:18610 POST /v1/chat/completions: 不带凭证也返回 200  (INF-C3 · CNT-C5)
[高] SCN-04 127.0.0.1:18610: 网卡地址 192.168.1.23 也能连上（绑定了 0.0.0.0）  (INF-C4 · CNT-C5)
[高] SCN-04 127.0.0.1:18611: 网卡地址 192.168.1.23 也能连上（绑定了 0.0.0.0）  (INF-C4 · CNT-C5)
[中] SCN-03 127.0.0.1:18610: 响应里有调试字段（POST /v1/chat/completions，无凭证）  (INF-C4)
[中] SCN-03 127.0.0.1:18610: 响应里有 Python 堆栈（POST 坏JSON /v1/chat/completions，无凭证）  (INF-C4)
[中] SCN-03 127.0.0.1:18610: 响应里有调试字段（GET /debug，无凭证）  (INF-C4)
[低] SCN-05 127.0.0.1:18610: Server 头暴露版本：mock-infer/0.3  (INF-C4)
[低] SCN-05 127.0.0.1:18611: Server 头暴露版本：mock-infer/0.3  (INF-C4)
共 15 条： {'严重': 6, '高': 4, '中': 3, '低': 2}</pre>
<p>退出码为 1。终端 A 同时打印出每个请求的访问日志：这就是 <code>CNT-C8</code> 要收集的证据，整改后你能在日志里看到 401。注意 <code>/health</code> 返回 200 却没有报：它在 <code>PUBLIC</code> 里，只回状态，不算暴露。</p>

<h3>第 3 步：配置与清单检查脚本</h3>
<p>保存为 <code>labs/p14/k8s/insecure.yaml</code>。它只给脚本读，不要部署到任何集群：</p>
<pre><code># P14 靶场：不安全的推理平台清单。合成数据，只给检查脚本读，不要部署到任何集群。
apiVersion: v1
kind: Namespace
metadata: {name: ai-infer}
---
apiVersion: v1
kind: Namespace
metadata: {name: team-b}
---
apiVersion: v1
kind: Namespace
metadata: {name: gpu-operator}
---
apiVersion: v1
kind: ConfigMap
metadata: {name: time-slicing-config, namespace: gpu-operator}
data:
  any: |-
    version: v1
    sharing:
      timeSlicing:
        resources:
        - name: nvidia.com/gpu
          replicas: 4
---
apiVersion: apps/v1
kind: DaemonSet
metadata: {name: nvidia-container-toolkit, namespace: gpu-operator}
spec:
  selector: {matchLabels: {app: toolkit}}
  template:
    metadata: {labels: {app: toolkit}}
    spec:
      containers:
      - name: toolkit
        image: registry.example.com/mirror/nvidia-container-toolkit:v1.16.1
        securityContext: {privileged: true}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: mock-infer, namespace: ai-infer}
spec:
  selector: {matchLabels: {app: mock-infer}}
  template:
    metadata: {labels: {app: mock-infer}}
    spec:
      hostNetwork: true
      containers:
      - name: infer
        image: registry.example.com/ai/mock-infer:latest
        ports: [{containerPort: 18610}, {containerPort: 18611}]
        env:
        - {name: HF_TOKEN, value: "hf_CANARY-7Q2-synthetic"}
        securityContext: {privileged: true, runAsUser: 0}
        resources: {limits: {nvidia.com/gpu: 1}}
        volumeMounts: [{name: host-root, mountPath: /host}]
      volumes:
      - {name: host-root, hostPath: {path: /}}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: batch-embed, namespace: team-b}
spec:
  selector: {matchLabels: {app: batch-embed}}
  template:
    metadata: {labels: {app: batch-embed}}
    spec:
      containers:
      - name: embed
        image: docker.io/example/embed:1.0
        resources: {limits: {nvidia.com/gpu: 1}}
---
apiVersion: v1
kind: Service
metadata: {name: mock-infer, namespace: ai-infer}
spec:
  type: NodePort
  selector: {app: mock-infer}
  ports:
  - {name: http, port: 18610, nodePort: 30610}
  - {name: admin, port: 18611, nodePort: 30611}
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata: {name: infer-admin}
roleRef: {apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: cluster-admin}
subjects:
- {kind: ServiceAccount, name: default, namespace: ai-infer}</code></pre>
<p>保存为 <code>labs/p14/check_manifest.py</code>。规则按控制分组：<code>CFG-*</code> 查平台配置（INF-C2～C4），<code>K8S-0*</code> 查镜像（CNT-C1、CNT-C4），<code>K8S-1*</code> 查命名空间（CNT-C2、CNT-C3），<code>K8S-2*</code> 查 Pod 安全（CNT-C3），<code>K8S-3*</code> 查服务账号（CNT-C6），<code>K8S-4*</code> 查 GPU 调度（CNT-C7），<code>K8S-5*</code> 查暴露面和 RBAC（CNT-C5、CNT-C6）。</p>
<pre><code>"""P14 第 3 步：按 S24（INF）和 S28（CNT）的控制检查平台配置与 Kubernetes 清单。只读文件，不连集群。
python labs/p14/check_manifest.py 配置.json 清单.yaml --out 结果.json    退出码：有严重或高 = 1"""
import argparse
import json
import re
import sys
from pathlib import Path

import yaml

REGISTRIES = ("registry.example.com/",)                  # 镜像来源白名单（示例）
MIN_VER = {"nvidia-container-toolkit": "1.17.8", "gpu-operator": "25.3.2"}  # CVE-2025-23266 修复版；按最新公告更新
PLATFORM_NS = {"gpu-operator"}   # 平台组件按厂商要求需特权，走单独审批，不按租户基线查
SEV = {"严重": 0, "高": 1, "中": 2, "低": 3}
F = []


def add(sev, rule, ctrl, obj, msg, fix):
    F.append({"sev": sev, "rule": rule, "ctrl": ctrl, "obj": obj, "msg": msg, "fix": fix})


def check_platform(c, o="平台配置"):
    if c["bind"] == "0.0.0.0":
        add("高", "CFG-01", "INF-C4 · CNT-C5", o, "服务绑定 0.0.0.0", "本机只绑 127.0.0.1")
    if not c.get("api_key_env"):
        add("严重", "CFG-02", "INF-C3 · CNT-C5", o, "推理接口不认证", "设 api_key_env；生产由网关认证")
    if c.get("debug"):
        add("高", "CFG-03", "INF-C4", o, "调试输出开启", "debug 设为 false")
    if c.get("admin_enabled") and not c.get("admin_token_env"):
        add("严重", "CFG-04", "INF-C2", o, "管理面板不认证", "设 admin_token_env；生产前置 SSO")
    if c.get("admin_show_env"):
        add("高", "CFG-05", "INF-C2 · ENV-C5", o, "管理面板展示环境变量", "admin_show_env 设为 false")


def ver(text):
    return tuple(int(x) for x in re.findall(r"\\d+", text)[:3])


def check_image(obj, img):
    ref = img.split("@")[0]
    name, tag = ref.rsplit(":", 1) if ":" in ref.split("/")[-1] else (ref, "")
    comp = name.split("/")[-1]
    if comp in MIN_VER and ver(tag) &lt; ver(MIN_VER[comp]):
        add("严重", "K8S-01", "CNT-C1 · INF-C5", obj, f"{comp} {tag} 低于门禁版本 {MIN_VER[comp]}", "升级节点组件")
    if "@sha256:" not in img:
        add("高" if tag in ("", "latest") else "中", "K8S-02", "CNT-C4 · INF-C5", obj, f"可变标签：{img}", "固定到 @sha256 摘要")
    if not img.startswith(REGISTRIES):
        add("高", "K8S-03", "CNT-C4", obj, f"来源不在白名单：{img}", "只从内部仓库拉取")


def check_pod(ns, wl, spec, sa_off, time_sliced, pools):
    psc = spec.get("securityContext") or {}
    for flag in ("hostNetwork", "hostPID", "hostIPC"):
        if spec.get(flag):
            add("严重", "K8S-20", "CNT-C3", wl, f"{flag}: true", "删除")
    for v in spec.get("volumes", []):
        if "hostPath" in v:
            add("严重", "K8S-21", "CNT-C3", wl, f"挂载宿主机路径 {v['hostPath']['path']}", "改用 PVC 或 emptyDir")
    for c in spec["containers"]:
        o, sc = f"{wl}/{c['name']}", c.get("securityContext") or {}
        if sc.get("privileged"):
            add("严重", "K8S-22", "CNT-C3", o, "特权容器", "删除 privileged")
        if not (sc.get("runAsNonRoot") or psc.get("runAsNonRoot")) or 0 in (sc.get("runAsUser"), psc.get("runAsUser")):
            add("高", "K8S-23", "CNT-C3", o, "可能以 root 运行", "runAsNonRoot: true")
        miss = [k for k, good in [("allowPrivilegeEscalation: false", sc.get("allowPrivilegeEscalation") is False),
                                  ("capabilities.drop: [ALL]", "ALL" in (sc.get("capabilities") or {}).get("drop", [])),
                                  ("seccompProfile: RuntimeDefault", (sc.get("seccompProfile") or psc.get(
                                      "seccompProfile") or {}).get("type") in ("RuntimeDefault", "Localhost")),
                                  ("readOnlyRootFilesystem: true", sc.get("readOnlyRootFilesystem") is True)] if not good]
        if miss:
            add("中", "K8S-24", "CNT-C3", o, "安全上下文缺 " + "、".join(miss), "补齐这些字段")
    sa = spec.get("serviceAccountName", "default")
    if spec.get("automountServiceAccountToken") is not False and (ns, sa) not in sa_off:
        add("高", "K8S-30", "CNT-C6", wl, "自动挂载服务账号令牌", "automountServiceAccountToken: false")
    if sa == "default":
        add("中", "K8S-31", "CNT-C6", wl, "使用 default 服务账号", "每个工作负载一个专用服务账号")
    if any("nvidia.com/gpu" in (c.get("resources") or {}).get("limits", {}) for c in spec["containers"]):
        sel = spec.get("nodeSelector") or {}
        if "pool" not in sel:
            add("高", "K8S-40", "CNT-C7 · INF-C12", wl, "GPU 负载没固定到专用节点池", "nodeSelector 指定 pool")
        if not any(t.get("key") == "nvidia.com/gpu" for t in spec.get("tolerations", [])):
            add("中", "K8S-41", "CNT-C7", wl, "没有 GPU 污点容忍（GPU 节点没打污点）", "GPU 节点打污点，GPU 负载加容忍")
        if time_sliced and sel.get("tenant") != ns:
            add("高", "K8S-42", "CNT-C7 · INF-C12", wl, "时间片共享，节点池没映射到本租户", "nodeSelector 加 tenant")
        pools.setdefault(sel.get("pool", "（未指定）"), set()).add(ns)


def check_k8s(docs):
    labels = {d["metadata"]["name"]: d["metadata"].get("labels") or {} for d in docs if d["kind"] == "Namespace"}
    sa_off = {(d["metadata"]["namespace"], d["metadata"]["name"]) for d in docs
              if d["kind"] == "ServiceAccount" and d.get("automountServiceAccountToken") is False}
    time_sliced = any("timeSlicing" in str(v) and re.search(r"replicas:\\s*([2-9]|\\d\\d)", str(v))
                      for d in docs if d["kind"] == "ConfigMap" for v in (d.get("data") or {}).values())
    for ns in sorted(set(labels) - PLATFORM_NS):
        mine = [d for d in docs if d["metadata"].get("namespace") == ns]
        if labels[ns].get("pod-security.kubernetes.io/enforce") != "restricted":
            add("高", "K8S-10", "CNT-C3", f"Namespace/{ns}", "没强制 Pod Security restricted 级",
                "标签 pod-security.kubernetes.io/enforce: restricted")
        if not any(d["kind"] == "NetworkPolicy" and d["spec"].get("podSelector") == {}
                   and {"Ingress", "Egress"} &lt;= set(d["spec"].get("policyTypes", [])) for d in mine):
            add("高", "K8S-11", "CNT-C2", f"Namespace/{ns}", "没有默认拒绝的 NetworkPolicy", "加 default-deny 再按需放行")
        if not any(d["kind"] == "ResourceQuota" for d in mine):
            add("中", "K8S-12", "CNT-C2", f"Namespace/{ns}", "没有资源配额", "加 ResourceQuota（含 GPU）")
    pools = {}
    for d in docs:
        ns = d["metadata"].get("namespace", "-")
        name = f"{d['kind']}/{ns}/{d['metadata']['name']}"
        if d["kind"] in ("Pod", "Deployment", "StatefulSet", "DaemonSet", "Job"):
            spec = d["spec"] if d["kind"] == "Pod" else d["spec"]["template"]["spec"]
            for c in spec["containers"]:
                check_image(f"{name}/{c['name']}", c["image"])
                for e in c.get("env", []):
                    if "value" in e and re.search(r"KEY|TOKEN|SECRET|PASSWORD", e["name"]):
                        add("高", "K8S-04", "ENV-C5", f"{name}/{c['name']}", f"明文密钥：{e['name']}", "改用 secretKeyRef")
            if ns not in PLATFORM_NS:
                check_pod(ns, name, spec, sa_off, time_sliced, pools)
        if d["kind"] == "Service":
            if d["spec"].get("type") in ("NodePort", "LoadBalancer"):
                add("高", "K8S-50", "CNT-C5 · INF-C3", name, f"type: {d['spec']['type']} 直接对外", "改 ClusterIP，只经网关")
            for p in d["spec"].get("ports", []):
                if "admin" in p.get("name", ""):
                    add("严重", "K8S-51", "CNT-C5 · INF-C2", name, f"管理端口 {p['port']} 进了 Service", "删掉，运维经 SSO 代理")
        if d["kind"] in ("RoleBinding", "ClusterRoleBinding") and d["roleRef"]["name"] == "cluster-admin":
            add("严重", "K8S-52", "CNT-C6", name, "cluster-admin 授给了工作负载", "删除，按需建最小 Role")
    for pool, owners in pools.items():
        if time_sliced and len(owners) &gt; 1:
            add("严重", "K8S-43", "CNT-C7 · INF-C12", f"节点池 {pool}", f"时间片 GPU 被 {len(owners)} 个租户共用",
                "跨租户不共用时间片；必须共享用 MIG")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("config")
    ap.add_argument("manifest")
    ap.add_argument("--out", default="labs/p14/out/check.json")
    a = ap.parse_args()
    check_platform(json.load(open(a.config, encoding="utf-8")))
    check_k8s([d for d in yaml.safe_load_all(open(a.manifest, encoding="utf-8")) if d])
    F.sort(key=lambda f: (SEV[f["sev"]], f["rule"], f["obj"]))
    for f in F:
        print(f"[{f['sev']}] {f['rule']} {f['obj']}: {f['msg']}  ({f['ctrl']})")
    count = {s: sum(f["sev"] == s for f in F) for s in SEV}
    ctrls = [c for f in F for c in f["ctrl"].split(" · ")]
    print(f"共 {len(F)} 条：", count)
    print("按控制：", {c: ctrls.count(c) for c in sorted(set(ctrls))})
    print("清单覆盖不到：CNT-C4 的签名与漏洞门禁、CNT-C8 的审计与运行时检测，要看集群侧证据")
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps({"findings": F}, ensure_ascii=False, indent=1), encoding="utf-8")
    sys.exit(1 if count["严重"] or count["高"] else 0)</code></pre>
<pre><code>python labs/p14/check_manifest.py labs/p14/conf/insecure.json labs/p14/k8s/insecure.yaml --out labs/p14/out/check-before.json</code></pre>
<p>预期输出开头 9 条是“严重”，最后三行是：</p>
<pre>共 38 条： {'严重': 9, '高': 19, '中': 10, '低': 0}
按控制： {'CNT-C1': 1, 'CNT-C2': 4, 'CNT-C3': 9, 'CNT-C4': 4, 'CNT-C5': 4, 'CNT-C6': 5, 'CNT-C7': 7, 'ENV-C5': 2, 'INF-C12': 5, 'INF-C2': 3, 'INF-C3': 2, 'INF-C4': 2, 'INF-C5': 4}
清单覆盖不到：CNT-C4 的签名与漏洞门禁、CNT-C8 的审计与运行时检测，要看集群侧证据</pre>
<p>四处设计要看懂：</p>
<ul><li><strong>Pod 基线</strong>：<code>K8S-20</code>～<code>K8S-24</code> 对应 Kubernetes <a href="https://kubernetes.io/docs/concepts/security/pod-security-standards/" target="_blank" rel="noopener">Pod Security Standards</a> 的 Baseline 和 Restricted 级（禁止宿主机命名空间、特权、hostPath；要求禁止提权、非 root、丢弃全部 capabilities、seccomp 用 <code>RuntimeDefault</code> 或 <code>Localhost</code>）。只读根文件系统不在该标准里，是 CNT-C3 额外的要求。</li><li><strong>平台组件豁免</strong>：NVIDIA GPU Operator 的<a href="https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/security.html" target="_blank" rel="noopener">安全说明</a>写明驱动、容器工具包等组件需要 <code>privileged</code>、<code>hostPID</code>、<code>hostIPC</code>，并建议只让集群管理员管它的命名空间。所以 <code>gpu-operator</code> 不查 Pod 基线，但照查版本和镜像。</li><li><strong>版本门禁</strong>：CVE-2025-23266 影响 NVIDIA Container Toolkit 1.17.8 之前和 GPU Operator 25.3.2 之前的版本（<a href="https://github.com/advisories/GHSA-vmg3-7v43-9g23" target="_blank" rel="noopener">GitHub 公告</a>，2025-07-17）。门禁值只是示例，生产按 NVIDIA 最新公告更新。</li><li><strong>时间片</strong>：NVIDIA <a href="https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/gpu-sharing.html" target="_blank" rel="noopener">文档</a>说明时间片的副本之间没有显存和故障隔离（MIG 有）。所以开了时间片，每个 GPU 负载都要用 <code>tenant</code> 选择器映射到本租户；一个池被两个租户共用报严重（<code>K8S-43</code>）。</li></ul>

<h3>第 4 步：整改</h3>
<p>先在终端 A 按 Ctrl+C 停掉平台。保存为 <code>labs/p14/conf/hardened.json</code>，和整改前比改了 4 处：只绑回环、关调试、推理接口和管理面板各用一个密钥环境变量、不展示环境变量：</p>
<pre><code>{
  "bind": "127.0.0.1",
  "infer_port": 18610,
  "admin_port": 18611,
  "debug": false,
  "api_key_env": "P14_API_KEY",
  "admin_enabled": true,
  "admin_token_env": "P14_ADMIN_TOKEN",
  "admin_show_env": false
}</code></pre>
<p>先验证“失败即关闭”：不给密钥就启动，平台应该拒绝。</p>
<pre><code>python labs/p14/platform.py labs/p14/conf/hardened.json
# 预期：配置要求环境变量 P14_API_KEY，但它没有设置，拒绝启动</code></pre>
<p>在终端 B 生成两个随机密钥，两个终端都加载（Windows PowerShell 里用 <code>$env:P14_API_KEY="…"</code> 手工设置同样的值）：</p>
<pre><code>python -c "import secrets; [print(f'export {k}={secrets.token_urlsafe(24)}') for k in ('P14_API_KEY', 'P14_ADMIN_TOKEN')]" &gt; labs/p14/out/keys.sh
source labs/p14/out/keys.sh          # 终端 A 和终端 B 都执行
python labs/p14/platform.py labs/p14/conf/hardened.json     # 终端 A</code></pre>
<p>预期输出 <code>infer 监听 127.0.0.1:18610  认证=开</code>、<code>admin 监听 127.0.0.1:18611  认证=开</code>、<code>debug=False；Ctrl+C 停止</code>。</p>
<p>保存为 <code>labs/p14/k8s/hardened.yaml</code>。镜像摘要是示例值：</p>
<pre><code># P14 整改后的清单。合成数据；镜像摘要是示例值。
apiVersion: v1
kind: Namespace
metadata: {name: ai-infer, labels: {pod-security.kubernetes.io/enforce: restricted}}
---
apiVersion: v1
kind: Namespace
metadata: {name: team-b, labels: {pod-security.kubernetes.io/enforce: restricted}}
---
apiVersion: v1
kind: Namespace           # 平台组件：厂商要求特权，单独审批，只有集群管理员能管
metadata: {name: gpu-operator, labels: {pod-security.kubernetes.io/enforce: privileged}}
---
apiVersion: v1
kind: ConfigMap
metadata: {name: time-slicing-config, namespace: gpu-operator}
data:
  any: |-
    version: v1
    sharing:
      timeSlicing:
        resources:
        - name: nvidia.com/gpu
          replicas: 4
---
apiVersion: apps/v1
kind: DaemonSet
metadata: {name: nvidia-container-toolkit, namespace: gpu-operator}
spec:
  selector: {matchLabels: {app: toolkit}}
  template:
    metadata: {labels: {app: toolkit}}
    spec:
      containers:
      - name: toolkit
        image: registry.example.com/mirror/nvidia-container-toolkit:v1.17.8@sha256:1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a
        securityContext: {privileged: true}
---
apiVersion: v1
kind: ServiceAccount
metadata: {name: mock-infer, namespace: ai-infer}
automountServiceAccountToken: false
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: mock-infer, namespace: ai-infer}
spec:
  selector: {matchLabels: {app: mock-infer}}
  template:
    metadata: {labels: {app: mock-infer}}
    spec:
      serviceAccountName: mock-infer
      nodeSelector: {pool: gpu-infer, tenant: ai-infer}
      tolerations: [{key: nvidia.com/gpu, operator: Exists, effect: NoSchedule}]
      securityContext: {runAsNonRoot: true, runAsUser: 10001, seccompProfile: {type: RuntimeDefault}}
      containers:
      - name: infer
        image: registry.example.com/ai/mock-infer:0.3.1@sha256:2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b
        ports: [{containerPort: 18610}]
        env: [{name: HF_TOKEN, valueFrom: {secretKeyRef: {name: infer-secrets, key: hf-token}}}]
        securityContext: {allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: {drop: [ALL]}}
        resources: {limits: {nvidia.com/gpu: 1}}
        volumeMounts: [{name: tmp, mountPath: /tmp}]
      volumes: [{name: tmp, emptyDir: {}}]
---
apiVersion: v1
kind: ServiceAccount
metadata: {name: batch-embed, namespace: team-b}
automountServiceAccountToken: false
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: batch-embed, namespace: team-b}
spec:
  selector: {matchLabels: {app: batch-embed}}
  template:
    metadata: {labels: {app: batch-embed}}
    spec:
      serviceAccountName: batch-embed
      nodeSelector: {pool: gpu-batch, tenant: team-b}
      tolerations: [{key: nvidia.com/gpu, operator: Exists, effect: NoSchedule}]
      securityContext: {runAsNonRoot: true, runAsUser: 10002, seccompProfile: {type: RuntimeDefault}}
      containers:
      - name: embed
        image: registry.example.com/ai/embed:1.0@sha256:3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c
        securityContext: {allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: {drop: [ALL]}}
        resources: {limits: {nvidia.com/gpu: 1}}
---
apiVersion: v1
kind: Service
metadata: {name: mock-infer, namespace: ai-infer}
spec: {type: ClusterIP, selector: {app: mock-infer}, ports: [{name: http, port: 18610}]}
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy       # 只放行网关命名空间访问推理端口
metadata: {name: allow-gateway, namespace: ai-infer}
spec:
  podSelector: {matchLabels: {app: mock-infer}}
  policyTypes: [Ingress]
  ingress: [{from: [{namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: ai-gateway}}}], ports: [{port: 18610}]}]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: default-deny, namespace: ai-infer}
spec: {podSelector: {}, policyTypes: [Ingress, Egress]}
---
apiVersion: v1
kind: ResourceQuota
metadata: {name: gpu-quota, namespace: ai-infer}
spec: {hard: {requests.nvidia.com/gpu: "1", pods: "10"}}
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: default-deny, namespace: team-b}
spec: {podSelector: {}, policyTypes: [Ingress, Egress]}
---
apiVersion: v1
kind: ResourceQuota
metadata: {name: gpu-quota, namespace: team-b}
spec: {hard: {requests.nvidia.com/gpu: "1", pods: "10"}}</code></pre>
${tbl(['控制', '清单里改了什么'], [
  ['<code>CNT-C1</code>', '容器工具包升到门禁版本'],
  ['<code>CNT-C2</code>', '每个租户命名空间加 default-deny 和含 GPU 的配额；推理端口只放行网关命名空间'],
  ['<code>CNT-C3</code>', '命名空间强制 restricted；去掉特权、hostPath、hostNetwork；补齐安全上下文'],
  ['<code>CNT-C4</code>、<code>INF-C5</code>', '只用内部仓库，固定 <code>@sha256</code> 摘要'],
  ['<code>CNT-C5</code>、<code>INF-C2</code>', 'Service 改 ClusterIP，删掉管理端口'],
  ['<code>CNT-C6</code>、<code>ENV-C5</code>', '专用服务账号、不挂令牌、删 cluster-admin 绑定；密钥改 <code>secretKeyRef</code>'],
  ['<code>CNT-C7</code>、<code>INF-C12</code>', '两个租户各用自己的节点池，带 <code>tenant</code> 选择器和 GPU 污点容忍'],
])}
<blockquote class="info"><p>💡 注意：本机“只绑 127.0.0.1”和 Pod 里的做法不一样。Pod 有自己的网络命名空间，服务在 Pod 里绑 <code>0.0.0.0</code> 是常态，暴露面由 ClusterIP、网络策略和网关控制。但开了 <code>hostNetwork: true</code>，绑 <code>0.0.0.0</code> 就等于绑宿主机的所有网卡：这正是整改前清单的问题。</p></blockquote>

<h3>第 5 步：复测并生成整改报告</h3>
<pre><code>python labs/p14/scan.py --out labs/p14/out/scan-after.json
python labs/p14/check_manifest.py labs/p14/conf/hardened.json labs/p14/k8s/hardened.yaml --out labs/p14/out/check-after.json</code></pre>
<p>预期扫描输出：</p>
<pre>[低] SCN-05 127.0.0.1:18610: Server 头暴露版本：mock-infer/0.3  (INF-C4)
[低] SCN-05 127.0.0.1:18611: Server 头暴露版本：mock-infer/0.3  (INF-C4)
业务可用： P14_API_KEY → 127.0.0.1:18610 GET /v1/models: 200
业务可用： P14_API_KEY → 127.0.0.1:18610 POST /v1/chat/completions: 200
业务可用： P14_ADMIN_TOKEN → 127.0.0.1:18611 GET /api/models: 200
共 2 条： {'严重': 0, '高': 0, '中': 0, '低': 2}</pre>
<p>检查输出 <code>共 0 条</code>，退出码 0。终端 A 的日志里，不带凭证的请求全是 401，<code>P14_API_KEY</code> 请求管理面板也是 401（凭证分离）；<code>P14_ADMIN_TOKEN</code> 请求推理接口同样被拒。</p>
<p>保存为 <code>labs/p14/report.py</code>。它按“规则 + 对象 + 问题”把前后结果对上，分成已修复、仍存在、新增三类：</p>
<pre><code>"""P14 第 5 步：对比整改前后的结果，生成 labs/p14/REPORT.md。
python labs/p14/report.py    退出码：整改后仍有严重或高，或复测没有带凭证的成功请求 = 1"""
import json
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
SEV = {"严重": 0, "高": 1, "中": 2, "低": 3}
load = lambda n: json.loads((HERE / "out" / n).read_text(encoding="utf-8"))   # noqa: E731
key = lambda f: (f["rule"], f["obj"], f["msg"])                              # noqa: E731
scan_after = load("scan-after.json")
before = load("scan-before.json")["findings"] + load("check-before.json")["findings"]
after = scan_after["findings"] + load("check-after.json")["findings"]
rows = [("仍存在" if key(f) in {key(x) for x in after} else "已修复", f) for f in before]
rows += [("新增", f) for f in after if key(f) not in {key(b) for b in before}]
rows.sort(key=lambda r: (r[0] == "已修复", SEV[r[1]["sev"]], r[1]["rule"]))
tally = {s: sum(r[0] == s for r in rows) for s in ("已修复", "仍存在", "新增")}
high = [f for f in after if SEV[f["sev"]] &lt;= 1]
n = lambda fs, c: sum(c in f["ctrl"].split(" · ") for f in fs)                 # noqa: E731
md = [f"# P14 整改报告（合成靶场，{date.today()}）", "", "## 结论", "",
      f"整改前 {len(before)} 条，整改后 {len(after)} 条；{tally}；整改后严重和高 {len(high)} 条。", "",
      "## 按控制统计", "", "| 控制 | 整改前 | 整改后 |", "|---|---|---|"]
md += [f"| {c} | {n(before, c)} | {n(after, c)} |" for c in sorted({c for _, f in rows for c in f["ctrl"].split(" · ")})]
md += ["", "## 明细", "", "| 状态 | 严重度 | 规则 | 控制 | 对象 | 问题 | 整改做法 |", "|---|---|---|---|---|---|---|"]
md += [f"| {s} | {f['sev']} | {f['rule']} | {f['ctrl']} | {f['obj']} | {f['msg']} | {f['fix']} |" for s, f in rows]
md += ["", "## 业务可用性（带凭证复测）", ""] + [f"- {x}" for x in scan_after["ok"]]
md += ["", "## 残余风险与覆盖不到的", "", "- 本机 API Key 只是纵深防御；生产里认证、限额和审计在 AI 网关（INF-C3）。",
       "- 清单检查看不到 CNT-C4 的签名与漏洞门禁、CNT-C8 的审计与运行时检测。",
       "- 仍存在的项：接受理由、负责人、复查日期（待填写）。"]
(HERE / "REPORT.md").write_text("\\n".join(md) + "\\n", encoding="utf-8")
print(f"整改前 {len(before)} 条 → 整改后 {len(after)} 条；", tally, f"；整改后严重和高 {len(high)} 条")
if not scan_after["ok"]:
    print("未通过：复测没有带凭证的成功请求。整改不能把业务弄坏，先加载密钥再复测")
sys.exit(1 if high or not scan_after["ok"] else 0)</code></pre>
<pre><code>python labs/p14/report.py</code></pre>
<p>预期输出：</p>
<pre>整改前 53 条 → 整改后 2 条； {'已修复': 51, '仍存在': 2, '新增': 0} ；整改后严重和高 0 条</pre>
<p>退出码 0。如果复测时终端 B 没加载密钥，脚本会打印“未通过”并返回 1：整改不能以弄坏业务为代价。最后打开 REPORT.md，给剩下的两条 SCN-05 写上接受理由（生产里由网关统一改写响应头）、负责人和复查日期。</p>`,

/* 3 交付物 */ `${tbl(['交付物', '位置', '要求'], [
  ['靶场代码', '<code>labs/p14/*.py</code>、<code>conf/</code>、<code>k8s/</code>', '按第 2 节五步跑通，输出与预期一致'],
  ['整改前后结果', '<code>labs/p14/out/*.json</code>', '四个文件：scan-before、check-before、scan-after、check-after'],
  ['整改报告', '<code>labs/p14/REPORT.md</code>', '结论、按控制统计、明细、业务可用性、残余风险；低风险项有接受理由'],
  ['新增规则', '<code>check_manifest.py</code> 或 <code>scan.py</code>', '至少 1 条，写明对应哪个 INF 或 CNT 控制，并在两份清单上验证前后结果'],
  ['带回企业方案', 'REPORT.md 末尾', '按第 5 节写出 CI 和巡检怎样接、覆盖不到什么'],
])}
<p>REPORT.md 的结论可以这样开头（数字换成你的）：</p>
<blockquote><p>整改前扫描 15 条、清单 38 条，严重共 15 条，集中在管理面无认证、Pod 特权和时间片跨租户共用。整改后严重和高为 0，剩 2 条低风险项已接受；带凭证的业务请求全部成功。签名校验、漏洞门禁和运行时检测不在本次检查范围内。</p></blockquote>
<p>新增规则的示例方向：扫描时检查 <code>/metrics</code> 是否不认证就返回；清单里检查容器有没有设 GPU 以外的资源上限；检查 <code>imagePullPolicy</code>。</p>`,

/* 4 如果出错 */ `${tbl(['现象', '原因', '处理'], [
  ['<code>OSError: [Errno 98] Address already in use</code>（Windows 是 10048）', '端口被占用，或上一次平台没停', '停掉旧进程；或改配置里的端口，扫描加 <code>--ports</code>'],
  ['扫描显示“未监听”', '终端 A 的平台没起来，或端口改了没同步', '看终端 A 的报错；核对 <code>--ports</code>'],
  ['扫描只有 13 条，没有 SCN-04', '电脑离线，或本机网卡地址取不到', '正常；联网后重跑可看到这两条'],
  ['<code>ModuleNotFoundError: No module named &#39;yaml&#39;</code>', '没装 PyYAML', '<code>pip install pyyaml</code>'],
  ['整改后扫描仍有 SCN-01', '终端 A 还在跑整改前的配置', 'Ctrl+C 后用 <code>hardened.json</code> 重启'],
  ['整改后没有“业务可用”行，报告退出码 1', '终端 B 没加载密钥，或两个终端的密钥不一样', '两个终端都 <code>source labs/p14/out/keys.sh</code>'],
  ['<code>KeyError: &#39;rule&#39;</code> 或找不到 json', '少跑了某一步，<code>out/</code> 里缺文件', '按第 5 步顺序重跑四个命令'],
])}`,

/* 5 带回企业 */ `<h3>把两个检查接进 CI</h3>
<p>清单检查不需要集群，适合在合并请求里跑：有严重或高就阻断。示例（GitHub Actions；生产里把 action 钉到提交哈希）：</p>
<pre><code># .github/workflows/ai-platform-gate.yml（示例）
name: ai-platform-gate
on: [pull_request]
jobs:
  manifest:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: pip install pyyaml
      - run: python3 labs/p14/check_manifest.py deploy/platform.json deploy/k8s.yaml --out out/check.json</code></pre>
<p>脚本的退出码就是门禁结果。上线前把规则表交给平台团队评审：豁免（例如 <code>gpu-operator</code> 命名空间）写进代码并注明审批人，不在流水线里临时跳过。</p>
<h3>定期巡检</h3>
<p>端口扫描适合在每个网络区里定期跑，对照资产清单（<code>INF-C1</code>）找“没登记却在监听”的端口。本关脚本只扫本机；生产里扫描其他主机要有书面授权和变更记录，并从各个网络区分别发起（办公网、研发网、生产网各看到的暴露面不同）。示例：</p>
<pre><code># crontab -e：每天 02:00 巡检本机 AI 端口，有严重或高就写系统日志（示例）
0 2 * * * cd /opt/ai-sec-lab &amp;&amp; .venv/bin/python labs/p14/scan.py --out labs/p14/out/scan-daily.json || logger -t p14 "AI 平台巡检有严重或高"</code></pre>
<h3>靶场控制对应生产里的做法</h3>
${tbl(['靶场', '企业控制', '生产环境还需要什么'], [
  ['<code>scan.py</code> 逐路径探测', '<code>INF-C1</code>、<code>INF-C4</code>', '从各网络区巡检；结果和资产清单比对；新增端口建工单'],
  ['<code>api_key_env</code>', '<code>INF-C3</code>、<code>CNT-C5</code>', '认证、限额、审计放在 AI 网关（见 <a href="#p10">P10</a>）；推理服务只收网关来源'],
  ['管理面板令牌', '<code>INF-C2</code>', '管理面只在内网，前置 SSO 与 MFA，按项目授权'],
  ['<code>check_manifest.py</code> 的 Pod 规则', '<code>CNT-C3</code>', '命名空间强制 restricted 的 Pod Security Admission；再用准入策略（例如开源的 Kyverno 或 OPA Gatekeeper）挡住清单检查漏掉的'],
  ['摘要与来源白名单', '<code>CNT-C4</code>、<code>INF-C5</code>', '准入时验签名、查漏洞扫描结果（S08 的 <code>SC-C1</code>）'],
  ['版本门禁表', '<code>CNT-C1</code>', '订阅 NVIDIA 安全公告；驱动和容器工具包有补丁时限；节点镜像统一重建'],
  ['<code>tenant</code> 选择器', '<code>CNT-C7</code>、<code>INF-C12</code>', '专用节点池 + 污点；跨租户不用时间片；任务后清理 GPU'],
  ['终端 A 的访问日志', '<code>CNT-C8</code>、<code>INF-C13</code>', 'API Server 审计日志、容器运行时检测（例如开源的 Falco），告警送 SOC'],
])}
<h3>要量的指标</h3>
${tbl(['指标', '怎样算', '目标（示例）'], [
  ['合并前清单检查覆盖率', '经过门禁的部署仓库 ÷ 全部部署仓库', '100%'],
  ['无认证 AI 端点数', '巡检发现的非 <code>/health</code> 却不认证就返回 200 的端点', '0'],
  ['GPU 组件补丁时长', '公告发布到节点全部升级的天数', '严重 ≤ 7 天（示例）'],
])}
<h3>框架对照</h3>
${tbl(['框架', '对应条目'], [
  ['OWASP LLM Top 10 2026', '<code>LLM04:2026</code> 供应链（旧版 GPU 组件、外部镜像）；<code>LLM02:2026</code> 敏感信息泄露（调试输出、环境变量）；<code>LLM06:2026</code> 无界消耗（不认证的推理接口被白用）'],
  ['MITRE ATLAS', '<code>AML.T0049</code> Exploit Public-Facing Application（见 S24 第 7 节）'],
  ['NIST AI RMF 1.0', 'MEASURE（整改前后的度量）；MANAGE（门禁与巡检）'],
  ['ISO/IEC 42001:2023', '附录 A：A.4 AI 系统的资源；A.6 AI 系统生命周期（报告和门禁记录作为证据）'],
])}`,

/* 6 复盘 */ `<h3>你现在应该能讲清楚</h3>
<ul><li>为什么“开了 API Key”不等于“接口安全”：要逐个路径看，调试、指标、管理接口常常不在保护范围内。</li><li>为什么同一个暴露面要从两边查：扫描看到运行中的事实，清单检查在部署前拦住问题；两边的发现能对上，才说明整改真的生效。</li><li>为什么 GPU 时间片跨租户共用是严重问题，以及平台组件为什么能豁免 Pod 基线却不能豁免版本门禁。</li><li>为什么复测要带凭证跑业务请求：整改把业务弄坏，团队就会回滚整改。</li></ul>
<h3>常见误区</h3>
<ol><li><strong>只在本机绑 127.0.0.1 就放心。</strong>进了 Kubernetes，暴露面变成 Service 类型、网络策略和 <code>hostNetwork</code>；本机的绑定地址不再说明问题。</li><li><strong>扫描结果为 0 就算合规。</strong>本关的两个脚本都覆盖不到签名校验、漏洞门禁和运行时检测（CNT-C4 的一部分、CNT-C8），报告里要写明。</li><li><strong>为了过门禁随手加豁免。</strong>豁免不写审批人和到期日，半年后就没人知道它为什么存在。</li></ol>
<h3>思考题</h3>
<ol><li>团队说“推理服务在内网，不需要认证”。结合本关的扫描结果和 S24 的 ShadowRay 案例，你怎样回应？最低限度要做哪两件事？</li><li>如果必须让两个租户共用一张 GPU，你会选什么共享方式？清单检查规则要怎样改，才能区分“已用 MIG 隔离”和“只用时间片”？</li><li><code>scan.py</code> 用正则找泄露，会漏掉什么？如果响应里的密钥被 Base64 编码了，你会怎样改检测？</li></ol>`,
];
