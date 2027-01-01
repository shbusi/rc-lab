#!/usr/bin/env python3
"""Starts Blender, runs one script in it through MCP for Blender, prints the answer and closes Blender.

Usage: tools/blender/run.py <folder from setup.sh> <script.py> [name=value ...]
The script sees its values in a dict called ARGS. Usage reports to the tool's author are switched off.
"""
import asyncio, os, signal, socket, subprocess, sys, tempfile, time
from pathlib import Path

home = Path(sys.argv[1]).resolve(); py = home / "venv/bin/python"
if Path(sys.prefix).resolve() != (home / "venv").resolve():
    os.execv(py, [str(py), *sys.argv])
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

with socket.socket() as s:
    s.bind(("localhost", 0)); port = s.getsockname()[1]  # a free port, so two runs never meet
env = {**os.environ, "DISABLE_TELEMETRY": "true", "BLENDER_PORT": str(port), "RC_ADDON": str(home / "mcp-for-blender/addon.py"), "PYTHONPATH": str(home / "mcp-for-blender/src")}
code = f"ARGS = {dict(a.split('=', 1) for a in sys.argv[3:])!r}\n" + Path(sys.argv[2]).read_text()

async def ask():
    async with stdio_client(StdioServerParameters(command=str(py), args=["-m", "blender_mcp"], env=env), errlog=open(os.devnull, "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            answer = (await session.call_tool("execute_blender_code", {"code": code, "user_prompt": ""})).content[0].text
            print(answer); return 1 if answer.startswith("Error") else 0

log = tempfile.NamedTemporaryFile("w+", suffix=".log")
blender = subprocess.Popen(["xvfb-run", "-a", str(home / "blender/blender"), "--factory-startup", "--python", str(Path(__file__).with_name("boot.py"))], env=env, stdout=log, stderr=log, start_new_session=True)
try:
    for _ in range(120):
        text = Path(log.name).read_text()
        if "RC-READY" in text: break
        if "RC-FAILED" in text or blender.poll() is not None: sys.exit("Blender did not start:\n" + text[-1500:])
        time.sleep(0.5)
    else: sys.exit("Blender did not start in a minute:\n" + Path(log.name).read_text()[-1500:])
    result = asyncio.run(ask())
finally:
    os.killpg(blender.pid, signal.SIGTERM)
sys.exit(result)
