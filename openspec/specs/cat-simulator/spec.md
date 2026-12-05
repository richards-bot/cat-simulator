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

### Requirement: Controls
The game SHALL be playable with keyboard and mouse, with keyboard alone, and with touch. On touch, moving and looking SHALL work at the same time.

#### Scenario: Two thumbs
- GIVEN one finger holds the joystick
- WHEN a second finger drags elsewhere on the screen
- THEN the view turns while the cat keeps walking, and lifting either finger does not interrupt the other

### Requirement: Readable, responsive, accessible UI
The interface SHALL fit portrait and landscape phones and desktop windows without overlap or overflow, with touch targets of at least 44 px, labelled controls, visible focus and reduced-motion support.

#### Scenario: Phone in landscape
- GIVEN a 915 × 412 viewport
- THEN the start screen, HUD, controls and choice dialog all fit on screen
