# -*- coding: utf-8 -*-
"""同じフォルダの音声編集版HTMLと、ローカルのIrodori CPUをつなぐ。
起動: py atelier/voice_bridge.py
voices.json の例:
{"binary":"C:/Irodori/irodori-cpu.exe","model":"C:/Irodori/model.gguf",
 "threads":4,"steps":24,"precision":"int8","voices":{"hero":{"file":"C:/Irodori/hero.voice.gguf"}}}
声の登録画面の「イロドリの声ID」には上の例なら hero を入力。
既存音声を参照する場合は、生成用途が許可されている声を登録してください。
"""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX_WAV = 8_000_000
APP = "komaatelier-voice"
ROOT = Path(__file__).resolve().parent
RUN = threading.Lock()

def run_voice(config, config_root, text, voice, dest):
    v = config["voices"][voice]
    ref = str((config_root / v["file"]).resolve()) if v.get("file") else "none"
    cmd = [
        str((config_root / config["binary"]).resolve()), "say",
        str((config_root / config["model"]).resolve()), "--voice", ref,
        "--steps", str(int(config.get("steps", 24))), "--threads", str(int(config.get("threads", 4))),
        "--precision", str(config.get("precision", "int8")), "--text", text, "-o", str(dest),
    ]
    if v.get("caption") and not v.get("file"):
        cmd.extend(("--voice-caption", v["caption"]))
    subprocess.run(cmd, timeout=870, check=True, capture_output=True, shell=False)
    if not dest.is_file() or not 44 <= dest.stat().st_size <= MAX_WAV:
        raise ValueError("Irodoriの出力がありません、または8MBを超えました")
    return dest.read_bytes()

def main():
    arg = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    arg.add_argument("--config", type=Path, default=ROOT / "voices.json")
    arg.add_argument("--html", type=Path, default=ROOT / "index.html")
    arg.add_argument("--port", type=int, default=8767)
    arg.add_argument("--no-browser", action="store_true")
    arg.add_argument("--batch", type=Path, help="生成指示JSONを読み、WAVを順に出力する")
    arg.add_argument("--out", type=Path, help="--batchの新規出力先")
    opts = arg.parse_args()
    config_file = opts.config.resolve()
    def config():
        try:
            c = json.loads(config_file.read_text(encoding="utf-8-sig"))
            if not isinstance(c.get("voices"), dict):
                return None
            if not all(isinstance(c.get(key), str) and (config_file.parent / c[key]).is_file() for key in ("binary", "model")):
                return None
            return c
        except (OSError, ValueError, TypeError, AttributeError):
            return None
    if opts.batch:
        c = config()
        if not c or not opts.out:
            arg.error("有効な --config と新規の --out フォルダを指定してください")
        d = json.loads(opts.batch.read_text(encoding="utf-8-sig"))
        if d.get("format") != "komaatelier-voice-jobs" or not isinstance(d.get("jobs"), list):
            arg.error("コマアトリエの生成指示JSONを指定してください")
        opts.out.mkdir(parents=True, exist_ok=False)
        report = []
        for j in d["jobs"]:
            entry = {"id": j["id"], "panel": int(j["panel"]), "order": int(j["order"])}
            try:
                voice, text = j["voice"], j["text"]
                if voice not in c["voices"] or not isinstance(text, str) or not 0 < len(text.strip()) <= 300:
                    raise ValueError("声IDかセリフを確認してください")
                filename = f'{entry["panel"]:02d}-{entry["order"]:02d}.wav'
                with tempfile.TemporaryDirectory() as tmp:
                    audio = run_voice(c, config_file.parent, text, voice, Path(tmp) / "voice.wav")
                (opts.out / filename).write_bytes(audio)
                entry["wav"] = filename
            except (OSError, ValueError, subprocess.SubprocessError) as exc:
                entry["error"] = str(exc)
            report.append(entry)
        (opts.out / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        return 1 if any("error" in r for r in report) else 0
    if not opts.html.is_file():
        arg.error("先に atelier/build.py を実行するか、--html で選んでください")
    host = "127.0.0.1"
    address = f"{host}:{opts.port}"
    origin = f"http://{address}"
    class Handler(BaseHTTPRequestHandler):
        def send(self, code, body, content_type):
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cross-Origin-Resource-Policy", "same-origin")
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            self.wfile.write(body)
        def reply(self, code, payload):
            self.send(code, json.dumps(payload, ensure_ascii=False).encode(), "application/json; charset=utf-8")
        def allowed(self, write=False):
            # No CORS. Require the exact loopback host and its first-party origin for synthesis.
            return self.headers.get("Host") == address and (not write or self.headers.get("Origin") == origin)
        def do_GET(self):
            if not self.allowed():
                self.reply(403, {"error": "ローカルで開いてください"})
            elif self.path == "/":
                self.send(200, opts.html.read_bytes(), "text/html; charset=utf-8")
            elif self.path == "/voice-api/info":
                c = config()
                self.reply(200, {"app": APP, "ready": bool(c), "voices": list(c["voices"]) if c else []})
            else:
                self.reply(404, {"error": "ありません"})
        def do_POST(self):
            if not self.allowed(write=True) or self.path != "/voice-api/say":
                self.reply(403, {"error": "音声編集画面から接続してください"})
                return
            if self.headers.get_content_type() != "application/json":
                self.reply(415, {"error": "JSONを指定してください"})
                return
            try:
                n = int(self.headers.get("Content-Length", "0"))
                if not 0 < n <= 16384:
                    raise ValueError()
                d = json.loads(self.rfile.read(n))
                text, voice = d["text"], d["voice"]
                if not isinstance(text, str) or not 0 < len(text.strip()) <= 300 or not isinstance(voice, str) or not 0 < len(voice) <= 80:
                    raise ValueError()
            except (ValueError, KeyError, TypeError):
                self.reply(400, {"error": "セリフと声IDを確認してください"})
                return
            c = config()
            if not c or voice not in c["voices"]:
                self.reply(404, {"error": "voices.json にこの声IDを登録してください"})
                return
            if not RUN.acquire(blocking=False):
                self.reply(409, {"error": "別の生成が実行中です。終わってから試してください"})
                return
            try:
                with tempfile.TemporaryDirectory() as tmp:
                    audio = run_voice(c, config_file.parent, text, voice, Path(tmp) / "voice.wav")
            except (OSError, ValueError, subprocess.SubprocessError, TypeError, KeyError):
                self.reply(500, {"error": "イロドリの生成に失敗しました。モデルと声設定を確認してください"})
                return
            finally:
                RUN.release()
            self.send(200, audio, "audio/wav")
    with ThreadingHTTPServer((host, opts.port), Handler) as server:
        print(f"コマアトリエ: {origin}/", flush=True)
        if not opts.no_browser:
            webbrowser.open(origin + "/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
