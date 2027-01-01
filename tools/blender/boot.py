# Runs inside Blender: loads the MCP for Blender add-on and opens its port (this computer only).
import importlib.util, os, sys
import bpy

spec = importlib.util.spec_from_file_location("blender_mcp_addon", os.environ["RC_ADDON"])
addon = importlib.util.module_from_spec(spec); sys.modules[spec.name] = addon; spec.loader.exec_module(addon); addon.register()

def start():
    port = int(os.environ["BLENDER_PORT"]); server = getattr(bpy.types, "blendermcp_server", None)
    if server and server.port != port:  # the add-on may already have opened its usual port
        server.stop(); server = None
    if not server:
        server = bpy.types.blendermcp_server = addon.BlenderMCPServer(port=port)
    if not server.running:
        server.start()
    print("RC-READY" if server.running else "RC-FAILED", flush=True)

bpy.app.timers.register(start, first_interval=1)
