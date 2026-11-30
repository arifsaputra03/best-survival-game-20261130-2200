# Embervale — a survival game

[![Embervale](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/arifsaputra03/best-survival-game-20261130-2200/rank.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/arifsaputra03/best-survival-game-20261130-2200/reward.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)

**Embervale** is a complete 2D survival game that runs offline in a desktop browser from its own files — no network, no libraries, plain canvas JavaScript with synthesized WebAudio sound.

You wake on a misty pine island with nothing but an axe-less pair of hands. Chop pines for wood, mine rocks for stone, pick ember berries and mistcaps, and gather dry fiber. Before the sun sets, craft a **campfire** — when night falls, shadow wolves hunt, and only firelight keeps them back. Eat to keep hunger at bay, cook meals at the fire, bandage your wounds, and survive **five days** to win the run.

## How to play

| Input | Action |
|---|---|
| WASD / arrows | Move |
| Mouse | Aim — click to chop, mine, or attack |
| E | Gather what is nearby (or pick up drops) |
| Space | Dodge roll (brief invulnerability) |
| C or Tab | Crafting panel (click a recipe or press its number) |
| 1–4 | Eat berry / mushroom / cooked meal / use bandage |
| T | Light or put out your torch |
| M | Mute / unmute |
| R | Play again after the run ends |

## Systems

- **Day / night cycle** — 150 seconds per day; dusk brings the wolves.
- **Health, hunger, stamina** — hunger drains faster at night; starve and your health follows. Rest by a campfire while fed to recover.
- **Gathering** — trees, rocks, berry bushes, mushrooms, grass fiber; the island slowly regrows.
- **Crafting** — campfire, pine torch, stone axe, cooked meal (needs a fire), fiber bandage, wooden spikes, pine wall.
- **Wolves** — stalk, hunt, and charge at night; repelled by campfire and torch light, hurt by spikes, blocked by walls.
- **Weather** — rain rolls in off the sea; fog drifts over the island.
- **Score** — days survived, things crafted, wolves slain, resources gathered.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

An entry for the [best-survival-game-20261130-2200](https://make.fun/competitions/best-survival-game-20261130-2200) bounty on make.fun. MIT licensed.
