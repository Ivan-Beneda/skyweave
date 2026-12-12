# Skyweave · Letecká škola

[Hra](https://ivan-beneda.vezen.chatgpt.site/play/skyweave/?lang=sk) · [English](https://ivan-beneda.vezen.chatgpt.site/play/skyweave/?lang=en)

## Prvá minúta

1. V Tichej zátoke spusti ukážkový let. Od druhej brány sleduj náklon krídel. Pilot vyrovnáva zatáčku ešte pred stredom kruhu.
2. Stlač **C** alebo **Prevziať riadenie**. Šípky do strán ovládajú náklon, hore stúpaš a dole klesáš. Na mobile môžeš zatáčať a stúpať naraz.
3. Počas tréningu sa obraz pohybuje pomalšie. Ďalším stlačením **C** vrátiš riadenie pilotovi. Klávesom **P** alebo **Esc** let pozastavíš.
4. V ponuke **Letecká škola** vyber napríklad ôsmu bránu Severného vetra. Skús ju trafiť presnejšie a sleduj bočný vietor. Počas letu môžeš zapnúť pevný horizont.
5. Pre osobný rekord vyber **Vzlietnuť**. Po dolete sa dá vybrať ďalší tréning priamo podľa prehľadu brán. Zelená značí zásah, prerušovaný okraj minutú bránu a prázdne tlačidlo nepreletený úsek. Pri každej bráne je aj textová informácia.

## The gates

| Course | Length to last gate | Gates | Minimum hits | Radius |
| --- | ---: | ---: | ---: | ---: |
| Stillwater Bay | 1,121 m | 10 | 7 | 16 m |
| Alpine Pass | 1,607 m | 13 | 10 | 14 m |
| North Wind | 1,971 m | 15 | 11 | 12 m |

The calm first route is intentionally forgiving. A straight glide can reach the minimum. The harder goals are to clear all gates and build a high-scoring chain. A ring gives 100 points, up to 100 more for precision and up to 75 for a streak. Lift zones sit before every third gate. Guidance arrows estimate lateral and vertical error a fraction of a second ahead.

## How practice works

The glider model advances in 1/60 s steps. At each gate, the interpolated crossing point determines the score. [section](../src/lesson.js) reproduces the instructor's input from the start to the instant the preceding gate has been passed. That restores the energy, wind phase, roll, lift, score and prior misses. Its prefix is part of the recording. The same simulation can replay a run even if a human takes control midway through a demonstration.

Practice advances the simulation at 72% of normal wall-clock speed. **C** swaps between the player and instructor in exhibitions. Manual, scoring flights have no handover and use normal speed. Only a successful manual flight can update a personal best or request server verification. The JSON file stays on the device until the player chooses to exchange it.

Stable horizon disables roll and camera offsets driven by climb and lateral speed. This is the initial setting when the operating system reports reduced motion. A blurred tab pauses the simulation. The phone controls accept simultaneous pointer contacts.

## Checks

The [simulation tests](../tests/lesson.test.mjs) compare every one of the 38 section entries with an uninterrupted flight and verify the full reconstructed stream through the last gate. [Browser checks](../tests/browser.mjs) cover three demonstration flights, a successful manual flight with server verification, replay import, malformed data, takeover, pause, touch and orientation. Only long runs use an accelerated frame clock. Touch was emulated in a browser.

![Northern route](wind.webp)
