# Tools used to build this website

| Tool | Licence | State |
|---|---|---|
| **MakeHuman (MPFB2)** in **Blender** | CC0 (models), GPL (code) | In use: every soldier's body and face comes from it. The scripts run in Blender without a window. |
| **Kokoro-82M** (text to speech) | Apache-2.0 | In use: the commentator's recorded voice. |
| **Claude Code Game Studios** | MIT | Added in `.claude/agents/`: 49 specialist agents. Its automatic hooks and permission settings were left out on purpose. |
| **Blender 4.2.3** | GPL | In use: soldiers (with jointed hands, clothes and armour cut to the body), horses and houses. The scripts are in [tools/blender](tools/blender) and can run on GitHub (see below). |
| **MCP for Blender** (Blender MCP) | GPL-3.0 | Added in `.mcp.json`, telemetry off. Works on a computer where Blender is open. |
| **Unreal Engine** plugin | see its plugin page | Works on a computer where the Unreal Editor is open. Unreal itself cannot run inside a web page. |
| **NVIDIA Audio2Face-3D** | see its repository | Not used by the website: needs an NVIDIA graphics card and its own server. |
| **ACE-Step 1.5** (music) | MIT | Works, with or without a graphics card. It composed six pieces that play on the website ([pieces.json](tools/music/pieces.json)). The scripts are in [tools/music](tools/music) and can run on GitHub (see below). |

## Run them on GitHub, with nothing to install

1. Open the [Actions page](https://github.com/Hatsu57/theatre-of-war/actions) of this repository.
2. Choose **Make music (ACE-Step)** or **Build in Blender** on the left.
3. Press **Run workflow**, fill in the boxes and press the green button.
4. When the run has a green tick, open it and download the result under **Artifacts**.

- **Make music (ACE-Step)**: describe the music, its length, speed and key. The result is a `.flac` and an `.mp3`.
- **Build in Blender**: `watchtower` is an example (3D model, Blender file and picture); `soldiers and horses` rebuilds the website's figures.

They run only when somebody with access to this repository presses the button, and change nothing in it.

### What the soldiers' scripts do

`tools/blender/run.sh soldiers fig out` writes `figures.js`, `uniforms.js` and `helms.js`, the three files with every part a soldier can wear.

| Script | What it makes |
|---|---|
| `figures_body.py` | The body, hands and weights of the skeleton, from MakeHuman. |
| `figures_wear.py` | Garments draped on the body by Blender's cloth solver: tunics, coats, uniforms, greatcoats, mail, trousers. Slow, so the results are kept in `fig`. |
| `figures_uniform.py` | Skirts and tails of coats. |
| `figures_hats.py`, `figures_headgear.py`, `figures_helms.py` | Janissary headgear; hats and helmets from 1700; helmets, hoods, hats, collars and neckcloths before 1700. |
| `figures_shoes.py`, `figures_plate.py` | Shoes, boots, gaiters, puttees and leg windings; plate armour. |
| `figures_folds.py`, `folds_map.py` | The map of folds and seams all cloth shares (`cloth-folds.js`). |
| `figures_faces.py` | Twelve faces from MakeHuman (`faces.js`); each soldier is a mix of two of those of his people. |
| `figures_pack.py` | Everything at four levels of detail, checked against the body and packed for the website. |

The mix of clothes and helmets in an army is a reconstruction in the manner of its time, not a count from a source.

### The soldiers' gallery

`tools/blender/characters` makes the pictures under **Soldiers of every age**.

| Script | What it does |
|---|---|
| `list.py` | The soldiers: people, year and pose (`figures.json`). |
| `bake.js`, `bake.cjs` | Takes each soldier out of the website, posed and dressed, as a 3D model with painted textures. `bake.py` does the same on a computer without Node. |
| `render.py` | Lights and photographs them in Blender: skin that lets light through, real hairs, metal, woven cloth. `gpu=1` uses the graphics card. |
| `parade.py` | Stands them in rows in an open Blender window, to walk round them. |

Each man stands for a type of soldier; none is a portrait.

## Blender MCP on your own computer

With it, Claude builds and changes things in the Blender window you have open.

1. Install [Blender](https://www.blender.org/download/) and [uv](https://docs.astral.sh/uv/).
2. Run `uvx mcp-for-blender==2.7.0 install-addon` (the project is on GitHub: [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender)).
3. In Blender, open Edit > Preferences > Add-ons and switch on **MCP for Blender**. Leave its telemetry off if you do not want to share usage data.
4. Open this repository in Claude Code on that computer and approve the `blender` server when asked.

## ACE-Step 1.5 (music) on your own computer

It runs on a graphics card with 6 GB of memory, using its smallest model and its built-in memory saving.

1. Install [uv](https://docs.astral.sh/uv/) and [Git](https://git-scm.com/).
2. Run `git clone https://github.com/ace-step/ACE-Step-1.5`, open that folder and run `uv sync`.
3. Run `uv run acestep` and open the address it prints. The first start downloads the models.

On Linux, `tools/music/run.sh` does the same without a window and without a graphics card (16 GB of memory).
