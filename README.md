[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/mist260314/neon-sunset-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/mist260314/neon-sunset-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# NEON SUNSET GP

A pseudo-3D anime arcade racer for [make.fun's "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

OutRun-style chase-cam driving on a 1,200-segment sunset seaside circuit: neon city, glowing tunnel arches, seaside bridge. Three laps against seven AI rivals.

## How to play

Open `game/index.html` in a browser (or the single-file build). The attract mode auto-drives from the first frame; press any key or click to take the wheel, then a 3-2-1-GO countdown.

- **Hold Up / W** to accelerate (the car only moves while the gas is held)
- **Left / Right** (or A / D) to steer, **Down / S** to brake
- **Hold Space** to drift and charge nitro (sparks blue → orange → purple); release for a nitro boost
- Overtake a rival for **+100 OVERPASS!**

## Shots

`?shot=start|play|end&seed=1` stages a reproducible scene for screenshots.

## Tech

Canvas 2D scanline engine, fixed 1/60 s simulation steps, Web Audio synth engine. No dependencies, no network.
