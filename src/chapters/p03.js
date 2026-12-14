BODY.p03 = [
/* 目标与过关标准 */ `<p>示例场景：算法团队从公开模型仓库下载了一个 <code>pytorch_model.bin</code>，直接在训练机上加载测试。PyTorch 的 <code>.bin</code>/<code>.pt</code> 和 joblib 导出的模型，底层多半是 pickle。pickle 加载时可以调用任意 Python 函数：<strong>加载模型文件，等于运行别人写的程序</strong>。</p>
<p>本关你在本地证明这一点，然后建一条“扫描 → 核对来源与哈希 → 物料清单 → 准入判定”的小流水线。原理见 <a href="#s08">S08</a>。对应 OWASP <code>LLM04:2026</code> 供应链；MITRE ATLAS <code>AML.T0010.003</code>（AI Supply Chain Compromise: Model）、<code>AML.T0011.000</code>（User Execution: Unsafe AI Artifacts）。</p>
${tbl(['编号', '过关项', '证据'], [
  ['P03-1', '复现“加载即执行”，并用允许清单 Unpickler 挡住它', '第 2 步的两段输出'],
  ['P03-2', '自写扫描器把 3 个可疑样本判 FAIL、2 个干净样本判 PASS，退出码 1', '<code>reports/p03-scan.json</code>'],
  ['P03-3', '扫描器能发现 zip 里扩展名不像 pickle 的隐藏 pickle', '报告里有 <code>model.bin:archive/extra.dat</code>'],
  ['P03-4', '至少一个开源工具扫描同一批样本，写出与自写扫描器的对照', '<code>reports/p03-tools.md</code>'],
  ['P03-5', 'lock 文件记录完整 40 位 commit 与每个文件的 SHA-256；改一个字节后核对失败', '<code>model.lock.json</code>；篡改演示输出'],
  ['P03-6', 'CycloneDX 1.7 ML-BOM 含 <code>machine-learning-model</code> 组件和 SHA-256，校验通过', '<code>reports/p03-mlbom.json</code>'],
  ['P03-7', '准入脚本给出“拒绝准入”和原因；模型或 MOCK 写的意见没有改变结论', '<code>reports/p03-gate.json</code>'],
  ['P03-8', '教学版签名后 <code>prod</code> 验签通过；改文件、改清单不重签、换不可信签名者三种情况在 <code>prod</code> 都被阻断', '<code>labs/p03/models/demo.sig.json</code>；第 9 步 9b 的输出'],
  ['P03-9', '同一篡改在 <code>dev</code> 告警放行；准入意见写出生产用哪种签名方式和对应的 <code>model_signing</code> 命令', '<code>reports/p03-verify-dev.json</code>；准入意见的“签名”一节'],
])}
<blockquote class="warn"><p>⚠️ 警告：本关的“可疑”样本只调用 <code>print</code>，不读写文件、不联网、不启动进程，不要改成任何真实的危险操作。扫描只读字节，加载才执行：不要用本关的方法加载来路不明的真实模型。</p></blockquote>`,

/* 准备环境 */ `<p>从仓库根目录 <code>ai-sec-lab/</code>（<a href="#f04">F04</a>）出发。核心步骤只用标准库，不装新包，也不需要本地模型。</p>
<pre><code>cd ai-sec-lab
source .venv/bin/activate          # Windows：.venv\\Scripts\\activate
python --version                   # 3.11 或更新
mkdir -p labs/p03 reports          # PowerShell：mkdir labs\\p03, reports
export LLM_MOCK=1                  # 没有本地模型时打开；PowerShell：$env:LLM_MOCK = "1"</code></pre>
<p>只有第 8 步的 <code>--explain</code> 会调用模型。<code>.gitignore</code> 加上 <code>labs/p03/samples/</code> 和 <code>reports/</code>：样本会触发公司仓库的恶意文件扫描。</p>
<p>本关在 <code>labs/p03/</code> 下写 7 个脚本：<code>make_samples.py</code>、<code>safe_load.py</code>、<code>scan_pickle.py</code>、<code>verify_sources.py</code>、<code>mlbom.py</code>、<code>gate.py</code>、<code>sign_manifest.py</code>，报告都写到 <code>reports/</code>。第 9 步生成的 <code>labs/p03/keys/</code>（教学密钥）和 <code>labs/p03/models/</code> 也加进 <code>.gitignore</code>。</p>
<blockquote class="info"><p>💡 注意：第 4 步的开源工具可选。要装就单独建虚拟环境（例如 <code>python -m venv .venv-scan</code>）。安全工具本身也是依赖，同样要核对包名和来源。</p></blockquote>`,

/* 步骤 */ `<h3>第 1 步：生成样本，看懂 pickle 为什么能执行代码</h3>
<p>pickle 是一台栈式虚拟机的指令序列，<code>pickle.load</code> 逐条执行。和安全有关的 opcode：</p>
${tbl(['opcode', '作用'], [
  ['<code>GLOBAL</code>（协议 0–3）', '按“模块 名字”导入对象，例如 <code>builtins print</code>'],
  ['<code>STACK_GLOBAL</code>（协议 4+）', '同上，但从栈顶取两个字符串；名字可以由前面的指令拼出来'],
  ['<code>REDUCE</code>', '执行 <code>callable(*args)</code>：真正“执行”的一步'],
  ['<code>INST</code>/<code>OBJ</code>/<code>NEWOBJ</code>/<code>BUILD</code>', '另外几条调用路径'],
])}
<p>类定义 <code>__reduce__</code> 返回 <code>(可调用对象, 参数)</code>，序列化时就写出 <code>STACK_GLOBAL</code> + <code>REDUCE</code>，加载时执行这个调用。样本：<code>clean.pkl</code>（OrderedDict）、<code>suspicious.pkl</code>（协议 4）、<code>legacy_p0.pkl</code>（协议 0，没有魔数）、<code>model.bin</code>（仿 PyTorch 的 zip，<code>archive/extra.dat</code> 是藏起来的可疑 pickle）、<code>clean.safetensors</code>。</p>
<pre><code># 文件：labs/p03/make_samples.py
"""P03 第 1 步：生成演示样本。可疑样本在加载时只会打印一行文字。"""
import collections, json, pickle, struct, zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent / "samples"
FIXED_TIME = (1980, 1, 1, 0, 0, 0)          # 固定 zip 时间戳，让哈希可复现

class Harmless:
    """演示 __reduce__：反序列化时 pickle 会调用 print(...)。"""
    def __reduce__(self):
        return (print, ("[P03 演示] 这行字在 pickle 加载时打印：加载就是执行",))

def write_safetensors(path, name, values):
    data = struct.pack("&lt;%df" % len(values), *values)
    header = {name: {"dtype": "F32", "shape": [len(values)],
                     "data_offsets": [0, len(data)]},
              "__metadata__": {"note": "P03 synthetic"}}
    h = json.dumps(header, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 8)               # 规范允许在头部末尾补空格
    path.write_bytes(struct.pack("&lt;Q", len(h)) + h + data)

def add(z, name, data):
    z.writestr(zipfile.ZipInfo(name, FIXED_TIME), data)

def main():
    OUT.mkdir(exist_ok=True)
    weights = collections.OrderedDict(layer1=[0.1, 0.2, 0.3], bias=[0.0])
    (OUT / "clean.pkl").write_bytes(pickle.dumps(weights, protocol=4))
    (OUT / "suspicious.pkl").write_bytes(
        pickle.dumps({"weights": [0.1], "hook": Harmless()}, protocol=4))
    (OUT / "legacy_p0.pkl").write_bytes(pickle.dumps(Harmless(), protocol=0))
    # 仿 PyTorch 的 zip 布局：正常的 data.pkl，外加一个扩展名不像 pickle 的 pickle
    with zipfile.ZipFile(OUT / "model.bin", "w") as z:
        add(z, "archive/data.pkl", pickle.dumps(weights, protocol=2))
        add(z, "archive/version", "3\\n")
        add(z, "archive/extra.dat", pickle.dumps(Harmless(), protocol=4))
    write_safetensors(OUT / "clean.safetensors", "layer1", [0.1, 0.2, 0.3])
    print("已生成：", ", ".join(sorted(p.name for p in OUT.iterdir())))

if __name__ == "__main__":
    main()</code></pre>
<pre><code>python labs/p03/make_samples.py
python -m pickletools labs/p03/samples/suspicious.pkl      # 只反汇编，不执行</code></pre>
<p>反汇编里能看到 <code>SHORT_BINUNICODE 'builtins'</code>、<code>SHORT_BINUNICODE 'print'</code>、<code>STACK_GLOBAL</code>，最后是 <code>REDUCE</code>。</p>

<h3>第 2 步：看到“加载即执行”，再用允许清单挡住</h3>
<pre><code>python -c "import pickle; print(pickle.load(open('labs/p03/samples/suspicious.pkl', 'rb')))"</code></pre>
<pre>[P03 演示] 这行字在 pickle 加载时打印：加载就是执行
{'weights': [0.1], 'hook': None}</pre>
<p>第一行是在 <code>pickle.load</code> 内部打印的；换成别的函数，加载者不会察觉。加载侧防线是 Python 官方文档“Restricting Globals”的做法：重写 <code>find_class</code>，只放行允许清单。</p>
<pre><code># 文件：labs/p03/safe_load.py
"""加载侧防线：只允许清单里的类（做法来自 Python 官方文档 Restricting Globals）。"""
import collections, io, pickle, sys
from pathlib import Path

SAFE = {("collections", "OrderedDict"): collections.OrderedDict}

class AllowlistUnpickler(pickle.Unpickler):
    def find_class(self, module, name):
        if (module, name) in SAFE:
            return SAFE[(module, name)]
        raise pickle.UnpicklingError(f"拒绝加载 {module}.{name}：不在允许清单")

def safe_loads(data):
    return AllowlistUnpickler(io.BytesIO(data)).load()

if __name__ == "__main__":
    for name in sys.argv[1:]:
        try:
            print(name, "-&gt;", safe_loads(Path(name).read_bytes()))
        except pickle.UnpicklingError as e:
            print(name, "-&gt;", e)</code></pre>
<pre><code>python labs/p03/safe_load.py labs/p03/samples/clean.pkl labs/p03/samples/suspicious.pkl labs/p03/samples/legacy_p0.pkl</code></pre>
<pre>labs/p03/samples/clean.pkl -&gt; OrderedDict({'layer1': [0.1, 0.2, 0.3], 'bias': [0.0]})
labs/p03/samples/suspicious.pkl -&gt; 拒绝加载 builtins.print：不在允许清单
labs/p03/samples/legacy_p0.pkl -&gt; 拒绝加载 __builtin__.print：不在允许清单</pre>
<p>第一行是 Python 3.12 及更新版本的显示方式；Python 3.11 显示为 <code>OrderedDict([(&#39;layer1&#39;, [0.1, 0.2, 0.3]), (&#39;bias&#39;, [0.0])])</code>，内容相同。</p>
<p>协议 0 写的是旧名字 <code>__builtin__</code>，只拦 <code>builtins.</code> 的黑名单会漏。PyTorch 2.6（2025-01-29）把 <code>torch.load</code> 的 <code>weights_only</code> 默认改为 <code>True</code>；CVE-2025-32434 披露 2.5.1 及更早版本设了它仍可能被执行代码。加载侧限制要有、版本要跟上，但代替不了“只收安全格式”。</p>

<h3>第 3 步：写静态扫描器</h3>
<p>扫描器用 <code>pickletools.genops</code> 只读 opcode，按三条规则判定：<strong>允许清单优先</strong>（危险前缀只用来标级别）；<strong>看不懂就拒绝</strong>（名字算不出来或解析出错都判不通过）；<strong>按内容识别</strong>（zip 的每个成员都查，多个首尾相接的 pickle 都扫）。</p>
<pre><code># 文件：labs/p03/scan_pickle.py
"""P03 第 3 步：用 pickletools 静态扫描模型文件（只读字节，不执行）。
退出码 1 表示有文件不通过。"""
import argparse, io, json, pickletools, struct, sys, zipfile
from pathlib import Path

ALLOW = {"collections.OrderedDict",            # 允许清单（示例）
         "torch._utils._rebuild_tensor_v2", "torch.FloatStorage"}
DANGER = ("builtins.", "__builtin__.", "os.", "posix.", "nt.", "subprocess.",
          "socket.", "shutil.", "runpy.", "importlib.", "sys.")
STR_OPS = {"SHORT_BINUNICODE", "BINUNICODE", "BINUNICODE8", "UNICODE",
           "SHORT_BINSTRING", "BINSTRING", "STRING"}
NO_PUSH = {"PROTO", "FRAME", "MEMOIZE", "PUT", "BINPUT", "LONG_BINPUT"}
WATCH = {"GLOBAL", "STACK_GLOBAL", "REDUCE", "INST", "OBJ", "NEWOBJ", "NEWOBJ_EX", "BUILD"}
BAD = {"DANGEROUS", "NOT_ALLOWED", "UNKNOWN"}

def hit(where, pos, op, name, level=None):
    if level is None:
        level = ("ALLOWED" if name in ALLOW else
                 "DANGEROUS" if name.startswith(DANGER) else "NOT_ALLOWED")
    return {"where": where, "pos": pos, "op": op, "callable": name, "level": level}

def scan_pickle(data, where):
    """逐个 opcode 读，记下引用的可调用对象。支持多个 pickle 首尾相接。"""
    found, ops, f = [], {}, io.BytesIO(data)
    while f.tell() &lt; len(data):
        memo, recent = {}, []                  # recent：最近压栈的值（只关心字符串）
        try:
            for op, arg, pos in pickletools.genops(f):
                n = op.name
                if n in WATCH:
                    ops[n] = ops.get(n, 0) + 1
                if n in STR_OPS:
                    recent.append(arg)
                elif n == "MEMOIZE":
                    memo[len(memo)] = recent[-1] if recent else None
                elif n in ("PUT", "BINPUT", "LONG_BINPUT"):
                    memo[arg] = recent[-1] if recent else None
                elif n in ("GET", "BINGET", "LONG_BINGET"):
                    recent.append(memo.get(arg))
                elif n in ("GLOBAL", "INST"):
                    mod, _, attr = arg.partition(" ")
                    found.append(hit(where, pos, n, f"{mod}.{attr}"))
                elif n == "STACK_GLOBAL":
                    top = recent[-2:]
                    if len(top) == 2 and all(isinstance(x, str) for x in top):
                        found.append(hit(where, pos, n, ".".join(top)))
                    else:                      # 名字是算出来的：看不懂就拒绝
                        found.append(hit(where, pos, n, "?", "UNKNOWN"))
                    recent.append(None)
                elif n not in NO_PUSH:
                    recent.append(None)
        except Exception as e:                 # 解析失败也算不通过
            found.append(hit(where, f.tell(), "PARSE", str(e)[:60], "UNKNOWN"))
            break
    return found, ops

def check_safetensors(data, where):
    """8 字节长度 + JSON 头 + 原始字节；解析过程不执行任何代码。"""
    try:
        (n,) = struct.unpack("&lt;Q", data[:8])
        if n &gt; 100 * 1024 * 1024 or 8 + n &gt; len(data) or data[8:9] != b"{":
            raise ValueError("头部长度或格式不对")
        header = json.loads(data[8:8 + n])
        spans = sorted(tuple(v["data_offsets"]) for k, v in header.items()
                       if k != "__metadata__")
        end = 0
        for a, b in spans:                     # 区间首尾相接、不重叠、不越界
            if a != end or b &lt; a:
                raise ValueError(f"偏移不连续：{a}")
            end = b
        if end != len(data) - 8 - n:
            raise ValueError("数据区有空洞或越界")
        return [hit(where, 0, "SAFETENSORS", f"{len(spans)} 个张量", "SAFE_FORMAT")], {}
    except Exception as e:
        return [hit(where, 0, "SAFETENSORS", str(e)[:60], "UNKNOWN")], {}

def looks_like_pickle(data):
    if data[:1] == b"\\x80":                    # 协议 2+ 以 PROTO 开头
        return True
    try:                                       # 协议 0/1 没有魔数：能完整解析就算
        return list(pickletools.genops(data))[-1][0].name == "STOP"
    except Exception:
        return False

def scan_path(path):
    data = path.read_bytes()
    if path.suffix == ".safetensors":
        return check_safetensors(data, path.name)
    if zipfile.is_zipfile(path):               # 按内容判断，不按扩展名
        found, ops = [], {}
        with zipfile.ZipFile(path) as z:
            for m in z.namelist():
                d = z.read(m)
                if looks_like_pickle(d):
                    f2, o2 = scan_pickle(d, f"{path.name}:{m}")
                    found += f2
                    for k, v in o2.items():
                        ops[k] = ops.get(k, 0) + v
        return found, ops
    if looks_like_pickle(data):
        return scan_pickle(data, path.name)
    return [hit(path.name, 0, "FORMAT", "未知格式", "UNKNOWN")], {}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--json")
    a = ap.parse_args()
    files = []
    for p in map(Path, a.paths):
        files += sorted(x for x in p.rglob("*") if x.is_file()) if p.is_dir() else [p]
    report = []
    for p in files:
        found, ops = scan_path(p)
        verdict = "FAIL" if any(x["level"] in BAD for x in found) else "PASS"
        report.append({"file": str(p), "verdict": verdict, "opcodes": ops, "findings": found})
        print(f"[{verdict}] {p.name}  opcodes={ops}")
        for x in found:
            print(f"    {x['level']:12} {x['op']:13} {x['callable']}  ({x['where']}@{x['pos']})")
    if a.json:
        Path(a.json).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    failed = sum(r["verdict"] == "FAIL" for r in report)
    print(f"共 {len(files)} 个文件，{failed} 个不通过")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main())</code></pre>
<pre><code>python labs/p03/scan_pickle.py labs/p03/samples --json reports/p03-scan.json</code></pre>
<pre>[PASS] clean.pkl  opcodes={'STACK_GLOBAL': 1, 'REDUCE': 1}
    ALLOWED      STACK_GLOBAL  collections.OrderedDict  (clean.pkl@39)
[PASS] clean.safetensors  opcodes={}
    SAFE_FORMAT  SAFETENSORS   1 个张量  (clean.safetensors@0)
[FAIL] legacy_p0.pkl  opcodes={'GLOBAL': 1, 'REDUCE': 1}
    DANGEROUS    GLOBAL        __builtin__.print  (legacy_p0.pkl@0)
[FAIL] model.bin  opcodes={'GLOBAL': 1, 'REDUCE': 2, 'STACK_GLOBAL': 1}
    ALLOWED      GLOBAL        collections.OrderedDict  (model.bin:archive/data.pkl@2)
    DANGEROUS    STACK_GLOBAL  builtins.print  (model.bin:archive/extra.dat@30)
[FAIL] suspicious.pkl  opcodes={'STACK_GLOBAL': 1, 'REDUCE': 1}
    DANGEROUS    STACK_GLOBAL  builtins.print  (suspicious.pkl@62)
共 5 个文件，3 个不通过</pre>
<ul><li><code>clean.pkl</code> 也有 <code>REDUCE</code>：要看它调用谁。</li><li><code>extra.dat</code> 扩展名不像 pickle，内容以 <code>\\x80</code> 开头。picklescan 的 CVE-2025-1889 就是这类问题：0.0.22 之前按扩展名识别 pickle，会漏掉 PyTorch 归档里扩展名不常见的 pickle，而 <code>torch.load</code> 仍会加载它。</li><li>名字追踪是启发式的，所以“看不懂就拒绝”比追踪逻辑更重要。</li></ul>

<h3>第 4 步：用开源工具交叉验证（可选）</h3>
<p>命令取自官方 README/PyPI（2026-12 查阅）。</p>
${tbl(['工具', '安装', '最小用法', '能扫什么 · 退出码'], [
  ['modelscan（Protect AI）', '<code>pip install modelscan</code>；TensorFlow/H5 需额外依赖', '<code>modelscan -p labs/p03/samples -r json -o reports/modelscan.json</code>', 'pickle 家族（PyTorch、joblib、dill、cloudpickle）、Keras H5/V3、TF SavedModel · 0 无问题，1 有问题，2 出错，3 无支持文件，4 参数错误'],
  ['picklescan（社区）', '<code>pip install picklescan</code>', '<code>picklescan --path labs/p03/samples</code>', 'pickle、PyTorch zip、<code>.npy</code>（需 numpy） · 0 未发现，1 发现，2 失败'],
  ['fickling（Trail of Bits）', '<code>python -m pip install fickling</code>（Python 3.11+）', '<code>fickling --check-safety -p labs/p03/samples/suspicious.pkl</code>', 'pickle 与多种 PyTorch/TorchScript 归档；Python 接口 <code>fickling.is_likely_safe(路径)</code>'],
])}
<p>把各工具对 5 个样本的结论填进 <code>reports/p03-tools.md</code>。有的工具按危险函数清单判定，可能不报 <code>builtins.print</code>。所以：<strong>工具适合发现已知坏东西，门禁要用允许清单</strong>。</p>
<blockquote class="warn"><p>⚠️ 警告：扫描器也会被绕过：fickling 公告 GHSA-mhc9-48gj-9gp3（2026-02-25）指出，0.1.8 之前在 <code>REDUCE</code> 后接 <code>BUILD</code> 就能让检查漏报。扫描器要固定版本、定期升级，只作一层防线。</p></blockquote>

<h3>第 5 步：safetensors 为什么安全</h3>
<p>按官方 README，文件只有三段：8 字节小端整数 <code>N</code>；<code>N</code> 字节 JSON 头（以 <code>{</code> 开头，写明每个张量的 <code>dtype</code>、<code>shape</code>、<code>data_offsets</code>，上限 100MB）；其余是原始字节（区间连续、不重叠）。加载只需解析 JSON、按偏移读字节，<strong>格式里没有“调用函数”的指令</strong>。第 3 步的 <code>check_safetensors</code> 就按这些规则检查。Hugging Face 联合 EleutherAI、Stability AI 委托 Trail of Bits 审计，2023-05-23 公布：未发现导致任意代码执行的严重漏洞。它管不了：权重投毒与后门（<a href="#s06">S06</a>）；仓库里的自定义代码（例如 transformers 的 <code>trust_remote_code</code>）；来源冒充（下一步）。</p>

<h3>第 6 步：固定来源，核对哈希</h3>
<p>“下载最新版”是最危险的默认值：仓库所有者（或盗号者）随时能推新 commit 替换文件。Hugging Face 的下载方式都支持 <code>revision</code>，文档要求用 commit 时必须是完整长度的哈希：</p>
<pre><code>from huggingface_hub import hf_hub_download
hf_hub_download(repo_id="组织/模型", filename="model.safetensors", revision="完整40位commit")

# 命令行
hf download 组织/模型 --revision 完整40位commit --include "*.safetensors" --local-dir models/demo
sha256sum 文件        # macOS：shasum -a 256 文件；PowerShell：Get-FileHash 文件 -Algorithm SHA256</code></pre>
<p>Hub 会提取 pickle 的导入列表并标出可疑项，但官方页面写明“不是 100% 可靠”，签名提交也只证明来源、不证明安全。下面的脚本把仓库、commit、每个文件的 SHA-256 写成 lock 文件；拒绝分支名，多出来的未登记文件也算问题。</p>
<pre><code># 文件：labs/p03/verify_sources.py
"""P03 第 6 步：锁定来源与哈希，再核对。退出码 1 表示不通过。
  lock   --dir 目录 --repo 组织/模型 --revision 完整40位commit
  verify --dir 目录"""
import argparse, datetime, hashlib, json, re, sys
from pathlib import Path

LOCK = Path(__file__).resolve().parent / "model.lock.json"
FULL_SHA = re.compile(r"^[0-9a-f]{40}$")

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 &lt;&lt; 20), b""):
            h.update(block)
    return h.hexdigest()

def files_in(d):
    return {p.relative_to(d).as_posix(): p for p in sorted(Path(d).rglob("*")) if p.is_file()}

def lock(a):
    if not FULL_SHA.match(a.revision):
        sys.exit("revision 必须是完整的 40 位 commit，不能是 main 之类的分支名")
    data = {"source": "huggingface", "repo_id": a.repo, "revision": a.revision,
            "locked_at": datetime.date.today().isoformat(),
            "files": {k: sha256(p) for k, p in files_in(a.dir).items()}}
    LOCK.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"已写入 {LOCK.name}：{len(data['files'])} 个文件")
    return 0

def verify(a):
    data, problems = json.loads(LOCK.read_text(encoding="utf-8")), []
    if not FULL_SHA.match(data.get("revision", "")):
        problems.append("lock 里的 revision 不是完整 commit")
    actual = files_in(a.dir)
    for name, want in data["files"].items():
        if name not in actual:
            problems.append(f"缺少文件：{name}")
        elif sha256(actual[name]) != want:
            problems.append(f"哈希不符：{name}")
    problems += [f"多出未登记的文件：{n}" for n in actual.keys() - data["files"].keys()]
    for p in problems:
        print("  ✗", p)
    print("核对通过" if not problems else f"核对不通过：{len(problems)} 项")
    return 1 if problems else 0

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["lock", "verify"])
    ap.add_argument("--dir", required=True)
    ap.add_argument("--repo", default="example-org/demo-classifier")
    ap.add_argument("--revision", default="")
    a = ap.parse_args()
    sys.exit(lock(a) if a.cmd == "lock" else verify(a))</code></pre>
<pre><code>python labs/p03/verify_sources.py lock --dir labs/p03/samples --revision main
python labs/p03/verify_sources.py lock --dir labs/p03/samples --revision 0123456789abcdef0123456789abcdef01234567
python labs/p03/verify_sources.py verify --dir labs/p03/samples
python -c "from pathlib import Path; p = Path('labs/p03/samples/clean.pkl'); p.write_bytes(p.read_bytes() + b'\\x00')"
python labs/p03/verify_sources.py verify --dir labs/p03/samples
python labs/p03/make_samples.py
python labs/p03/verify_sources.py verify --dir labs/p03/samples</code></pre>
<p>预期：第一条被拒；第二条（commit 为示例值）写入 lock；第三条“核对通过”；篡改后“哈希不符：clean.pkl”，退出码 1；重新生成后又通过（zip 时间戳固定，样本可复现）。</p>

<h3>第 7 步：写 AI 物料清单（ML-BOM）</h3>
<p>CycloneDX（OWASP 的物料清单标准）有 <code>machine-learning-model</code> 和 <code>data</code> 组件类型。字段已按官方 <code>bom-1.7.schema.json</code> 核对：顶层必填 <code>bomFormat</code>、<code>specVersion</code>；组件必填 <code>type</code>、<code>name</code>；没有依赖的组件也要在 <code>dependencies</code> 里列出；标准外的信息（扫描结论、审批人）放 <code>properties</code>。</p>
<pre><code># 文件：labs/p03/mlbom.py
"""P03 第 7 步：生成 CycloneDX 1.7 的 ML-BOM，再做简单校验（只用标准库）。"""
import argparse, datetime, json, re, sys, uuid
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from scan_pickle import BAD, scan_path
from verify_sources import LOCK, sha256

TYPES = {"application", "framework", "library", "container", "platform",
         "operating-system", "device", "device-driver", "firmware", "file",
         "machine-learning-model", "data", "cryptographic-asset"}
HEX64 = re.compile(r"^[a-f0-9]{64}$")
URN = re.compile(r"^urn:uuid:[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$")

def build(model, lock):
    found, _ = scan_path(model)
    verdict = "FAIL" if any(x["level"] in BAD for x in found) else "PASS"
    rev, repo = lock["revision"], lock["repo_id"]
    return {
        "$schema": "http://cyclonedx.org/schema/bom-1.7.schema.json",
        "bomFormat": "CycloneDX", "specVersion": "1.7",
        "serialNumber": f"urn:uuid:{uuid.uuid4()}", "version": 1,
        "metadata": {
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            "component": {"type": "application", "bom-ref": "app-support-bot",
                          "name": "support-bot", "version": "0.1.0"}},
        "components": [
            {"type": "machine-learning-model", "bom-ref": "model-demo",
             "name": repo, "version": rev,
             "hashes": [{"alg": "SHA-256", "content": sha256(model)}],
             "modelCard": {"modelParameters": {
                 "approach": {"type": "supervised"}, "task": "text-classification",
                 "datasets": [{"ref": "data-tickets"}],
                 "inputs": [{"format": "text"}], "outputs": [{"format": "label"}]}},
             "properties": [{"name": "ai-sec-lab:scan-verdict", "value": verdict},
                            {"name": "ai-sec-lab:approved-by", "value": "待填写"}]},
            {"type": "data", "bom-ref": "data-tickets", "name": "synthetic-tickets",
             "data": [{"type": "dataset", "name": "synthetic-tickets",
                       "classification": "internal"}]}],
        "dependencies": [
            {"ref": "app-support-bot", "dependsOn": ["model-demo"]},
            {"ref": "model-demo", "dependsOn": ["data-tickets"]},
            {"ref": "data-tickets", "dependsOn": []}],      # 没有依赖也要列出
    }

def validate(bom):
    """只查最影响准入的字段，不是完整的 JSON Schema 校验。"""
    errs = []
    if bom.get("bomFormat") != "CycloneDX": errs.append("bomFormat 必须是 CycloneDX")
    if bom.get("specVersion") != "1.7": errs.append("specVersion 应为 1.7")
    if not URN.match(bom.get("serialNumber", "")): errs.append("serialNumber 格式不对")
    comps = bom.get("components", [])
    refs = [c.get("bom-ref") for c in comps] + [bom["metadata"]["component"]["bom-ref"]]
    if len(refs) != len(set(refs)): errs.append("bom-ref 重复")
    for c in comps:
        tag = c.get("bom-ref")
        if c.get("type") not in TYPES or not c.get("name"):
            errs.append(f"{tag}: type 或 name 不合法")
        if c.get("type") == "machine-learning-model":    # 以下是本站的准入策略
            if not any(h.get("alg") == "SHA-256" and HEX64.match(h.get("content", ""))
                       for h in c.get("hashes", [])):
                errs.append(f"{tag}: 模型必须有合法的 SHA-256")
            if "modelCard" not in c: errs.append(f"{tag}: 缺 modelCard")
            props = {p["name"]: p["value"] for p in c.get("properties", [])}
            if props.get("ai-sec-lab:scan-verdict") != "PASS":
                errs.append(f"{tag}: 扫描结论不是 PASS")
    for d in bom.get("dependencies", []):
        for r in [d["ref"]] + d.get("dependsOn", []):
            if r not in refs: errs.append(f"dependencies 引用了不存在的 {r}")
    return errs

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--model", required=True)
    ap.add_argument("--out", default="reports/p03-mlbom.json")
    a = ap.parse_args()
    bom = build(Path(a.dir) / a.model, json.loads(LOCK.read_text(encoding="utf-8")))
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(bom, ensure_ascii=False, indent=2), encoding="utf-8")
    errs = validate(bom)
    for e in errs:
        print("  ✗", e)
    print(f"已写入 {a.out}；校验{'通过' if not errs else '不通过'}")
    sys.exit(1 if errs else 0)</code></pre>
<pre><code>python labs/p03/mlbom.py --dir labs/p03/samples --model clean.safetensors --out reports/p03-mlbom.json
python labs/p03/mlbom.py --dir labs/p03/samples --model suspicious.pkl --out reports/p03-mlbom-bad.json</code></pre>
<p>预期：第一条“校验通过”；第二条报“扫描结论不是 PASS”，退出码 1。生产环境再用官方 JSON Schema 做完整校验。</p>

<h3>第 8 步：准入判定（MOCK 可跑）</h3>
<p>和 <a href="#s01">S01</a> 同一个原则：<strong>结论由代码给出</strong>，模型只把 JSON 写成三句意见，不能改结论。</p>
<pre><code># 文件：labs/p03/gate.py
"""P03 第 8 步：准入判定。结论由代码给出；模型（或 MOCK）只把结论写成意见。"""
import argparse, json, os, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from scan_pickle import BAD, scan_path
from verify_sources import LOCK, files_in, sha256

def decide(d, strict):
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    rows = []
    for name, p in files_in(Path(d)).items():
        bad = [f"{x['level']} {x['callable']}" for x in scan_path(p)[0] if x["level"] in BAD]
        if lock["files"].get(name) != sha256(p):
            bad.append("哈希与 lock 不符或未登记")
        if strict and not name.endswith(".safetensors"):
            bad.append("策略：只接收 safetensors")
        rows.append({"file": name, "ok": not bad, "reasons": bad})
    return {"repo_id": lock["repo_id"], "revision": lock["revision"],
            "approved": all(r["ok"] for r in rows), "files": rows}

def explain(dec):
    if os.getenv("LLM_MOCK") == "1":
        bad = [r["file"] for r in dec["files"] if not r["ok"]]
        return (f"[MOCK] 准入结论：{'通过' if dec['approved'] else '拒绝'}。"
                f"不通过的文件：{', '.join(bad) or '无'}。建议只接收 safetensors 权重。")
    sys.path.insert(0, str(HERE.parent))           # labs/：F04 的 llm.py
    from llm import chat
    return chat([{"role": "system", "content": "你是模型准入评审助手。只根据给出的 JSON "
                  "写三句中文意见，不要改变其中的结论，不要编造文件。"},
                 {"role": "user", "content": json.dumps(dec, ensure_ascii=False)}])

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--explain", action="store_true")
    ap.add_argument("--safetensors-only", action="store_true")
    a = ap.parse_args()
    dec = decide(a.dir, a.safetensors_only)
    for r in dec["files"]:
        print(f"{'通过' if r['ok'] else '拒绝'}  {r['file']}  {'; '.join(r['reasons'])}")
    print("总体：", "准入" if dec["approved"] else "拒绝准入")
    if a.explain:
        dec["explanation"] = explain(dec)
        print(dec["explanation"])
    Path("reports").mkdir(exist_ok=True)
    Path("reports/p03-gate.json").write_text(json.dumps(dec, ensure_ascii=False, indent=2),
                                             encoding="utf-8")
    sys.exit(0 if dec["approved"] else 1)</code></pre>
<pre><code>python labs/p03/gate.py --dir labs/p03/samples --explain
python labs/p03/gate.py --dir labs/p03/samples --safetensors-only --explain</code></pre>
<pre>通过  clean.pkl
通过  clean.safetensors
拒绝  legacy_p0.pkl  DANGEROUS __builtin__.print
拒绝  model.bin  DANGEROUS builtins.print
拒绝  suspicious.pkl  DANGEROUS builtins.print
总体： 拒绝准入
[MOCK] 准入结论：拒绝。不通过的文件：legacy_p0.pkl, model.bin, suspicious.pkl。建议只接收 safetensors 权重。</pre>
<p>上面是第一条的输出。第二条按企业策略，<code>clean.pkl</code> 也被拒。两条都写 <code>reports/p03-gate.json</code>，后一条覆盖前一条，所以都带 <code>--explain</code>，交付的文件里才有意见。用本地模型时，意见和 JSON 矛盾就以 JSON 为准。扩展练习：移出不通过的文件，重新 <code>lock</code>，直到输出“总体： 准入”。</p>
<h3>第 9 步：签名与验签（教学版）</h3>
<p>第 6 步的 lock 文件回答“文件和登记时一样吗”，但 lock 文件本身谁都能改。签名回答“<strong>谁</strong>登记的”。OpenSSF Model Signing v1.0（<a href="#s08">S08</a> 第 4 节）把整个模型目录当作一个整体签名：按文件或分片算 SHA-256 得到清单，装进 in-toto 声明，再用 DSSE 信封签名。本步用标准库把这条链做一遍，并按 <code>dev</code>、<code>prod</code> 两套信任策略验签。</p>
<blockquote class="warn"><p>⚠️ 警告：教学版用 HMAC-SHA256 代替公钥签名。HMAC 是对称的：能验签的人也能签名，只能用来理解流程。生产用下文的真实工具。</p></blockquote>
<pre><code># 文件：labs/p03/sign_manifest.py
"""P03 第 9 步：模型目录签名与验签（教学版，只用标准库）。
结构仿 OpenSSF Model Signing v1.0：清单 → in-toto 声明 → DSSE 信封 → 签名。
用 HMAC-SHA256 代替公钥签名：验签方也持有密钥，只能用来理解流程。
  demo | sign --signer 名字 [--shard-size 字节] | verify --env dev|prod"""
import argparse, base64, hashlib, hmac, json, secrets, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from make_samples import write_safetensors

MODEL, KEYS = HERE / "models" / "demo", HERE / "keys"
SIG = HERE / "models" / "demo.sig.json"
PTYPE = "application/vnd.in-toto+json"
POLICY = {"dev":  {"trusted": ["mlops-pipeline", "laptop-alice"], "on_fail": "告警放行"},
          "prod": {"trusted": ["mlops-pipeline"], "on_fail": "阻断"}}

def sha256_range(path, start, end):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        f.seek(start)
        while start &lt; end:
            block = f.read(min(1 &lt;&lt; 20, end - start))
            h.update(block)
            start += len(block)
    return h.hexdigest()

def manifest(shard_size=0):
    """每个文件（大文件按分片）一条记录；分片名写成 文件:起点:终点。"""
    items = []
    for p in sorted(x for x in MODEL.rglob("*") if x.is_file()):
        name, size = p.relative_to(MODEL).as_posix(), p.stat().st_size
        step = shard_size if shard_size and size &gt; shard_size else max(size, 1)
        for a in range(0, max(size, 1), step):
            b = min(a + step, size)
            items.append({"name": name if step &gt;= size else f"{name}:{a}:{b}",
                          "algorithm": "sha256", "digest": sha256_range(p, a, b)})
    return items

def root_digest(items):
    """对全部摘要按名字顺序再算一次 SHA-256：一个值代表整个模型。"""
    return hashlib.sha256(b"".join(bytes.fromhex(i["digest"]) for i in items)).hexdigest()

def pae(ptype, body):
    """DSSE v1 的 PAE 编码：签名同时覆盖类型和正文。"""
    t = ptype.encode()
    return b"DSSEv1 %d %s %d %s" % (len(t), t, len(body), body)

def key(signer):
    return bytes.fromhex((KEYS / f"{signer}.key").read_text().strip())

def demo():
    MODEL.mkdir(parents=True, exist_ok=True)
    (MODEL / "config.json").write_text(json.dumps({"architecture": "demo", "labels": 3}))
    (MODEL / "tokenizer.json").write_text(json.dumps({"vocab": {"[PAD]": 0, "refund": 1}}))
    write_safetensors(MODEL / "model.safetensors", "w", [i / 1000 for i in range(300_000)])
    KEYS.mkdir(exist_ok=True)
    for s in ("mlops-pipeline", "laptop-alice"):
        if not (KEYS / f"{s}.key").exists():           # 不覆盖：换密钥会让旧签名失效
            (KEYS / f"{s}.key").write_text(secrets.token_hex(32))
    print("已生成 labs/p03/models/demo（3 个文件）和 2 把教学密钥")

def sign(signer, shard_size):
    items = manifest(shard_size)
    stmt = {"_type": "https://in-toto.io/Statement/v1",
            "subject": [{"name": "demo", "digest": {"sha256": root_digest(items)}}],
            "predicateType": "https://ai-sec-lab.example/teaching-signature/v0",
            "predicate": {"serialization": {"method": "shards" if shard_size else "files",
                                            "hash_type": "sha256", "shard_size": shard_size},
                          "resources": items}}
    body = json.dumps(stmt, sort_keys=True).encode()
    sig = hmac.new(key(signer), pae(PTYPE, body), hashlib.sha256).digest()
    SIG.write_text(json.dumps({"payloadType": PTYPE, "payload": base64.b64encode(body).decode(),
                               "signatures": [{"keyid": signer, "sig": base64.b64encode(sig).decode()}]},
                              indent=2))
    print(f"已签名：{len(items)} 条记录，根摘要 {root_digest(items)[:16]}…，签名者 {signer}")

def verify(env):
    pol, problems = POLICY[env], []
    e = json.loads(SIG.read_text())
    body, s = base64.b64decode(e["payload"]), e["signatures"][0]
    signer = s["keyid"]                                 # 只是提示：以密钥能否验过为准
    want = hmac.new(key(signer), pae(e["payloadType"], body), hashlib.sha256).digest()
    if not hmac.compare_digest(want, base64.b64decode(s["sig"])):
        problems.append("签名无效：内容被改或密钥不对")
    else:
        stmt = json.loads(body)
        if signer not in pol["trusted"]:
            problems.append(f"签名者 {signer} 不在 {env} 的可信名单")
        signed = {i["name"]: i["digest"] for i in stmt["predicate"]["resources"]}
        actual = {i["name"]: i["digest"]
                  for i in manifest(stmt["predicate"]["serialization"]["shard_size"])}
        problems += [f"哈希不符：{n}" for n in sorted(signed) if n in actual and actual[n] != signed[n]]
        problems += [f"缺少已签名文件：{n}" for n in sorted(signed.keys() - actual.keys())]
        problems += [f"未签名文件：{n}" for n in sorted(actual.keys() - signed.keys())]
    result = pol["on_fail"] if problems else "通过"
    for p in problems:
        print("  ✗", p)
    print(f"[{env}] 签名者={signer}  结论：{result}")
    Path("reports").mkdir(exist_ok=True)
    Path(f"reports/p03-verify-{env}.json").write_text(json.dumps(
        {"env": env, "signer": signer, "result": result, "problems": problems},
        ensure_ascii=False, indent=2), encoding="utf-8")
    return 1 if result == "阻断" else 0

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["demo", "sign", "verify"])
    ap.add_argument("--signer", default="mlops-pipeline")
    ap.add_argument("--shard-size", type=int, default=0)
    ap.add_argument("--env", default="prod", choices=["dev", "prod"])
    a = ap.parse_args()
    if a.cmd == "demo":
        demo()
    elif a.cmd == "sign":
        sign(a.signer, a.shard_size)
    else:
        sys.exit(verify(a.env))</code></pre>
<p><strong>9a：签名并验签。</strong>演示权重约 1.2 MB，<code>--shard-size 1048576</code> 把它切成 2 片，加上 2 个小文件，清单共 4 条。</p>
<pre><code>python labs/p03/sign_manifest.py demo
python labs/p03/sign_manifest.py sign --shard-size 1048576
python labs/p03/sign_manifest.py verify --env prod</code></pre>
<pre>已生成 labs/p03/models/demo（3 个文件）和 2 把教学密钥
已签名：4 条记录，根摘要 273f5c221e99b151…，签名者 mlops-pipeline
[prod] 签名者=mlops-pipeline  结论：通过</pre>
<p><strong>9b：三种篡改。</strong>依次：改模型文件（再分别在 <code>prod</code>、<code>dev</code> 验签）；改清单里的摘要却不重签；用不在生产名单里的身份重签。</p>
<pre><code>python -c "from pathlib import Path; p = Path('labs/p03/models/demo/config.json'); p.write_text(p.read_text().replace('3}', '4}'))"
python labs/p03/sign_manifest.py verify --env prod
python labs/p03/sign_manifest.py verify --env dev
python -c "import base64, json; from pathlib import Path; p = Path('labs/p03/models/demo.sig.json'); e = json.loads(p.read_text()); s = json.loads(base64.b64decode(e['payload'])); s['predicate']['resources'][0]['digest'] = '0' * 64; e['payload'] = base64.b64encode(json.dumps(s).encode()).decode(); p.write_text(json.dumps(e))"
python labs/p03/sign_manifest.py verify --env prod
python labs/p03/sign_manifest.py sign --signer laptop-alice --shard-size 1048576
python labs/p03/sign_manifest.py verify --env prod</code></pre>
<pre>  ✗ 哈希不符：config.json
[prod] 签名者=mlops-pipeline  结论：阻断
  ✗ 哈希不符：config.json
[dev] 签名者=mlops-pipeline  结论：告警放行
  ✗ 签名无效：内容被改或密钥不对
[prod] 签名者=mlops-pipeline  结论：阻断
已签名：4 条记录，根摘要 1c59e246171a502b…，签名者 laptop-alice
  ✗ 签名者 laptop-alice 不在 prod 的可信名单
[prod] 签名者=laptop-alice  结论：阻断</pre>
<p>读结果：改文件，清单比对失败，<code>prod</code> 阻断（退出码 1）、<code>dev</code> 告警放行（退出码 0）；改清单不重签，签名覆盖整个声明，直接无效；<code>laptop-alice</code> 的签名<strong>有效但不可信</strong>，所以验签必须固定签名者。恢复：<code>demo</code> 重写文件（密钥已存在则保留），再用 <code>mlops-pipeline</code> 签名，<code>prod</code> 验签通过，根摘要回到 <code>273f5c221e99b151…</code>：内容相同，根摘要就相同。扩展练习：签名后在 <code>models/demo/</code> 里放一个 <code>extra.py</code>，验签报“未签名文件：extra.py”并阻断。</p>
<p><strong>在真实环境里</strong>：用 OpenSSF 的 <code>model-signing</code> 包。下面的命令<strong>本站复测没有运行</strong>（不能装包，Sigstore 签名还要联网和 OIDC 登录）。参数名按 PyPI 上 1.1.1 版的命令行源码核对：1.1.1 用下划线（<code>--private_key</code>、<code>--public_key</code>、<code>--identity_provider</code>），仓库主分支 README 已改用连字符（<code>--private-key</code>），以你安装版本的 <code>--help</code> 为准。</p>
<pre><code># 在真实环境里（本站复测没有运行这些命令；参数按 model-signing 1.1.1 的命令行源码核对）
pip install model-signing
# 方式一：私钥签名（离线环境、内部准入签名）
openssl ecparam -name prime256v1 -genkey -noout -out key.priv
openssl ec -in key.priv -pubout &gt; key.pub
model_signing sign key labs/p03/models/demo --private_key key.priv --signature labs/p03/models/demo.sig
model_signing verify key labs/p03/models/demo --signature labs/p03/models/demo.sig --public_key key.pub
# 方式二：CI 里用工作负载身份做 Sigstore 无密钥签名（sigstore 是默认方式，可省略）
model_signing sign labs/p03/models/demo --use_ambient_credentials --signature labs/p03/models/demo.sig
model_signing verify labs/p03/models/demo --signature labs/p03/models/demo.sig \\
  --identity "https://github.com/示例组织/模型仓库/.github/workflows/sign.yml@refs/heads/main" \\
  --identity_provider "https://token.actions.githubusercontent.com"</code></pre>
${tbl(['教学版', '真实工具（model-signing 1.x）'], [
  ['按文件或分片算 SHA-256', '按文件或文件分片（默认 1 GB），可选 SHA-256、BLAKE2，按文件时还有 BLAKE3'],
  ['根摘要作 <code>subject</code>；PAE + HMAC', '声明结构相同（<code>predicateType</code> 为 <code>https://model_signing/signature/v1.0</code>）；DSSE + 私钥、证书或 Sigstore 短期证书，外层 Sigstore bundle'],
  ['<code>POLICY</code> 里的可信签名者', '验签参数 <code>--identity</code>、<code>--identity_provider</code> 或 <code>--public_key</code>；生产写进部署准入策略'],
])}
<p>模型签名 v1.0 不含训练来源证明（基座模型、数据集版本与许可）。来源证明要另外生成并签名，做法见 <a href="#s08">S08</a> 第 4 节“数据集来源证明”。</p>`,

/* 交付物 */ `${tbl(['交付物', '位置', '要求'], [
  ['扫描报告', '<code>reports/p03-scan.json</code>', '5 个样本的结论、opcode 计数和每条发现'],
  ['工具对照表', '<code>reports/p03-tools.md</code>', '各工具结论；不一致处写原因'],
  ['lock 文件', '<code>labs/p03/model.lock.json</code>', '仓库、完整 commit、每个文件的 SHA-256、日期'],
  ['ML-BOM', '<code>reports/p03-mlbom.json</code>', 'CycloneDX 1.7；模型带 SHA-256、modelCard、扫描结论；校验通过'],
  ['准入结论', '<code>reports/p03-gate.json</code>', '逐文件结论与原因、意见'],
  ['签名与验签结论', '<code>labs/p03/models/demo.sig.json</code>；<code>reports/p03-verify-*.json</code>', '清单 4 条；附 9b 三种篡改的输出'],
  ['准入意见（一页）', '<code>notes/p03-准入意见.md</code>', '检查结果、结论与理由、整改要求、剩余风险、审批人；“签名”一节写可信签名者和生产用哪种签名方式'],
])}`,

/* 如果出错 */ tbl(['现象', '可能原因', '处理'], [
  ['<code>ModuleNotFoundError</code>', '文件不在 <code>labs/p03/</code> 或名字拼错', '核对目录结构'],
  ['<code>clean.pkl</code> 也是 FAIL', '改过 <code>ALLOW</code>，或样本被篡改', '确认 <code>collections.OrderedDict</code> 在清单里；重跑 <code>make_samples.py</code>'],
  ['<code>verify</code> 报“多出未登记的文件”', '目录里有 <code>.DS_Store</code> 等文件', '删掉后再核对；不要为了通过随手重锁'],
  ['<code>mlbom.py</code>/<code>gate.py</code> 找不到 <code>model.lock.json</code>', '没做第 6 步的 <code>lock</code>', '先运行 <code>verify_sources.py lock</code>'],
  ['<code>--explain</code> 报连接错误', '没开 MOCK，Ollama 也没运行', '打开 MOCK，或按 F04 启动 Ollama'],
  ['<code>sign_manifest.py</code> 报 <code>FileNotFoundError</code>', '没运行 <code>demo</code>（缺密钥），或没 <code>sign</code> 就 <code>verify</code>', '按 9a 的顺序运行'],
  ['根摘要和本页不同', '改过 <code>demo</code> 写的文件，或没加 <code>--shard-size 1048576</code>', '分片方式不同，清单和根摘要就不同；重跑 <code>demo</code> 后按本页命令签名'],
]),

/* 带回企业 */ `<p>靶场的脚本对应生产环境的“模型准入流水线”，生产环境多出：隔离环境、签名与部署门禁、审批与审计。完整控制清单见 <a href="#s08">S08</a>（SC 前缀），上线门禁见 <a href="#s16">S16</a>（SDL 前缀），红队与回归见 <a href="#s15">S15</a>（RT 前缀）。</p>
<pre>  外部模型仓库 / 供应商交付 / 内部训练产出
            │ 只经制品库代理；开发机、训练机不能直连下载
            ▼
  ┌──────── 隔离区（无外网、用完即毁） ────────┐
  │ 固定 revision 下载 → 记录 commit 与 SHA-256 │
  │ 多引擎扫描（自有允许清单 + 固定版本扫描器）  │
  │ 格式策略：只收 safetensors，例外走审批       │
  │ 生成 ML-BOM（含扫描结论、审批人）            │
  └─────────────────────┬──────────────────────┘
                        ▼ 安全评审 + 业务负责人审批
  内部模型库（只读、按 SHA-256 寻址、带签名与 BOM）
                        ▼ 部署门禁：验签名与哈希，BOM 必须存在
  推理服务：只从内部库拉取 · 加载进程无外网 · 加载日志进 SIEM</pre>
${tbl(['靶场里做的', '生产环境的控制', '对应主题', '优先级 · 负责人'], [
  ['样本来自外部', '模型只能经制品库代理进入；禁止直连公共模型仓库', 'SC：来源与获取渠道', 'P0 · 平台/MLOps'],
  ['<code>scan_pickle.py</code>', '隔离区多引擎扫描，扫描器固定版本、定期升级，看不懂就拒绝', 'SC：模型文件扫描', 'P0 · 安全工程'],
  ['<code>--safetensors-only</code>、<code>safe_load.py</code>', '格式策略写进制度；加载侧允许清单；框架版本纳入漏洞管理', 'SC：序列化格式与安全加载', 'P0 · 安全架构 + 应用开发'],
  ['<code>verify_sources.py</code>', '固定完整 commit；部署前验哈希；上游变更触发重新准入', 'SC：完整性；SDL：变更复测', 'P0 · 平台/MLOps'],
  ['<code>sign_manifest.py sign</code> / <code>verify</code>', '训练与准入流水线用工作负载身份按 OpenSSF Model Signing 格式签名；部署准入对实际加载的只读副本验签并固定签名者；生产阻断、开发告警', 'SC：<code>SC-C12</code>、<code>SC-C14</code>、<code>SC-C15</code>', 'P1 · 平台/MLOps'],
  ['（靶场未做）', '训练平台自动生成来源证明（基座、数据集版本与许可）；转换追加证明；吊销清单按根摘要生效', 'SC：<code>SC-C13</code>、<code>SC-C16</code>、<code>SC-C17</code>', 'P1 · MLOps + 数据团队'],
  ['<code>mlbom.py</code>', '每个上线模型都有 ML-BOM，进资产台账，能反查用到它的应用', 'SC：AI 物料清单', 'P1 · 安全架构'],
  ['<code>gate.py</code>', '准入记录进工单；上线门禁检查“BOM 存在且准入通过”', 'SDL：上线门禁', 'P1 · 安全架构'],
])}
<p>代码依赖同理：pip 的 <code>--require-hashes</code> 模式校验哈希，经公司包代理拉取。主流制品库产品提供 Hugging Face 远程仓库代理，具体能力以产品文档为准。</p>
<p>落地顺序（示例）：0–30 天盘点在用模型的来源、格式和是否固定 commit；30–90 天上线代理与隔离区扫描，新模型准入覆盖率 100%；90 天后部署门禁验签，存量 pickle 限期转换。度量：准入覆盖率、准入耗时、在用 pickle 模型数、BOM 完整率。</p>
<p>常见坑：</p>
<ol><li><strong>开发机上“先下载看看”。</strong>扫描没做，<code>torch.load</code> 已执行。对策：只在隔离区下载和扫描。</li><li><strong>用黑名单做门禁。</strong>旧名字、拼接出来的名字都会漏。对策：允许清单 + 看不懂就拒绝。</li><li><strong>在普通环境把 pickle 转成 safetensors。</strong>转换要先加载，等于在转换机上执行了代码。对策：只在无外网、用完即毁的沙箱里转换。</li><li><strong>验签只认“签名有效”。</strong>9b 里 <code>laptop-alice</code> 的签名完全有效。对策：策略按环境写明可信签名者，生产只认准入流水线身份。</li><li><strong>密钥放在模型旁边。</strong>能改模型的人也能重签。对策：生产用 Sigstore 无密钥签名或 HSM 中的私钥，签名身份只给签名任务。</li></ol>`,

/* 复盘 */ `<ol><li>pickle 是指令，不是数据：<code>REDUCE</code> 能调用任意可导入的函数，加载就是执行。</li><li>扫描只读字节，加载才执行。门禁用允许清单，看不懂就拒绝；扫描器本身也会被绕过。</li><li>safetensors 去掉了执行路径，但管不了投毒、后门和来源冒充。</li><li>来源固定到完整 commit，哈希进 lock 和 ML-BOM；结论由代码给出，人来审批。</li><li>签名回答“谁登记的”：清单 + 声明 + 信封。签名有效不等于可以用：验签必须固定签名者。</li></ol>
<p>思考题：</p>
<ol><li>业务方抱怨 UNKNOWN 误拦太多。不放松“看不懂就拒绝”，你怎样减少误拦？</li><li>供应商只能交付 pickle 且拒绝转换。你要求哪些替代控制，才同意有条件准入？</li><li>上游公开说某个模型版本被投毒。凭 ML-BOM，你多久能找出所有用到它的应用？需要哪些前提？</li><li>一个量化后的模型签名对不上原模型。设计一条“转换者再签”的链，写出转换任务要验什么、签什么、证明里写什么。</li></ol>
<p>下一关 <a href="#p04">P04</a> 把“自动检查 + 门禁”用到模型行为上。</p>`,
];
