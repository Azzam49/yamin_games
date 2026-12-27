# Barnyard Football

A phone game (see "Phone games" in ../CLAUDE.md): live football for 2 to 8 players in two teams. The TV shows the whole farmyard pitch from above, phones are the controllers.

## Rules
- Two teams of 1 to 4. A barn stands at each end and its closed door is the goal. The ball is a pumpkin. Any touch of the pumpkin on the door is a goal, also when it is dribbled in or kicked in by a defender (own goal).
- Most goals after 3 minutes wins. The clock stands still during a celebration. A shot already on its way when time runs out still counts.
- No fouls, no offside, no throw-ins: the pumpkin bounces off the fences and play never stops.
- A draw goes on: the fences and barns slowly roll inwards, and the next goal wins.
- After a goal the team that conceded kicks off. The slow-motion replay is skipped when half of the people press Kick, or with a click or key at the TV.
- **Geese:** 1 against 1 and 2 against 2 have nobody to stay at home, so a goose guards each door. With 3 or 4 it only comes out when the pumpkin enters a half and the whole team has left the door alone; beating the last defender does not call it. Without it, teams that all chase the pumpkin made about 25 goals a match. A goose is slow, can be outwitted and never keeps the pumpkin.
- The pitch and the doors are smaller for smaller teams.

## Controls
- Joystick: run. Walk into the pumpkin to dribble it; no button needed.
- **Kick:** a tap is a pass, holding is a harder shot. It leaves in the direction of the stick, or straight ahead. It may be held before the pumpkin arrives, and a kick released a moment too early still counts.
- **Tackle:** a short charge. Hits an opponent: they tumble and lose the pumpkin. Misses: you slide through the mud. A charge that only hits the pumpkin knocks it loose. After a tumble nobody can be tackled again for a second. Teammates can't be tackled.
- Gentle aim help: passes bend to a teammate who is roughly in that direction, shots bend into the goal when they were nearly on target.

## Animals
Sheep (all-rounder), pig (heavy, slow, hard to push off the pumpkin), chicken (fastest, light, soft kick), goat (hardest kick). Two players may pick the same animal.

Four more, each with one trait that works by itself:
- **Cow:** big and heavy, but takes long to turn. Easy to run around, hard to get past.
- **Duck:** hardly slips in rain, mud or on ice. Softer kick, and it wades a little slower through snow.
- **Donkey:** kicks harder the more it kicks away from where it is facing, up to about a third.
- **Rabbit:** quick to start. Hops over a tackle by itself, then rests for 26 seconds. The carrot beside it shows whether it can hop.

The numbers are in `ANIMALS` in `rules.js`. `node test.js balance` measures them: how much one of each animal changes the chance to win, between equal computers. Aim for at most about 6% in the normal game and 12% with changes, in 1 against 1 and in teams. A few changes to the rules pull the animals closer together, because one strength would decide everything there (`prepare` in `extras.js`).

**Extra help** is a switch for each person while picking an animal, for children and beginners: more help with aiming, a shorter tumble, and the pumpkin is harder to take away. A little sprout on the name tag shows it. Between equals it wins about 65% of the matches.

## Who is who
- **Team = scarf and pattern.** Foxes: plain orange. Badgers: black and white stripes. No player color is orange or striped. The same scarf, a fox and a badger mark the barns and the score, and the ring around each animal repeats the pattern.
- **Player = color, symbol and name.** The blanket on the animal's back has the player's color and symbol, and a tag above shows symbol and name.
- Foxes always play from left to right.

## Teams
- `Mixed`: people are spread over both teams at random. `Choose`: everybody picks a team on their phone, at most 4 on one side.
- Computers from the lobby fill the smaller side first. If the sides are still uneven, helpers join. They take free colors and are marked as computers.
- Lost phones are played by the computer until they return (the shell asks first).
- `Tournament`: 3 or 5 matches. Teams are mixed anew each match so that people play with different teammates. Personal points: 3 for a win, 1 for a goal, 1 for an assist. Own goals cost nothing. With only two players the teams cannot be mixed.

## The pumpkin
- Rolls a little oddly, more so with age. Every kick and hard bounce adds cracks, which slowly turn into a grin. It cracks faster in small teams, where fewer kicks are made.
- When it is ripe it glows and wobbles, and bursts at the next bounce off a fence. A fresh one drops from the sky near that place, but never close to a goal.
- Never stuck: round corners, fences push gently inwards, and when it has hardly moved for a while it squirts out to open space by itself.

## Surprises (can be turned off)
Every 35 to 55 seconds of play, never in the last seconds or in extra time. Always announced on TV and phones about two seconds before: rain (slippery), a tractor (crosses near the middle, pushes everything aside), the farmer's dog (steals the pumpkin for a moment, never scores).

## Other ways to play
Everything here is off by default and chosen on the Modifications page. A normal match never asks `extras.js`, and `node test.js same <old copy>` proves that it is still the same game, step by step. What does not go together is not offered (`fits` in `extras.js`).

**Modes**
- **First to 5:** no clock and no extra time, only the fifth goal ends it.
- **Two Pumpkins:** both count, and the doors are smaller. Every goal is followed by a kick-off with both on the middle line. Nobody can take two.
- **Hot Pumpkin:** no goals. The pumpkin gets redder, smokes and shakes, and bursts after an uncertain time. The team whose half it is on loses the point. No dog here, it would decide the point.
- **Shoot-out:** one kicks, one defends, in turns, with everybody getting a turn. Tackle is a dive for the one at the door, who only takes small steps: with a normal reaction (0.3 s), running saves hardly any corner shot and diving about half, while a kick down the middle is always saved. `test.js` checks this. The others cheer from their phones. A draw goes on in pairs, each from a little closer to the door. After eight extra pairs it is a draw, so it always ends.
- **Solo** (3 to 8): a round paddock with a small door for everybody. A goal is worth 2, letting one in costs 1, never below zero. **Against ganging up:** a door that let one in stays shut for 11 seconds, whoever let in more than the others has a smaller door, and the next pumpkin falls near them. No tractor or hay, they would drive through the sheds.

**Pitches**
- **Snow:** the pumpkin slides far, everybody slips, and snowbanks along the fence take the speed out of it. No rain.
- **Orchard:** trees to bounce off. A hard shot at a tree shakes an apple loose; whoever eats it is faster for three seconds. Not in the shoot-out.

**Farm Rules**, one at a time: giant pumpkin, bouncy fences, wide doors, moonlight, quick feet, tiny animals. "Surprise me" picks another one for every match. It is announced before the match, and a sign on the TV shows it all the time.

**Extras:** molehills, a rolling bale of hay and a parade of ducklings. Each is certain to come at least once in a match. Match length 2, 3 or 5 minutes. Goal dances: every animal celebrates in its own way.

## Files
- `rules.js`: the whole match as a simulation without a screen, 60 steps a second. `ai.js`: computer players.
- `extras.js`: all other ways to play, without a screen. `extras-ai.js`: how computers play them. `extras-art.js`: how they look. `extras-lobby.js`: the Modifications page.
- `art.js`: all drawings, also used by the phone. `scene.js`: draws the match. `sound.js`: this game's own sounds. `game.js`: teams, matches, replay, tournament.
- `phone.js`, `phone.css`: the screen for picking an animal and a team.
- `test.js`: `node test.js` checks the rules and the computers; `node test.js balance` plays many more matches; `node test.js browser [solo teams eight lost cup five two hot shoot each crowd league winter orchard rules mods gone turns]` plays with real phones in Chrome (`test-browser.js`).
