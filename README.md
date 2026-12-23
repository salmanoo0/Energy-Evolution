# Waterwheel to Wi-Fi

A browser game about how people learned to make energy and talk over distance, from water mills to 5G and internet satellites.

**Play it: https://salmanoo0.github.io/Energy-Evolution/**

![A coal mine feeding a boiler, crusher and press by conveyor belt](screenshot.jpg)

## Two modes

- **Space:** scroll straight up from the ground, through the clouds, past the satellites and on to the Moon, in one continuous sky. Float airships that really carry phone signal, launch satellites and a space station, look through a space telescope, and build a working base on the Moon. Heights are true near the ground and squeezed further up. **Real scale** shows the true distance.
- **Guide:** every machine explained: what it does, when to use it and why, with a working example you can try without touching your own game.
- **Business:** start in the 1690s or in 2027 with the money you choose. Hire contractors or build from your own blueprints, negotiate and sign contracts with penalties for downtime, hire staff, pitch to investors, bid for radio licences, and win customers from six rival companies. A calendar shows every deadline. Seven days without money and you are bankrupt.
- **Campaign:** start with $600 and a river. Mill flour, mine coal, move it on conveyor belts, research inventions, and run your own power, telecom and phone companies. There are 35 missions.
- **Sandbox:** every part is free. Eight eras of history, each with a working example to take apart.

It works on phones and tablets as well as computers. On a phone, open the link and choose "Add to Home Screen" in the browser menu to play it full screen.

## World size

Pick a size before you start, or press **World** at any time: the original 3 km valley, or a generated world of 25, 100, 500, 2,000 or 5,000 km. Every map has a number, so friends can play the same one.

![A generated city at night](city.jpg)

Cities in generated worlds are real size, up to 21 km across and 2 million people, with homes, hospitals, schools, factories, airports and more. They use your electricity, water, data and goods. Freight yards deliver by lorry and ship.

## Measuring and points

Press **Measure** (or R) and click two points to see the distance, and whether towers, phones or cables can span it. Press **Points** (or P) to save a spot, then come back with the button at the screen edge or keys 1 to 9. B goes back to where you were.

## Copying, eclipses and space junk

- Press **Copy** (or V), drag a box around some machines and click where the copy should go. Settings, wires and belts come along.
- The Moon changes shape through its month. A solar eclipse cuts solar farms for hours, and a lunar eclipse turns the Moon red.
- Satellites at the same height can collide. The pieces threaten everything else in low orbit until a clean-up satellite removes them.
- Press H to hide every button.

## Real distances

- Phones reach a tower from about 3 km (fast 5G) to 35 km or more (1G and 2G), using the Hata, COST-231 and 3GPP path loss formulas.
- Towers link to neighbours by microwave dish, up to 50 km and only in line of sight over hills and the curve of the Earth.
- An ordinary fibre cable works to 80 km. Exchanges, data centres, cities and landing stations carry amplifiers and can be joined over any distance.
- Shortwave bounces off the sky by day and night at different frequencies. Undersea power lines over 80 km are HVDC.
- Not real: machines, trees and cities run on a fast clock, sizes are simplified, and one tower stands for the many a real city needs.

## What is simulated

- **Water:** pressure from height, pipe friction (Darcy–Weisbach), pumps, and suction that fails past about 10 m
- **Steam:** boiling point against pressure, turbines, condenser vacuum
- **Electricity:** every voltage and current in a network solved together, wire losses, transformers, and a grid frequency that sags under load
- **Radio:** signal loss, hills, noise, interference, and Shannon's limit on speed

Some things are simplified so the game stays playable. The Help button in the game lists them.

## Run it yourself

There is nothing to install or build. Download the files and serve the folder, for example with `python3 -m http.server`, then open `http://localhost:8000`.

It is plain JavaScript drawn on a canvas, with no libraries. The physics is in `js/sim.js` and `js/parts.js`, the campaign is in `js/game.js`, the business rules are in `js/business.js` with their screens in `js/bizui.js`, and the world generator is in `js/world.js`.

## Credits

Idea and design direction by [salmanoo0](https://github.com/salmanoo0). Code written with Claude.
