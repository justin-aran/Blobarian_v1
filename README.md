<div align="center">

![Blobarian: an old traveller chases a happy slime down a painted meadow road](docs/title.jpg)

# 🟠 Blobarian

**Half blob. Half barbarian. Entirely hungry.**

Aww a cute slime! Oh... It attacks? Help it's trying to it me!

A wave-defence brawler that runs in your browser,<br>starring a slime who eats its enemies and fights with their tricks.

</div>

---

## 🍡 The story so far

An old traveller has a long road to walk and five gates to light.
The road is full of masked spirits who would rather he didn't.

Luckily, he has you. You are small. You are round. You wobble when you land.

You are also the most dangerous thing for miles.

## 👄 Eat first, ask questions never

![The slime stretches a beaten spirit into its open mouth](docs/swallow.jpg)

1. **Knock a spirit out.** It drifts off to sleep, glowing.
2. **Press E.** It goes into your mouth like a noodle.
3. **Hit something else.** Your finishing moves now taste of whoever you just ate.

| Flavour | What your finishing move does |
| --- | --- |
| 🟣 **Shadow** | Two shades repeat it |
| 🟠 **Ember** | It explodes and burns |
| 🔵 **Tide** | It drags everyone together |
| 🟤 **Stone** | Rock spikes throw everyone up and break guards |

Mix two for a blend: **Ghost Fire**, **Molten**, **Nightfall**, **Steam**, **Undertow** or **Mudslide**.

> **Good manners:** press **Q** to share your meal with the traveller. His shelter takes on the flavour and hits back.

## 🫙 The Belly

Nothing you swallow is ever wasted. It stays in your belly, **for good**, and feeds its flavour.

| Jar | Every level | Level 10 | Level 20 |
| --- | --- | --- | --- |
| 🟣 **Shadow** | More damage | **Echo:** a shade repeats your dash hit | **Twin:** dodge late and a twin takes the blows |
| 🟠 **Ember** | Stronger flavours | **Hot floor:** finishers leave burning ground | **Popcorn:** burning spirits burst |
| 🟤 **Stone** | More health | **Thick skin:** the first hit at each gate does nothing | **Belly flop:** landing shakes everyone near |
| 🔵 **Tide** | Faster Flow | **Puddle:** your dash leaves a slowing puddle | **Big drain:** finishers pull spirits in and heal you |

Your slime grows as it fills, and the spirits whose power it kept nap inside the jelly.

> **Table manners:** swallow a spirit yourself with **E** and it counts double.

## 🎮 How to be a menace

| Key | What it does |
| --- | --- |
| **Mouse** | Look around |
| **Left click** | Light hit |
| **Right click** | Heavy hit |
| **W A S D** | Move |
| **Space** | Jump |
| **C** or **Shift** | Dash |
| **E** | Eat a blow, or a dazed spirit |
| **Q** | Shield the traveller, or share a meal |
| **F** | Become a swordsman, when full |
| **Tab** | Move list |
| **P** | Pause |

**Three combos to start with** (L is light, H is heavy):

- `L L L L` two wide spinning cuts, for when you are surrounded
- `L L H` throw one into the air and follow it up
- `L L L H` a crushing blow that breaks any guard

**One rule to remember:** gold blows can be eaten. Red ones can't. Get out of the way.

## 🏮 Two roads, two very bad ideas at the end

| | Road | What to expect |
| --- | --- | --- |
| **1** | **The Meadow Road** | Sunshine, tall grass, and **The Old Hunger** |
| **2** | **The Drowned Terraces** | A bell, rising water, and **The Bell-Eater** |

![The Old Hunger rises over the road, arms spread](docs/boss.jpg)

Every gate you light lets you grow something new: tusks, a curling tail, springy ears, a mane of flame. By the fifth, you will not look the way you started.

Between fights, visit the **Wardrobe** to dress your slime. You can also poke it. It has opinions.

## 🚀 Wake the blob

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev
```

Then open **http://localhost:5178** and turn your sound on. It plays on phones and tablets too, with a joystick and buttons for your thumbs. Your hits play notes, and a good combo is a tune.

To build a version you can host:

```bash
npm run build
```

## 🫧 What's inside the jelly

- **[Three.js](https://threejs.org)** draws the world, and **[Vite](https://vite.dev)** serves it.
- **No model files.** The slime, the traveller, the spirits and the land are all shaped in code.
- **The painted look** comes from hand-written shaders.
- **The music** is played live by the game. It is jazz, until a boss arrives.

| Where | What lives there |
| --- | --- |
| `src/game.js` | The rules: waves, eating, growing |
| `src/fight.js`, `src/moves.js` | Combos and flavours |
| `src/spirits.js` | Everyone who wants to stop you |
| `src/slime.js` | You |
| `src/belly.js`, `src/jars.js` | Everything you ever ate |
| `src/levels.js` | The two roads |
| `src/touch.js` | Playing with your thumbs |
| `src/music.js`, `src/haunt.js` | The band, and the thing that scares the band |

## ⚖️ License and privacy

© 2026 Justin Jhon Aran. All rights reserved. You are welcome to play it and to record or stream it, but please ask before copying, changing or re-uploading it. See [LICENSE](LICENSE) and [PRIVACY.md](PRIVACY.md).

The game was built with the help of Claude, an AI model by Anthropic.

## 💛 Thank you

- **Sounds:** CC0 packs by **rubberduck** and **wubitog** on [OpenGameArt](https://opengameart.org). The full list is in [`src/sounds/CREDITS.txt`](src/sounds/CREDITS.txt).
- **Fonts:** **Fredoka** (the blob) and **New Rocker** (the barbarian), both under the SIL Open Font License.

<div align="center">

---

*No spirits were harmed in the making of this game.*<br>*They were delicious.*

</div>
