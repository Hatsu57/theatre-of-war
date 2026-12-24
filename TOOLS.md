# Tools used to build this website

| Tool | Licence | State |
|---|---|---|
| **MakeHuman (MPFB2)** in **Blender** | CC0 (models), GPL (code) | In use: every soldier's body and face comes from it. The scripts run in Blender without a window. |
| **Kokoro-82M** (text to speech) | Apache-2.0 | In use: the commentator's recorded voice. |
| **Claude Code Game Studios** | MIT | Added in `.claude/agents/`: 49 specialist agents. Its automatic hooks and permission settings were left out on purpose. |
| **MCP for Blender** (Blender MCP) | GPL-3.0 | Added in `.mcp.json`, telemetry off. Works on a computer where Blender is open. |
| **Unreal Engine** plugin | see its plugin page | Works on a computer where the Unreal Editor is open. Unreal itself cannot run inside a web page. |
| **NVIDIA Audio2Face-3D** | see its repository | Not used by the website: needs an NVIDIA graphics card and its own server. |
| **ACE-Step 1.5** (music) | MIT | Not used by the website yet: made for a graphics card. |

## Blender MCP on your own computer

1. Install Blender and [uv](https://docs.astral.sh/uv/).
2. Download `addon.py` from https://github.com/ahujasid/blender-mcp and install it in Blender under Edit > Preferences > Add-ons.
3. In Blender's side panel (N key), open the MCP tab and connect.
4. Open this repository in Claude Code on that computer and approve the `blender` server when asked.

## ACE-Step 1.5 (music) on your own computer

It runs on a graphics card with 6 GB of memory, using its smallest model and its built-in memory saving.

1. Install [uv](https://docs.astral.sh/uv/) and [Git](https://git-scm.com/).
2. Run `git clone https://github.com/ace-step/ACE-Step-1.5`, open that folder and run `uv sync`.
3. Run `uv run acestep` and open the address it prints. The first start downloads the models.
