# Cat Simulator Specification

Status: Implemented | Updated: 2026-12-05 | Tests: `tests/unit`, `tests/integration`, `tests/scenarios`

## Purpose

A playful first-person 3D cat game for desktop and mobile browsers: explore a flat, eat, hunt, and meet the cat from next door.

## Requirements

### Requirement: Exploration
The player SHALL move through a furnished flat in first person at cat height, colliding with walls and furniture, and SHALL be able to jump onto furniture.

#### Scenario: Jump onto the sofa
- GIVEN the cat is on the floor in front of the sofa
- WHEN the player moves forward and jumps
- THEN the cat lands standing on the sofa seat

#### Scenario: Climb to the top shelf
- GIVEN the cat is beside the cat tree
- WHEN the player jumps platform to platform
- THEN the cat can reach the top of the bookshelf

#### Scenario: Walk under a table
- GIVEN a table on legs
- WHEN the cat walks at it
- THEN the cat passes underneath, and cannot jump through the table top

### Requirement: Food
The flat SHALL contain food items worth points. An item is eaten with the action control when the cat is next to it and at about its height.

#### Scenario: Eat kibble
- GIVEN the cat is beside the kibble bowl
- WHEN the player presses the action control
- THEN the kibble disappears, the score rises by its value, and feedback is shown

#### Scenario: Food on high surfaces
- GIVEN food on top of the bookshelf
- WHEN the cat is on the floor below
- THEN the food cannot be eaten until the cat climbs up

### Requirement: Mice
Mice SHALL wander the floor, flee when they see the cat, and be caught only by pouncing. Caught mice are replaced after a delay.

#### Scenario: Pounce
- GIVEN a mouse just ahead
- WHEN the player presses the action control with no food in reach
- THEN the cat lunges forward, catches the mouse and scores

#### Scenario: Ambush
- GIVEN the cat is on furniture above a mouse's line of sight
- WHEN the cat pounces down onto the mouse
- THEN the catch scores a bonus

### Requirement: Rival encounter
Partway through the round another cat SHALL enter through a visible cat flap. The game SHALL pause and require the player to choose **befriend** or **fight**. The two choices SHALL play differently and score differently.

#### Scenario: Explicit choice
- GIVEN the rival has come in and met the player
- WHEN the choice dialog is shown
- THEN the clock is stopped and nothing happens until the player picks an option

#### Scenario: Player is out when the rival calls
- GIVEN the player is in the yard or the upstairs flat
- WHEN the rival comes in, however long the player stays away
- THEN the rival waits by the cat flap, no choice is shown, no fight starts and no food is taken
- AND when the player walks back into the home flat the choice is shown with the two cats in the same room
- AND a fight chosen then starts with its full time limit

#### Scenario: Befriend
- WHEN the player chooses befriend
- THEN a bonus is awarded, the rival stays as a friend, and from then on periodically catches mice that score for the player

#### Scenario: Fight and win
- WHEN the player chooses fight and lands three pounces on the rival
- THEN each hit scores, a victory bonus is awarded, points are doubled for a limited time, and the rival leaves through the cat flap

#### Scenario: Fight and get hit
- GIVEN a fight is in progress
- WHEN the rival's lunge reaches the player on the floor
- THEN the player loses points, is knocked back and loses the combo

#### Scenario: Fight timeout
- GIVEN a fight is in progress
- WHEN the fight timer runs out
- THEN the rival takes the most valuable remaining food and leaves

### Requirement: Objective, scoring and replay
The round SHALL have a time limit and a target score shown on screen. Quick successive scores SHALL build a combo multiplier. When time runs out the game SHALL show the result, a rank and a way to play again.

#### Scenario: Round end
- WHEN the clock reaches zero
- THEN the result screen shows score, whether the goal was met, rank, stats and the rival outcome

#### Scenario: Replay
- WHEN the player chooses Play again
- THEN a fresh round starts with score zero and all food restored

### Requirement: A connected world
The home flat, a yard and an upstairs flat SHALL form one walkable space. The cat SHALL pass through each cat flap in both directions by walking at it, climb and descend stairs on foot, and be stopped by walls, fences and the closed front door. Layout assumptions: `docs/DECISIONS.md` ADR-008.

#### Scenario: Upstairs and back
- GIVEN the cat is in the home living room
- WHEN the player walks out of the cat flap, up the outside stairs and through the neighbours' flap, then retraces the route
- THEN the cat is upstairs and then home again, each flap has swung, and no teleport was involved

#### Scenario: First visit pays once
- WHEN the cat enters the yard or the upstairs flat for the first time
- THEN it scores an exploration bonus, and later visits score nothing

#### Scenario: Closed front door
- GIVEN the cat has walked down the inside stairs
- WHEN it pushes at the front door
- THEN it stays inside

### Requirement: Puzzles
The world SHALL contain four puzzles (red dot, mugs, dance mat, yarn), each solvable through ordinary movement and the action control, each giving feedback at every step, and each paying its reward once.

#### Scenario: Wrong mug
- GIVEN three mugs and a note that gives their order
- WHEN the cat bats a mug out of order
- THEN the mugs reset, the player is told why, and points already paid for a mug are not paid again

#### Scenario: Copy the tune
- GIVEN the dance mat has played its four notes
- WHEN the cat steps on the pads in that order
- THEN the puzzle is solved; a wrong step replays the tune instead

#### Scenario: Yarn cannot be lost
- WHEN the ball comes to rest where the cat cannot get behind it
- THEN it rolls back into the open

### Requirement: Nap spots
The world SHALL contain unusual nap spots. Finding a spot and sleeping in it SHALL each score once per spot per round.

#### Scenario: No farming
- GIVEN the cat has napped in the cardboard box
- WHEN it naps there again
- THEN the nap happens, the player is told it has been done, and no points are awarded

#### Scenario: Interrupted
- WHEN the player moves during a nap
- THEN the nap ends without a score and can be tried again

#### Scenario: A nap is paid for where it is slept
- GIVEN the cat runs onto a nap spot
- WHEN the player starts a nap
- THEN the cat stops where it is rather than sliding on
- AND a nap is only scored if the cat is still on the spot it started on when the nap ends

### Requirement: Gary, the upstairs cat
The upstairs flat SHALL have a resident cat, Gary: fat, ginger, lazy and visibly different from Biscuit. Gary SHALL NOT be fightable: nothing the player does to him costs points, deals damage or starts a fight. The action control beside him SHALL nudge him over; he SHALL be drawn rolling onto his back and getting up again unaided.

#### Scenario: Nudge
- GIVEN the cat is beside Gary and not carrying anything
- WHEN the player uses the action control
- THEN Gary rolls onto his back, stays there a moment, and rights himself
- AND only the first roll of a round scores

#### Scenario: Pounce
- WHEN the cat pounces onto Gary
- THEN he rolls over in the same way, and neither cat is hurt

### Requirement: Gifts for Gary
The world SHALL contain gifts the cat can find, pick up, carry one at a time and give to Gary. Each gift SHALL score once, on delivery, with more points the further it has to be carried, plus a one-off bonus for the full set.

#### Scenario: Deliver a gift
- GIVEN the cat has picked up the odd sock
- WHEN it reaches Gary and uses the action control
- THEN the gift's points are awarded once, Gary keeps the gift, and the player is told what he makes of it

#### Scenario: No farming
- GIVEN a gift has been given to Gary
- THEN it cannot be picked up again, and further presses beside Gary only nudge him

#### Scenario: Dropped
- GIVEN the cat is carrying a gift
- WHEN Biscuit lands a swipe
- THEN the gift goes back to where it was found and can be fetched again

### Requirement: Mischief — knocking things off
The world SHALL contain things left near an edge (nine: five at home, one in the yard, three upstairs) that the cat can bat off with the action control while standing on the same surface. Each SHALL fall once, stay on the floor, and score once, with a one-off bonus for the full set. Food in reach is eaten first. During the fight with Biscuit the action control SHALL remain a pounce.

#### Scenario: Knock it off
- GIVEN the cat has jumped onto the coffee table beside the TV remote
- WHEN it uses the action control
- THEN the remote falls to the floor, its points are awarded once, and the count on the HUD goes up

#### Scenario: No farming
- GIVEN a thing has been knocked off
- THEN the action control beside it is an ordinary pounce again and pays nothing more

### Requirement: Scratching and the zoomies
The world SHALL contain scratching posts (the cat tree, a fence post, the arm of the upstairs sofa). Three uses of the action control beside one SHALL start the zoomies: a ten-second burst of extra speed, shown on the HUD. A post SHALL pay once per round and rest for a while after each burst. While a post is resting, during the fight with Biscuit, or with a mouse close enough to chase, the action control SHALL remain a pounce.

#### Scenario: Zoomies
- GIVEN the cat stands at the cat-tree post
- WHEN it scratches three times
- THEN it moves faster than a sprint for ten seconds, and is told when it wears off

### Requirement: First-play coaching
A new player SHALL be shown one short tip at a time (look, walk, jump, action), worded for the device in use, each cleared by doing what it says. Once all are done the tips SHALL stay off on later visits until asked for again.

### Requirement: Comfort settings
The start and pause screens SHALL offer look speed (0.5× to 2×), inverted up/down look, a left-handed touch layout and the tips switch, usable by keyboard and by touch, and remembered in the browser. They SHALL NOT affect scoring.

#### Scenario: Left-handed phone
- GIVEN the left-handed layout is chosen
- THEN the joystick is under the right thumb and the buttons under the left, nothing overlaps, and two-thumb play works as before

### Requirement: The litter tray
Every snack the cat eats SHALL count towards a call of nature; with two or more eaten since its last visit the cat SHALL be able to do its business, with the action control, at a litter spot: the litter tray in the home living room, Gary's tray upstairs, or the flower planter in the yard. The cat SHALL have to hold still for a moment; moving, jumping, being hit or a fight starting SHALL put it off with nothing scored and nothing lost. Finishing SHALL score per snack eaten, plus a bonus the first time each spot is used and one bonus for using all three. Afterwards the cat SHALL either kick litter over it (three uses of the action control, for a bonus) or leave it, in which case that spot SHALL be out of use until it has aired. Either way the cat SHALL get a burst of the zoomies. Nothing but litter, soil and sparkles SHALL be drawn.

Points SHALL come only from snacks actually eaten, so the feature cannot be farmed: with an empty tummy a tray SHALL offer only a dig that scores nothing, and its explanation SHALL be shown at most now and then however often the control is used.

#### Scenario: A visit to the tray
- GIVEN the cat has eaten two snacks and stands in the litter tray
- WHEN it uses the action control and holds still
- THEN it is paid for both snacks and for a new spot, three more presses bury it for a bonus, and it has the zoomies

#### Scenario: Stage fright
- GIVEN the cat is mid-business
- WHEN it is moved
- THEN it stops, scores nothing, and can try again with the same snacks aboard

#### Scenario: Nothing to farm
- GIVEN the cat has just used the tray
- THEN the action control there only digs, for no points, until more snacks have been eaten

### Requirement: Notifications keep to the left
In-game messages, warnings and score lines SHALL be shown in a column on the left of the screen, clear of the middle of the view, of every HUD part, of the action prompt and of the touch controls, in portrait and landscape and in the left-handed layout. Messages SHALL queue: a few at a time, each on screen long enough to read for its length, none replaced within moments of appearing, and the column SHALL never scroll or spill. Warnings that cannot wait (Biscuit arriving, the fight starting, a lunge coming) SHALL be shown at once at the top of the column and announced assertively; other messages SHALL be announced politely. The cat-flap decision SHALL remain a dialog in the middle of the screen. Notifications SHALL never take a tap or click.

#### Scenario: A rush of messages on a phone
- GIVEN several messages and score lines arrive within a few seconds
- THEN each message is shown in turn on the left, nothing covers the joystick or the buttons in either hand, and one tap on the action button is still one pounce

#### Scenario: Floating joystick
- GIVEN messages are showing where the thumb comes down
- THEN the column moves clear of the joystick

### Requirement: World map
The small upstairs bedroom SHALL have a world map that covers most of its west wall.

### Requirement: Controls
The game SHALL be playable with keyboard and mouse, with keyboard alone, and with touch, including napping (`Q` or the nap button) and batting. On touch, moving and looking SHALL work at the same time.

#### Scenario: Two thumbs
- GIVEN one finger holds the joystick
- WHEN a second finger drags elsewhere on the screen
- THEN the view turns while the cat keeps walking, and lifting either finger does not interrupt the other

### Requirement: Readable, responsive, accessible UI
The interface SHALL fit portrait and landscape phones and desktop windows without overlap or overflow, with touch targets of at least 44 px, labelled controls, visible focus, live regions for messages and reduced-motion support.

#### Scenario: Phone in landscape
- GIVEN a 915 × 412 viewport
- THEN the start screen, HUD, controls and choice dialog all fit on screen
