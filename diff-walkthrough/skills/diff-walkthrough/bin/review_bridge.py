#!/usr/bin/env python3
"""review_bridge.py — the browser<->CLI bridge for the diff-walkthrough skill.

Python 3 stdlib only (http.server, webbrowser, threading) — zero installs
required, works cold on any dev machine. This is deliberately a single
blocking foreground process: the Bash tool call that runs it already blocks
on the subprocess and captures its stdout, so "the user submitted feedback,
go read it" needs no polling loop on the caller's side at all (same shape as
`gh auth login --web`'s local OAuth-callback server).

Modes:
    review_bridge.py collect <html_file> [--timeout SECONDS]
        Serves html_file at http://127.0.0.1:<ephemeral-port>/, opens it in
        the default browser, waits for a POST /submit with a JSON body, then
        prints that JSON (and ONLY that JSON) to stdout as the last line and
        exits 0. The page must POST to /submit when the user clicks its
        final submit control.

    review_bridge.py results <html_file> [--timeout SECONDS]
        Same server shape, for a read-mostly "here's your graded results"
        page. Waits for a POST /ack (any body, even empty) so the process
        exits cleanly once the user has seen it, then exits 0.

Binds to 127.0.0.1 only (never 0.0.0.0) on an OS-assigned ephemeral port, so
there is never a port conflict and nothing is reachable off the local box.
"""
from __future__ import annotations

import argparse
import json
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

DEFAULT_TIMEOUT_S = 1800  # 30 minutes — generous, but never hangs forever


def make_handler(html_path: Path, submit_path: str, done: threading.Event, box: dict):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_a):  # silence default stderr access logging
            pass

        def do_GET(self):
            if self.path in ("/", "/index.html"):
                body = html_path.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def do_POST(self):
            if self.path != submit_path:
                self.send_response(404)
                self.end_headers()
                return
            length = int(self.headers.get("Content-Length", 0) or 0)
            raw = self.rfile.read(length) if length else b"{}"
            try:
                box["result"] = json.loads(raw or b"{}")
            except json.JSONDecodeError:
                box["result"] = {"raw": raw.decode("utf-8", "replace")}
            body = b"<html><body><p>Received \xe2\x80\x94 you can close this tab.</p></body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            done.set()

    return Handler


def serve_and_wait(html_path: Path, submit_path: str, timeout: int) -> dict:
    done = threading.Event()
    box: dict = {"result": None}
    handler = make_handler(html_path, submit_path, done, box)
    httpd = HTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    url = f"http://127.0.0.1:{port}/"

    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()

    print(f"Opening {url}", file=sys.stderr)
    webbrowser.open(url)

    try:
        if not done.wait(timeout=timeout):
            print(json.dumps({"error": "timeout waiting for browser submission"}))
            return {"error": "timeout"}
        return box["result"] or {}
    finally:
        httpd.shutdown()
        httpd.server_close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["collect", "results"])
    ap.add_argument("html_file")
    ap.add_argument("--timeout", type=int, default=DEFAULT_TIMEOUT_S)
    args = ap.parse_args()

    html_path = Path(args.html_file).resolve()
    if not html_path.is_file():
        print(json.dumps({"error": f"no such file: {html_path}"}))
        return 1

    submit_path = "/submit" if args.mode == "collect" else "/ack"
    result = serve_and_wait(html_path, submit_path, args.timeout)
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
