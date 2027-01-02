## Development Progress

### Week 1 – Initial Project Setup (HTML & CSS)

**Files Added:**
- `index.html`
- `style.css`

**Work Completed:**

1. Created the main HTML structure for the NIGHTFALL: The Last Hunter game.
2. Added an HTML5 Canvas element with a fixed internal resolution of 1280 × 720 pixels.
3. Connected the external CSS stylesheet to the HTML document.
4. Configured the game canvas to maintain a 16:9 aspect ratio.
5. Designed the initial visual layout with a centered canvas and dark background.
6. Added responsive CSS styling to ensure the game canvas scales according to the browser window.
7. Added neon-green border and shadow effects to match the survival horror theme.

**Current Status:**

The initial HTML structure and CSS styling are completed. The project now has its main HTML entry point and visual layout, ready for the integration of JavaScript-based game functionality in the following development stages.

### Week 2 – Core Utility and Input System

**Files Added:**
- `src/utils.js`
- `src/input.js`

**Work Completed:**

1. Developed reusable mathematical utility functions for the game.
2. Implemented distance calculation and vector normalization.
3. Added linear interpolation (lerp) and smooth damping functions.
4. Implemented angle calculation and dot product operations.
5. Added geometric collision detection functions, including circle and line-segment collision.
6. Implemented keyboard input handling for WASD and Arrow keys.
7. Added mouse position tracking and mouse-click detection.
8. Implemented movement input normalization to ensure consistent diagonal movement.
9. Added support for sprinting and sneaking controls.

**Current Status:**

The core mathematical utilities and keyboard/mouse input systems are implemented. These systems provide the foundation for player movement, aiming, collision detection, and other game mechanics.

### Week 3 – Audio and Sound System

**Files Added:**
- `src/audio.js`
- `src/sound.js`

**Work Completed:**

1. Implemented the audio management system.
2. Added sound playback and audio control functionality.
3. Implemented sound effect management.
4. Developed the sound detection system for gameplay.
5. Established the audio foundation for game interactions and environmental sounds.

**Current Status:**

The audio and sound systems are implemented to support the game's atmosphere and gameplay interactions.

### Week 4 – Particle Effects and Interactive Environment

**Files Added:**
- `src/particles.js`
- `src/environment.js`

**Work Completed:**

**Particle Effects System (`particles.js`)**

1. Implemented a particle management system for visual effects.
2. Added blood particles, muzzle flashes, and shotgun pellet trails.
3. Implemented explosion effects, impact sparks, and wood splinters.
4. Added floating jungle leaves and drifting fog for environmental atmosphere.
5. Implemented particle movement, lifetime management, and fading effects.
6. Added ground decals and combat effect rendering.

**Interactive Environment System (`environment.js`)**

1. Implemented the interactive jungle environment manager.
2. Added randomly generated explosive barrels.
3. Implemented barrel explosions with damage, knockback, and visual effects.
4. Added fallen logs with collision detection.
5. Implemented breakable logs that can be destroyed by Brute zombies.
6. Added animated fireflies to create atmospheric environmental effects.
7. Implemented environmental obstacle rendering and collision management.

**Current Status:**
The particle effects and interactive environment systems are implemented. These systems add visual realism, environmental interactions, and atmospheric details to the survival horror game.


