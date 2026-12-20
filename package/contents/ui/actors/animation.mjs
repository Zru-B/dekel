// The islander's body language: joint angles in degrees for the puppet (actors/Islander.qml).
//
// Two sets of limb angles: sideways ones (`rightShoulder`, `rightHip`, ...; positive swings a
// limb outwards), seen from the front, and forward ones (`...Swing` positive swings a limb
// forward, `...Bend` folds an elbow forward or a knee back), seen from the side. The front
// rig uses the first set, the side rig the second, the 3D puppet both. `...Ankle` pitches a
// foot (toes up positive); `...Lift` (0..1) foreshortens a leg lifting towards the viewer in
// the front view; `sway` shifts the body sideways. `bob` moves the body down (positive, puppet
// units) and `lean` tilts it.

export const JOINTS = ["head", "rightShoulder", "rightElbow", "leftShoulder", "leftElbow",
    "rightHip", "rightKnee", "leftHip", "leftKnee",
    "rightShoulderSwing", "leftShoulderSwing", "rightElbowBend", "leftElbowBend",
    "rightHipSwing", "leftHipSwing", "rightKneeBend", "leftKneeBend", "rightAnkle", "leftAnkle",
    "rightLift", "leftLift", "rightFore", "leftFore", "sway", "bob", "lean"];

// His build, in puppet units (feet at 0, up is negative; about 106 to the crown of his hat):
// the joints the puppet hangs from, and how long its limbs are. The puppet, the walk, where his
// hands and head are, all follow from these.
export const BODY = {
    hipY: -44, hipX: 5, thigh: 20.5, shin: 20, ankle: 3.5,
    shoulderY: -74.5, shoulderX: 11.8, upperArm: 17, forearm: 15.5, handReach: 18,
    neckY: -77, headY: -88,
};
// Poses are set for legs 36 units long; their vertical shifts (crouching, sitting) scale with
// the legs.
const BOB_SCALE = -BODY.hipY / 36;

export const STAND = {
    head: 0, rightShoulder: 8, rightElbow: -6, leftShoulder: 8, leftElbow: -6,
    rightHip: 3, rightKnee: 0, leftHip: 3, leftKnee: 0,
    rightShoulderSwing: 0, leftShoulderSwing: 0, rightElbowBend: 8, leftElbowBend: 8,
    rightHipSwing: 0, leftHipSwing: 0, rightKneeBend: 0, leftKneeBend: 0, rightAnkle: 0, leftAnkle: 0,
    rightLift: 0, leftLift: 0, rightFore: 0, leftFore: 0, sway: 0, bob: 0, lean: 0,
};

const ASLEEP = { lean: -90, head: 8, rightHipSwing: 70, rightKneeBend: 130, leftHipSwing: 4, leftKneeBend: 6,
    leftShoulderSwing: 172, leftElbowBend: 140, rightShoulderSwing: 37, rightElbowBend: -37 };
const STRIDE_A = { rightHipSwing: 24, leftHipSwing: -20, leftKneeBend: 12, rightShoulderSwing: -22, leftShoulderSwing: 20,
    rightElbowBend: 12, leftElbowBend: 25, lean: 3 };
const STRIDE_B = { leftHipSwing: 24, rightHipSwing: -20, rightKneeBend: 12, leftShoulderSwing: -22, rightShoulderSwing: 20,
    leftElbowBend: 12, rightElbowBend: 25, lean: 3 };
const FRONT_WALK_A = { rightHip: 12, leftHip: -4, rightShoulder: -4, leftShoulder: 18, lean: 2 };
const FRONT_WALK_B = { rightHip: -4, leftHip: 12, rightShoulder: 18, leftShoulder: -4, lean: -2 };
const FRONT_WALK_KEYS = [
    { at: 0, pose: FRONT_WALK_A },
    { at: 0.25, pose: { bob: -1.6 } },
    { at: 0.5, pose: FRONT_WALK_B },
    { at: 0.75, pose: { bob: -1.6 } },
    { at: 1, pose: FRONT_WALK_A },
];

const SHRUG = { rightShoulder: 30, rightElbow: 95, leftShoulder: 30, leftElbow: 95, head: 8, bob: -1 };
const CROUCH = { rightHipSwing: 70, leftHipSwing: 60, rightKneeBend: 120, leftKneeBend: 115, bob: 17, lean: 28,
    head: -18, rightElbowBend: 20, leftShoulderSwing: 10, leftElbowBend: 30 };
const SEATED = { rightHip: 172, leftHip: 172, rightKnee: 182, leftKnee: 182, rightFore: 0.62, leftFore: 0.62,
    rightShoulder: 26, rightElbow: 8, leftShoulder: 26, leftElbow: 8 };
const ROD = { rightShoulderSwing: 70, rightElbowBend: 40, leftShoulderSwing: 60, leftElbowBend: 50 };

// A clip is keyframes at fractions of its duration. Joints a key leaves out hold STAND.
export const CLIPS = {
    idle: { duration: 4, loop: true, keys: [
        { at: 0, pose: {} },
        { at: 0.5, pose: { rightShoulder: 9.5, leftShoulder: 9.5, head: 2, bob: -0.6 } },
        { at: 1, pose: {} },
    ] },
    // Seen from the side: contact, passing, contact, passing.
    walk: { duration: 1.0, loop: true, keys: [
        { at: 0, pose: STRIDE_A },
        { at: 0.25, pose: { rightHipSwing: 4, leftHipSwing: 2, leftKneeBend: 45, rightShoulderSwing: 0, leftShoulderSwing: 0, bob: -1.8, lean: 3 } },
        { at: 0.5, pose: STRIDE_B },
        { at: 0.75, pose: { leftHipSwing: 4, rightHipSwing: 2, rightKneeBend: 45, rightShoulderSwing: 0, leftShoulderSwing: 0, bob: -1.8, lean: 3 } },
        { at: 1, pose: STRIDE_A },
    ] },
    // Seen from the front or back: walking towards or away from the viewer.
    walkFront: { duration: 0.9, loop: true, keys: FRONT_WALK_KEYS },
    walkBack: { duration: 0.9, loop: true, keys: FRONT_WALK_KEYS },
    // Standing side-on, shading his eyes with the near hand to look out to sea.
    lookOut: { duration: 5, loop: true, keys: [
        { at: 0, pose: { rightShoulderSwing: 150, rightElbowBend: 30, head: -4 } },
        { at: 0.5, pose: { rightShoulderSwing: 150, rightElbowBend: 34, head: -7, bob: -0.4 } },
        { at: 1, pose: { rightShoulderSwing: 150, rightElbowBend: 30, head: -4 } },
    ] },
    wave: { duration: 0.7, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 150, rightElbow: 20, head: -5 } },
        { at: 0.5, pose: { rightShoulder: 155, rightElbow: -25, head: -5 } },
        { at: 1, pose: { rightShoulder: 150, rightElbow: 20, head: -5 } },
    ] },
    signal: { duration: 0.8, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 160, leftShoulder: 160, rightElbow: 10, leftElbow: 10, head: -8 } },
        { at: 0.3, pose: { rightShoulder: 138, leftShoulder: 138, rightElbow: -22, leftElbow: -22, head: -8, bob: -8 } },
        { at: 0.6, pose: { rightShoulder: 160, leftShoulder: 160, rightElbow: 10, leftElbow: 10, head: -8 } },
        { at: 1, pose: { rightShoulder: 160, leftShoulder: 160, rightElbow: 10, leftElbow: 10, head: -8 } },
    ] },
    shrug: { duration: 1.6, loop: false, keys: [
        { at: 0, pose: {} },
        { at: 0.3, pose: SHRUG },
        { at: 0.75, pose: SHRUG },
        { at: 1, pose: {} },
    ] },
    point: { duration: 2, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 135, rightElbow: 0, head: -10 } },
        { at: 0.5, pose: { rightShoulder: 138, rightElbow: 0, head: -10, bob: -0.5 } },
        { at: 1, pose: { rightShoulder: 135, rightElbow: 0, head: -10 } },
    ] },
    // ---- gag poses. Side-view ones use the forward-swing joints; the brain gives them a
    // heading of ±90. A crouch drops the hips about 17 units; lying down turns the body.
    crouch: { duration: 1, loop: true, keys: [
        { at: 0, pose: Object.assign({}, CROUCH, { rightShoulderSwing: 50 }) },
        { at: 0.5, pose: Object.assign({}, CROUCH, { rightShoulderSwing: 72 }) },
        { at: 1, pose: Object.assign({}, CROUCH, { rightShoulderSwing: 50 }) },
    ] },
    cast: { duration: 2, loop: false, hold: true, keys: [
        { at: 0, pose: { rightShoulderSwing: -60, rightElbowBend: 40, leftShoulderSwing: 30, leftElbowBend: 40 } },
        { at: 0.45, pose: { rightShoulderSwing: 110, rightElbowBend: 10, leftShoulderSwing: 70, leftElbowBend: 40, lean: 6 } },
        { at: 1, pose: Object.assign({}, ROD) },
    ] },
    fishHold: { duration: 3, loop: true, keys: [
        { at: 0, pose: Object.assign({}, ROD) },
        { at: 0.5, pose: Object.assign({}, ROD, { rightShoulderSwing: 72, bob: 0.4 }) },
        { at: 1, pose: Object.assign({}, ROD) },
    ] },
    fishReel: { duration: 0.6, loop: true, keys: [
        { at: 0, pose: Object.assign({}, ROD, { rightShoulderSwing: 85, rightElbowBend: 20, lean: -4 }) },
        { at: 0.5, pose: Object.assign({}, ROD, { rightShoulderSwing: 55, rightElbowBend: 60, lean: -8 }) },
        { at: 1, pose: Object.assign({}, ROD, { rightShoulderSwing: 85, rightElbowBend: 20, lean: -4 }) },
    ] },
    throw: { duration: 1, loop: false, hold: true, keys: [
        { at: 0, pose: {} },
        { at: 0.4, pose: { rightShoulderSwing: -80, rightElbowBend: 70, lean: -6 } },
        { at: 0.6, pose: { rightShoulderSwing: 130, rightElbowBend: 0, lean: 8 } },
        { at: 1, pose: { rightShoulderSwing: 90, rightElbowBend: 10, lean: 4 } },
    ] },
    // Asleep on his back (the side view turned over): one knee up, the far hand behind his head,
    // the near one on his belly, breathing slowly. (The looks tip his hat over his face.)
    sleep: { duration: 4.5, loop: true, keys: [
        { at: 0, pose: Object.assign({ bob: -9 }, ASLEEP) },
        { at: 0.45, pose: Object.assign({ bob: -9.8 }, ASLEEP) },
        { at: 1, pose: Object.assign({ bob: -9 }, ASLEEP) },
    ] },
    crouchFront: { duration: 1.5, loop: false, hold: true, keys: [
        { at: 0, pose: {} },
        { at: 0.4, pose: { bob: 10, rightShoulder: 18, leftShoulder: 18, rightElbow: 30, leftElbow: 30, head: 10 } },
        { at: 1, pose: { bob: 10, rightShoulder: 18, leftShoulder: 18, rightElbow: 30, leftElbow: 30, head: 10 } },
    ] },
    hit: { duration: 0.55, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 160, leftShoulder: 160, rightElbow: 15, leftElbow: 15, head: -6 } },
        { at: 0.55, pose: { rightShoulder: 35, leftShoulder: 35, rightElbow: -55, leftElbow: -55, head: 8, bob: 1.5 } },
        { at: 1, pose: { rightShoulder: 160, leftShoulder: 160, rightElbow: 15, leftElbow: 15, head: -6 } },
    ] },
    // Both hands together under the chin, forearms up in front of the chest: drinking, reading
    // a letter, holding something up to look at it.
    drink: { duration: 2, loop: true, keys: [
        { at: 0, pose: { rightShoulder: -52, leftShoulder: -52, rightElbow: -136, leftElbow: -136, head: -8 } },
        { at: 0.5, pose: { rightShoulder: -55, leftShoulder: -55, rightElbow: -139, leftElbow: -139, head: -12 } },
        { at: 1, pose: { rightShoulder: -52, leftShoulder: -52, rightElbow: -136, leftElbow: -136, head: -8 } },
    ] },
    facepalm: { duration: 4, loop: false, keys: [
        { at: 0, pose: {} },
        { at: 0.15, pose: { rightShoulder: 28, rightElbow: 140, head: 10 } },
        { at: 0.85, pose: { rightShoulder: 30, rightElbow: 142, head: 14 } },
        { at: 1, pose: {} },
    ] },
    bonk: { duration: 1.2, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 125, leftShoulder: 125, rightElbow: 100, leftElbow: 100, head: -8, lean: -3 } },
        { at: 0.5, pose: { rightShoulder: 125, leftShoulder: 125, rightElbow: 100, leftElbow: 100, head: 8, lean: 3 } },
        { at: 1, pose: { rightShoulder: 125, leftShoulder: 125, rightElbow: 100, leftElbow: 100, head: -8, lean: -3 } },
    ] },
    // Startled: a jump back with arms flung up, landing leaning away.
    startle: { duration: 1.2, loop: false, hold: true, keys: [
        { at: 0, pose: {} },
        { at: 0.25, pose: { rightShoulder: 150, leftShoulder: 150, rightElbow: 20, leftElbow: 20, lean: -10, bob: -8, head: -10 } },
        { at: 0.55, pose: { rightShoulder: 140, leftShoulder: 140, rightElbow: 25, leftElbow: 25, lean: -8, bob: 1.5, head: -8 } },
        { at: 1, pose: { rightShoulder: 125, leftShoulder: 125, rightElbow: 30, leftElbow: 30, lean: -5, head: -6 } },
    ] },
    // Shaking a fist at the sea.
    fist: { duration: 0.45, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 145, rightElbow: -35, head: 6, lean: 3 } },
        { at: 0.5, pose: { rightShoulder: 125, rightElbow: -15, head: 4, lean: 3 } },
        { at: 1, pose: { rightShoulder: 145, rightElbow: -35, head: 6, lean: 3 } },
    ] },
    // Swimming, head and shoulders above the water: arms reach forward and pull in turn.
    swim: { duration: 1.3, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 165, rightElbow: 10, leftShoulder: 40, leftElbow: 60, head: -6 } },
        { at: 0.5, pose: { rightShoulder: 40, rightElbow: 60, leftShoulder: 165, leftElbow: 10, head: -6 } },
        { at: 1, pose: { rightShoulder: 165, rightElbow: 10, leftShoulder: 40, leftElbow: 60, head: -6 } },
    ] },
    // Sitting on the sand facing the sea (and the viewer): knees up, hands on them.
    // Sitting on the sand facing us: knees up in front of him (thighs coming towards us, so
    // short; `...Fore`), feet planted, leaning back a little on his hands beside his hips.
    sit: { duration: 4, loop: true, keys: [
        { at: 0, pose: Object.assign({ bob: 30, head: -3 }, SEATED) },
        { at: 0.5, pose: Object.assign({ bob: 30.5, head: -5 }, SEATED, { rightShoulder: 27, leftShoulder: 27 }) },
        { at: 1, pose: Object.assign({ bob: 30, head: -3 }, SEATED) },
    ] },
    // Keeping a beach ball up: hands take turns pushing it up.
    keepUp: { duration: 0.8, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 70, rightElbow: 60, leftShoulder: 30, leftElbow: 80, head: -10 } },
        { at: 0.5, pose: { rightShoulder: 30, rightElbow: 80, leftShoulder: 70, leftElbow: 60, head: -10 } },
        { at: 1, pose: { rightShoulder: 70, rightElbow: 60, leftShoulder: 30, leftElbow: 80, head: -10 } },
    ] },
    // Jumping jacks: arms and legs out with a hop, and back.
    jacks: { duration: 0.9, loop: true, keys: [
        { at: 0, pose: {} },
        { at: 0.5, pose: { rightShoulder: 165, leftShoulder: 165, rightElbow: 5, leftElbow: 5, rightHip: 18, leftHip: 18, bob: -5 } },
        { at: 1, pose: {} },
    ] },
    // A long stretch, arms overhead, leaning one way and then the other.
    stretch: { duration: 5, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 170, leftShoulder: 170, rightElbow: 0, leftElbow: 0 } },
        { at: 0.25, pose: { rightShoulder: 170, leftShoulder: 170, rightElbow: 0, leftElbow: 0, lean: 10, sway: 3 } },
        { at: 0.75, pose: { rightShoulder: 170, leftShoulder: 170, rightElbow: 0, leftElbow: 0, lean: -10, sway: -3 } },
        { at: 1, pose: { rightShoulder: 170, leftShoulder: 170, rightElbow: 0, leftElbow: 0 } },
    ] },
    // ---- dancing (actors/dances.mjs strings these into routines; a beat is 0.7 s) ----
    // The sway: hips swing, arms swap up and down.
    dance: { duration: 1.4, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 140, rightElbow: 30, leftShoulder: 25, leftElbow: 40, sway: 5, lean: 6, bob: 1.5, head: 6, leftHip: 9 } },
        { at: 0.25, pose: { rightShoulder: 95, rightElbow: 50, leftShoulder: 95, leftElbow: 50, bob: -2 } },
        { at: 0.5, pose: { rightShoulder: 25, rightElbow: 40, leftShoulder: 140, leftElbow: 30, sway: -5, lean: -6, bob: 1.5, head: -6, rightHip: 9 } },
        { at: 0.75, pose: { rightShoulder: 95, rightElbow: 50, leftShoulder: 95, leftElbow: 50, bob: -2 } },
        { at: 1, pose: { rightShoulder: 140, rightElbow: 30, leftShoulder: 25, leftElbow: 40, sway: 5, lean: 6, bob: 1.5, head: 6, leftHip: 9 } },
    ] },
    // The twist: down on bent knees, the hips swivelling one way and the elbows the other.
    twist: { duration: 0.7, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 58, rightElbow: 70, leftShoulder: 26, leftElbow: -60, sway: 8, lean: -10, bob: 8, head: 8, rightHip: 18, leftHip: -8, rightLift: 0.3 } },
        { at: 0.5, pose: { rightShoulder: 26, rightElbow: -60, leftShoulder: 58, leftElbow: 70, sway: -8, lean: 10, bob: 8, head: -8, rightHip: -8, leftHip: 18, leftLift: 0.3 } },
        { at: 1, pose: { rightShoulder: 58, rightElbow: 70, leftShoulder: 26, leftElbow: -60, sway: 8, lean: -10, bob: 8, head: 8, rightHip: 18, leftHip: -8, rightLift: 0.3 } },
    ] },
    // Disco: a finger at the sky, held, then down across to the other hip, a hip thrown out.
    disco: { duration: 1.4, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 152, rightElbow: 0, leftShoulder: 48, leftElbow: -100, sway: 4, lean: 5, head: 10, leftHip: 12, bob: 1 } },
        { at: 0.36, pose: { rightShoulder: 156, rightElbow: 0, leftShoulder: 48, leftElbow: -100, sway: 5, lean: 6, head: 12, leftHip: 13, bob: -1 } },
        { at: 0.5, pose: { rightShoulder: 12, rightElbow: -50, leftShoulder: 48, leftElbow: -100, sway: -4, lean: -4, head: -8, rightHip: 10, bob: 3 } },
        { at: 0.86, pose: { rightShoulder: 8, rightElbow: -56, leftShoulder: 50, leftElbow: -98, sway: -5, lean: -5, head: -10, rightHip: 11, bob: 2 } },
        { at: 1, pose: { rightShoulder: 152, rightElbow: 0, leftShoulder: 48, leftElbow: -100, sway: 4, lean: 5, head: 10, leftHip: 12, bob: 1 } },
    ] },
    // The hula: knees soft, hips rolling wide, both arms rippling out to one side and then the other.
    hula: { duration: 2.8, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 88, rightElbow: 14, leftShoulder: 30, leftElbow: -112, sway: 7, lean: -5, bob: 4, head: 6 } },
        { at: 0.125, pose: { rightShoulder: 78, rightElbow: -16, leftShoulder: 36, leftElbow: -96, sway: -6, lean: 5, bob: 4, head: 4 } },
        { at: 0.25, pose: { rightShoulder: 90, rightElbow: 16, leftShoulder: 30, leftElbow: -114, sway: 7, lean: -5, bob: 4, head: 6 } },
        { at: 0.375, pose: { rightShoulder: 78, rightElbow: -16, leftShoulder: 36, leftElbow: -96, sway: -6, lean: 5, bob: 4, head: 4 } },
        { at: 0.5, pose: { leftShoulder: 88, leftElbow: 14, rightShoulder: 30, rightElbow: -112, sway: -7, lean: 5, bob: 4, head: -6 } },
        { at: 0.625, pose: { leftShoulder: 78, leftElbow: -16, rightShoulder: 36, rightElbow: -96, sway: 6, lean: -5, bob: 4, head: -4 } },
        { at: 0.75, pose: { leftShoulder: 90, leftElbow: 16, rightShoulder: 30, rightElbow: -114, sway: -7, lean: 5, bob: 4, head: -6 } },
        { at: 0.875, pose: { leftShoulder: 78, leftElbow: -16, rightShoulder: 36, rightElbow: -96, sway: 6, lean: -5, bob: 4, head: -4 } },
        { at: 1, pose: { rightShoulder: 88, rightElbow: 14, leftShoulder: 30, leftElbow: -112, sway: 7, lean: -5, bob: 4, head: 6 } },
    ] },
    // High kicks, hands on hips: a hop, and one leg flung up towards us, then the other.
    kicks: { duration: 1.4, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 50, rightElbow: -100, leftShoulder: 50, leftElbow: -100, bob: 2 } },
        { at: 0.22, pose: { rightShoulder: 54, rightElbow: -96, leftShoulder: 54, leftElbow: -96, rightHip: 62, rightKnee: 4, bob: -5, lean: -7, sway: -3, head: -4 } },
        { at: 0.5, pose: { rightShoulder: 50, rightElbow: -100, leftShoulder: 50, leftElbow: -100, bob: 2 } },
        { at: 0.72, pose: { rightShoulder: 54, rightElbow: -96, leftShoulder: 54, leftElbow: -96, leftHip: 62, leftKnee: 4, bob: -5, lean: 7, sway: 3, head: 4 } },
        { at: 1, pose: { rightShoulder: 50, rightElbow: -100, leftShoulder: 50, leftElbow: -100, bob: 2 } },
    ] },
    // A jig: hopping from one foot to the other, elbows out, quick. (Seen from the side too: knees up.)
    jig: { duration: 0.7, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 52, rightElbow: 88, leftShoulder: 52, leftElbow: 88, rightLift: 0.8, rightHip: 10, bob: -4, lean: -4, sway: -2,
                         rightHipSwing: 62, rightKneeBend: 84, rightShoulderSwing: -30, leftShoulderSwing: 40, rightElbowBend: 70, leftElbowBend: 70 } },
        { at: 0.25, pose: { rightShoulder: 46, rightElbow: 92, leftShoulder: 46, leftElbow: 92, bob: 1.5, rightElbowBend: 60, leftElbowBend: 60 } },
        { at: 0.5, pose: { rightShoulder: 52, rightElbow: 88, leftShoulder: 52, leftElbow: 88, leftLift: 0.8, leftHip: 10, bob: -4, lean: 4, sway: 2,
                           leftHipSwing: 62, leftKneeBend: 84, rightShoulderSwing: 40, leftShoulderSwing: -30, rightElbowBend: 70, leftElbowBend: 70 } },
        { at: 0.75, pose: { rightShoulder: 46, rightElbow: 92, leftShoulder: 46, leftElbow: 92, bob: 1.5, rightElbowBend: 60, leftElbowBend: 60 } },
        { at: 1, pose: { rightShoulder: 52, rightElbow: 88, leftShoulder: 52, leftElbow: 88, rightLift: 0.8, rightHip: 10, bob: -4, lean: -4, sway: -2,
                         rightHipSwing: 62, rightKneeBend: 84, rightShoulderSwing: -30, leftShoulderSwing: 40, rightElbowBend: 70, leftElbowBend: 70 } },
    ] },
    // Raising the roof: both palms pushing up at the sky, knees dipping on the beat.
    pump: { duration: 0.7, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 120, rightElbow: 62, leftShoulder: 120, leftElbow: 62, bob: 5, head: -4 } },
        { at: 0.45, pose: { rightShoulder: 166, rightElbow: 6, leftShoulder: 166, leftElbow: 6, bob: -3, head: 4 } },
        { at: 1, pose: { rightShoulder: 120, rightElbow: 62, leftShoulder: 120, leftElbow: 62, bob: 5, head: -4 } },
    ] },
    // Stepping from side to side, clapping at the turn (dances.mjs moves him).
    stepTouch: { duration: 1.4, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 60, rightElbow: 80, leftShoulder: 60, leftElbow: 80, bob: 2 } },
        { at: 0.25, pose: { rightShoulder: 34, rightElbow: 30, leftShoulder: 74, leftElbow: 40, rightHip: 16, leftHip: -6, lean: -5, bob: -1, head: 5 } },
        { at: 0.5, pose: { rightShoulder: 60, rightElbow: 80, leftShoulder: 60, leftElbow: 80, bob: 2 } },
        { at: 0.75, pose: { rightShoulder: 74, rightElbow: 40, leftShoulder: 34, leftElbow: 30, leftHip: 16, rightHip: -6, lean: 5, bob: -1, head: -5 } },
        { at: 1, pose: { rightShoulder: 60, rightElbow: 80, leftShoulder: 60, leftElbow: 80, bob: 2 } },
    ] },
    // Walking like an Egyptian, side-on: one hand flat out in front, one behind, the head pecking.
    egypt: { duration: 1.4, loop: true, keys: [
        { at: 0, pose: { rightShoulderSwing: 84, rightElbowBend: 84, leftShoulderSwing: -78, leftElbowBend: 80, head: 7, lean: 2,
                         rightHipSwing: 30, rightKneeBend: 34, leftHipSwing: -14, bob: 1 } },
        { at: 0.25, pose: { rightShoulderSwing: 84, rightElbowBend: 96, leftShoulderSwing: -78, leftElbowBend: 92, head: -7, lean: 2, bob: -1 } },
        { at: 0.5, pose: { rightShoulderSwing: 84, rightElbowBend: 84, leftShoulderSwing: -78, leftElbowBend: 80, head: 7, lean: 2,
                           leftHipSwing: 30, leftKneeBend: 34, rightHipSwing: -14, bob: 1 } },
        { at: 0.75, pose: { rightShoulderSwing: 84, rightElbowBend: 96, leftShoulderSwing: -78, leftElbowBend: 92, head: -7, lean: 2, bob: -1 } },
        { at: 1, pose: { rightShoulderSwing: 84, rightElbowBend: 84, leftShoulderSwing: -78, leftElbowBend: 80, head: 7, lean: 2,
                         rightHipSwing: 30, rightKneeBend: 34, leftHipSwing: -14, bob: 1 } },
    ] },
    // A twirl on the spot, arms flung out (dances.mjs turns him).
    twirl: { duration: 0.9, loop: false, hold: true, keys: [
        { at: 0, pose: { rightShoulder: 30, leftShoulder: 30, bob: 3 } },
        { at: 0.3, pose: { rightShoulder: 96, leftShoulder: 96, rightElbow: 0, leftElbow: 0, bob: -4, leftLift: 0.5,
                           rightShoulderSwing: 30, leftShoulderSwing: -30, leftHipSwing: 30, leftKneeBend: 60 } },
        { at: 0.8, pose: { rightShoulder: 96, leftShoulder: 96, rightElbow: 0, leftElbow: 0, bob: -4, leftLift: 0.5,
                           rightShoulderSwing: 30, leftShoulderSwing: -30, leftHipSwing: 30, leftKneeBend: 60 } },
        { at: 1, pose: { rightShoulder: 40, leftShoulder: 40, bob: 2 } },
    ] },
    // Stamping round a fire: knees high, fists shaken at the sky in turn. (From the side as well.)
    stomp: { duration: 1.4, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 150, rightElbow: 40, leftShoulder: 70, leftElbow: 80, rightLift: 0.9, rightHip: 12, bob: -3, lean: -6, head: 8,
                         rightShoulderSwing: 150, rightElbowBend: 30, leftShoulderSwing: 40, leftElbowBend: 80, rightHipSwing: 70, rightKneeBend: 90 } },
        { at: 0.25, pose: { rightShoulder: 110, rightElbow: 70, leftShoulder: 110, leftElbow: 70, bob: 5, head: -6,
                            rightShoulderSwing: 95, rightElbowBend: 60, leftShoulderSwing: 95, leftElbowBend: 60, lean: 8 } },
        { at: 0.5, pose: { leftShoulder: 150, leftElbow: 40, rightShoulder: 70, rightElbow: 80, leftLift: 0.9, leftHip: 12, bob: -3, lean: 6, head: -8,
                           leftShoulderSwing: 150, leftElbowBend: 30, rightShoulderSwing: 40, rightElbowBend: 80, leftHipSwing: 70, leftKneeBend: 90 } },
        { at: 0.75, pose: { rightShoulder: 110, rightElbow: 70, leftShoulder: 110, leftElbow: 70, bob: 5, head: 6,
                            rightShoulderSwing: 95, rightElbowBend: 60, leftShoulderSwing: 95, leftElbowBend: 60, lean: 8 } },
        { at: 1, pose: { rightShoulder: 150, rightElbow: 40, leftShoulder: 70, leftElbow: 80, rightLift: 0.9, rightHip: 12, bob: -3, lean: -6, head: 8,
                         rightShoulderSwing: 150, rightElbowBend: 30, leftShoulderSwing: 40, leftElbowBend: 80, rightHipSwing: 70, rightKneeBend: 90 } },
    ] },
    // A bow to finish: one arm swept across, the other out behind.
    bow: { duration: 2.2, loop: false, hold: true, keys: [
        { at: 0, pose: { rightShoulder: 150, leftShoulder: 150, rightElbow: 0, leftElbow: 0, bob: -3 } },
        { at: 0.3, pose: { rightShoulder: 150, leftShoulder: 150, rightElbow: 0, leftElbow: 0, bob: -3 } },
        { at: 0.55, pose: { rightShoulder: 30, rightElbow: 110, leftShoulder: 80, leftElbow: 10, bob: 9, head: -16, lean: 0 } },
        { at: 0.8, pose: { rightShoulder: 30, rightElbow: 110, leftShoulder: 80, leftElbow: 10, bob: 9, head: -16 } },
        { at: 1, pose: {} },
    ] },
    // His feet go from under him on something slippery (side-on): over backwards, flat on his
    // back, and his legs in the air a while yet.
    slip: { duration: 2.6, loop: false, hold: true, keys: [
        { at: 0, pose: STRIDE_A },
        { at: 0.12, pose: { lean: -40, rightHipSwing: 72, leftHipSwing: 50, rightKneeBend: 10, leftKneeBend: 25, rightShoulderSwing: 150, leftShoulderSwing: 120,
                            rightElbowBend: 20, leftElbowBend: 30, bob: -6, head: 12 } },
        { at: 0.28, pose: { lean: -90, rightHipSwing: 96, leftHipSwing: 70, rightKneeBend: 14, leftKneeBend: 40, rightShoulderSwing: 170, leftShoulderSwing: 150,
                            rightElbowBend: 10, leftElbowBend: 20, head: 8 } },
        { at: 0.52, pose: { lean: -90, rightHipSwing: 70, leftHipSwing: 96, rightKneeBend: 40, leftKneeBend: 14, rightShoulderSwing: 160, leftShoulderSwing: 166, head: 8 } },
        { at: 0.76, pose: { lean: -90, rightHipSwing: 96, leftHipSwing: 70, rightKneeBend: 14, leftKneeBend: 40, rightShoulderSwing: 170, leftShoulderSwing: 150, head: 8 } },
        { at: 1, pose: { lean: -90, rightHipSwing: 58, leftHipSwing: 20, rightKneeBend: 110, leftKneeBend: 10, rightShoulderSwing: 100, leftShoulderSwing: 120, head: 8 } },
    ] },
    // Tripped (side-on): pitching forward, then flat on his face, arms flung out ahead and one
    // foot still in the air.
    tripped: { duration: 1.3, loop: false, hold: true, keys: [
        { at: 0, pose: STRIDE_B },
        { at: 0.3, pose: { lean: 52, rightShoulderSwing: 120, leftShoulderSwing: 100, rightElbowBend: 10, leftElbowBend: 10, rightHipSwing: -30, leftHipSwing: -10,
                           leftKneeBend: 30, head: -14, bob: -2 } },
        { at: 0.6, pose: { lean: 90, rightShoulderSwing: 172, leftShoulderSwing: 165, rightElbowBend: 6, leftElbowBend: 8, leftKneeBend: 96, head: -22 } },
        { at: 1, pose: { lean: 90, rightShoulderSwing: 172, leftShoulderSwing: 165, rightElbowBend: 6, leftElbowBend: 8, leftKneeBend: 64, head: -18 } },
    ] },
    // Hailing something out to one side, side-on: both arms up and waving at it, on his toes.
    hail: { duration: 0.8, loop: true, keys: [
        { at: 0, pose: { rightShoulderSwing: 164, rightElbowBend: 8, leftShoulderSwing: 138, leftElbowBend: 34, head: 8, lean: 3 } },
        { at: 0.3, pose: { rightShoulderSwing: 138, rightElbowBend: 36, leftShoulderSwing: 166, leftElbowBend: 6, head: 8, lean: 3, bob: -7 } },
        { at: 0.6, pose: { rightShoulderSwing: 164, rightElbowBend: 8, leftShoulderSwing: 138, leftElbowBend: 34, head: 8, lean: 3 } },
        { at: 1, pose: { rightShoulderSwing: 164, rightElbowBend: 8, leftShoulderSwing: 138, leftElbowBend: 34, head: 8, lean: 3 } },
    ] },
    // Blowing a conch-shell shofar: right hand up at the mouth, head tipped back.
    shofar: { duration: 3, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 70, rightElbow: 115, leftShoulder: 30, leftElbow: 60, head: -12 } },
        { at: 0.5, pose: { rightShoulder: 74, rightElbow: 118, leftShoulder: 32, leftElbow: 62, head: -16 } },
        { at: 1, pose: { rightShoulder: 70, rightElbow: 115, leftShoulder: 30, leftElbow: 60, head: -12 } },
    ] },
    // Spear fishing: both hands on the shaft at the chest, peering down into the water; the
    // stab drives the hands down to the waist.
    spearReady: { duration: 3, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 5, rightElbow: -150, leftShoulder: 5, leftElbow: -150, head: 12, lean: 4 } },
        { at: 0.5, pose: { rightShoulder: 6, rightElbow: -148, leftShoulder: 6, leftElbow: -148, head: 14, lean: 5, bob: 0.6 } },
        { at: 1, pose: { rightShoulder: 5, rightElbow: -150, leftShoulder: 5, leftElbow: -150, head: 12, lean: 4 } },
    ] },
    spearStab: { duration: 0.6, loop: false, hold: true, keys: [
        { at: 0, pose: { rightShoulder: 5, rightElbow: -150, leftShoulder: 5, leftElbow: -150, head: 12, lean: 4 } },
        { at: 0.3, pose: { rightShoulder: 10, rightElbow: -92, leftShoulder: 10, leftElbow: -92, head: 18, lean: 8, bob: 3 } },
        { at: 1, pose: { rightShoulder: 10, rightElbow: -98, leftShoulder: 10, leftElbow: -98, head: 16, lean: 7, bob: 2.5 } },
    ] },
    // Flicking something off the spear's tip: the hands jerk up to the chin and hold there.
    spearFlick: { duration: 0.6, loop: false, hold: true, keys: [
        { at: 0, pose: { rightShoulder: 5, rightElbow: -150, leftShoulder: 5, leftElbow: -150, head: 12, lean: 4 } },
        { at: 0.4, pose: { rightShoulder: 34, rightElbow: -152, leftShoulder: 34, leftElbow: -152, head: -4, lean: -4, bob: -1 } },
        { at: 1, pose: { rightShoulder: 28, rightElbow: -150, leftShoulder: 28, leftElbow: -150, head: -8, lean: -3 } },
    ] },
    // Shinning up the palm, seen from the side: hands reaching up the trunk in turn, knees up.
    climb: { duration: 1.1, loop: true, keys: [
        { at: 0, pose: { rightShoulderSwing: 165, rightElbowBend: 25, leftShoulderSwing: 120, leftElbowBend: 55,
                         rightHipSwing: 75, rightKneeBend: 95, leftHipSwing: 35, leftKneeBend: 50, lean: 8 } },
        { at: 0.5, pose: { rightShoulderSwing: 120, rightElbowBend: 55, leftShoulderSwing: 165, leftElbowBend: 25,
                           rightHipSwing: 35, rightKneeBend: 50, leftHipSwing: 75, leftKneeBend: 95, lean: 8, bob: -2 } },
        { at: 1, pose: { rightShoulderSwing: 165, rightElbowBend: 25, leftShoulderSwing: 120, leftElbowBend: 55,
                         rightHipSwing: 75, rightKneeBend: 95, leftHipSwing: 35, leftKneeBend: 50, lean: 8 } },
    ] },
    // Holding a coconut shell up over his head to catch the rain, face turned up into it.
    holdUp: { duration: 3, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 152, rightElbow: 40, leftShoulder: 152, leftElbow: 40, head: -16 } },
        { at: 0.5, pose: { rightShoulder: 150, rightElbow: 44, leftShoulder: 150, leftElbow: 44, head: -19, bob: -0.5 } },
        { at: 1, pose: { rightShoulder: 152, rightElbow: 40, leftShoulder: 152, leftElbow: 40, head: -16 } },
    ] },
    // Holding a bowl up over his head in both hands, arms up straight but for a little bend at
    // the elbows, a hand under either side of it; face turned up into the rain.
    holdBowl: { duration: 3, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 168, rightElbow: 32, leftShoulder: 168, leftElbow: 32, head: -16 } },
        { at: 0.5, pose: { rightShoulder: 166, rightElbow: 35, leftShoulder: 166, leftElbow: 35, head: -19, bob: -0.5 } },
        { at: 1, pose: { rightShoulder: 168, rightElbow: 32, leftShoulder: 168, leftElbow: 32, head: -16 } },
    ] },
    // Hanging on to something above him (an umbrella's shaft, balloon strings) with his right
    // hand, the arm straight up beside his head; the left out for balance.
    holdOn: { duration: 2.4, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 158, rightElbow: 4, leftShoulder: 70, leftElbow: -25, head: -8, rightHip: 6, leftHip: 2 } },
        { at: 0.5, pose: { rightShoulder: 160, rightElbow: 2, leftShoulder: 76, leftElbow: -32, head: -10, rightHip: 2, leftHip: 8 } },
        { at: 1, pose: { rightShoulder: 158, rightElbow: 4, leftShoulder: 70, leftElbow: -25, head: -8, rightHip: 6, leftHip: 2 } },
    ] },
    // Stroking his chin (his beard, if he has one), thinking; snipping at it with scissors in
    // his right hand, the forearm up in front of his chest; and snipping at his hair over the
    // ear.
    ponder: { duration: 3, loop: true, keys: [
        { at: 0, pose: { rightShoulder: -50, rightElbow: -142, head: -5 } },
        { at: 0.5, pose: { rightShoulder: -54, rightElbow: -139, head: -8 } },
        { at: 1, pose: { rightShoulder: -50, rightElbow: -142, head: -5 } },
    ] },
    snip: { duration: 0.5, loop: true, keys: [
        { at: 0, pose: { rightShoulder: -55, rightElbow: -139, head: -7 } },
        { at: 0.5, pose: { rightShoulder: -49, rightElbow: -145, head: -7, bob: 0.5 } },
        { at: 1, pose: { rightShoulder: -55, rightElbow: -139, head: -7 } },
    ] },
    snipHair: { duration: 0.5, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 127, rightElbow: 98, head: 7 } },
        { at: 0.5, pose: { rightShoulder: 121, rightElbow: 104, head: 7 } },
        { at: 1, pose: { rightShoulder: 127, rightElbow: 98, head: 7 } },
    ] },
    celebrate: { duration: 0.6, loop: true, keys: [
        { at: 0, pose: { rightShoulder: 145, leftShoulder: 145, rightElbow: 0, leftElbow: 0 } },
        { at: 0.5, pose: { rightShoulder: 125, leftShoulder: 125, rightElbow: -10, leftElbow: -10, bob: -9, rightHip: 10, leftHip: 10 } },
        { at: 1, pose: { rightShoulder: 145, leftShoulder: 145, rightElbow: 0, leftElbow: 0 } },
    ] },
};
// Signalling with his back to us (to a ship out at sea): the same, drawn from behind.
CLIPS.signalBack = CLIPS.signal;

function ease(u) {
    return 0.5 - 0.5 * Math.cos(Math.PI * u);
}

// (Each clip's keys filled out to every joint once, STAND where a key leaves one out: sampling
// is every frame's work.)
const filled = new Map();
function filledKeys(clip) {
    let keys = filled.get(clip);
    if (!keys) {
        keys = clip.keys.map(k => JOINTS.map(j => k.pose[j] ?? STAND[j]));
        filled.set(clip, keys);
    }
    return keys;
}

// Where in the clip `time` seconds falls, as a fraction 0..1.
export function clipProgress(clip, time) {
    const f = time / clip.duration;
    return clip.loop ? ((f % 1) + 1) % 1 : Math.max(0, Math.min(1, f));
}

// Joint angles for `clip` at `time` seconds into it. (A clip with a `pose` works its joints out
// from how far through it is, instead of from keys.)
export function samplePose(clipName, time) {
    const clip = CLIPS[clipName] || CLIPS.idle;
    const at = clipProgress(clip, time);
    if (clip.pose) {
        const pose = Object.assign({}, STAND, clip.pose(at));
        pose.bob *= BOB_SCALE;
        return pose;
    }
    let i = 0;
    while (i < clip.keys.length - 2 && at > clip.keys[i + 1].at) i++;
    const a = clip.keys[i], b = clip.keys[i + 1];
    const u = ease(Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))));
    const full = filledKeys(clip), fa = full[i], fb = full[i + 1];
    const pose = {};
    for (let j = 0; j < JOINTS.length; j++) pose[JOINTS[j]] = fa[j] + (fb[j] - fa[j]) * u;
    pose.bob *= BOB_SCALE;
    return pose;
}

// Which way he faces, from a heading in degrees: 0 towards the viewer, 90 to the screen's
// right, 180 away, -90 to the left.
export function facingOf(heading) {
    const h = ((heading + 540) % 360) - 180;
    if (Math.abs(h) <= 40) return "front";
    if (Math.abs(h) >= 140) return "back";
    return h > 0 ? "right" : "left";
}

// Clips drawn side-on (facing left or right); the rest are drawn from the front.
export const SIDE_CLIPS = ["walk", "lookOut", "crouch", "cast", "fishHold", "fishReel", "throw", "sleep", "egypt", "hail", "slip", "tripped"];

// The clip a 2D look draws for `clip` seen from `facing`: a walk becomes the side, front or
// back walk; everything else is drawn as named.
export function clipFor(clip, facing) {
    if (clip === "signal" && facing === "back") return "signalBack";
    if (clip !== "walk") return clip;
    if (facing === "front") return "walkFront";
    return facing === "back" ? "walkBack" : "walk";
}

// ---- procedural walk ------------------------------------------------------------------------
// A walk built like a real gait rather than keyframes: each foot follows the ground (planted
// for the stance part of its cycle, lifted and carried forward for the swing), the hip and
// knee angles are solved from where the foot is (two-bone inverse kinematics), and the body's
// height falls out of the standing leg, so it dips when both feet are down and rises over the
// standing leg. Heel strike, roll and toe-off pitch the foot; the arms swing against the legs
// with a little lag. `distance` is how far he has walked, in puppet units, so the planted foot
// stays put on the ground as the body passes over it.


export const GAIT = {
    thigh: BODY.thigh, shin: BODY.shin, ankleHeight: BODY.ankle, hipHeight: -BODY.hipY,
    cycle: 56,        // puppet units travelled per full cycle (two steps)
    stance: 0.6,      // share of the cycle a foot spends on the ground
    lift: 8.5,        // swing foot clearance
    armSwing: 18,
};

function frac(x) { return x - Math.floor(x); }
function smooth01(x) { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); }
const DEG = 180 / Math.PI;

// Where one foot's ankle is relative to the point under the hip, and how the foot is pitched
// (degrees, toes up positive), at leg phase p (0 = heel strike).
export function footAt(p) {
    const { cycle, stance, ankleHeight, lift } = GAIT;
    const reach = stance * cycle;
    if (p < stance) {
        const x = reach / 2 - (p / stance) * reach;
        // The heel rises about the toes (7 units ahead of the ankle) in late stance.
        const toeOff = smooth01((p - 0.45) / (stance - 0.45)) * 30;
        const strike = 10 * (1 - smooth01(p / 0.12));
        const t = toeOff / DEG;
        return { x: x + 7 * (1 - Math.cos(t)), y: ankleHeight + 7 * Math.sin(t), pitch: strike - toeOff, planted: true };
    }
    const q = (p - stance) / (1 - stance);
    const x = -reach / 2 + reach * smooth01(q);
    const pitch = -30 * (1 - smooth01(q / 0.5)) + 10 * smooth01((q - 0.6) / 0.4);
    // Clearance peaks early in the swing, so the leg can straighten as it reaches forward.
    const clearance = lift * Math.sin(Math.PI * q) * Math.sqrt(1 - q);
    return { x, y: ankleHeight + 7 * Math.sin(30 / DEG) * (1 - smooth01(q / 0.3)) + clearance, pitch, planted: false };
}

// Two-bone leg: hip at height h above the ground, ankle at (x, y). Returns hip swing (forward
// positive) and knee bend (backward positive), degrees.
export function solveLeg(h, ankle) {
    const { thigh, shin } = GAIT;
    const dx = ankle.x, dy = h - ankle.y;
    const d = Math.min(Math.hypot(dx, dy), (thigh + shin) * 0.999);
    const base = Math.atan2(dx, dy);
    const a = Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + d * d - shin * shin) / (2 * thigh * d))));
    const knee = Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + shin * shin - d * d) / (2 * thigh * shin))));
    return { swing: (base + a) * DEG, bend: 180 - knee * DEG };
}

// The walking pose at `distance` puppet units along the walk, seen from `view`: "side" (the
// puppet's forward-swing joints) or "front"/"back" (its sideways joints, with foreshortening).
// `across`, seen side-on: the share of the walk that goes across the view (1 straight across;
// less, walking at a slant into the island or out of it), its strides foreshortened by it, so
// that a planted foot stays put on the screen as the body moves across it.
export function gaitPose(view, distance, across = 1) {
    const { cycle, stance, thigh, shin, hipHeight, armSwing } = GAIT;
    const phase = distance / cycle;
    const legs = { right: frac(phase), left: frac(phase + 0.5) };
    const seen = f => view === "side" ? Object.assign({}, f, { x: f.x * across }) : f;
    const feet = { right: seen(footAt(legs.right)), left: seen(footAt(legs.left)) };
    const legLength = (thigh + shin) * 0.995;
    let h = hipHeight;
    for (const f of Object.values(feet)) {
        if (f.planted) h = Math.min(h, Math.sqrt(Math.max(0, legLength * legLength - f.x * f.x)) + f.y);
    }
    const pose = Object.assign({}, STAND);
    pose.bob = hipHeight - h;
    if (view === "side") {
        for (const side of ["right", "left"]) {
            const leg = solveLeg(h, feet[side]);
            pose[side + "HipSwing"] = leg.swing;
            pose[side + "KneeBend"] = leg.bend;
            pose[side + "Ankle"] = feet[side].pitch;
            const arm = -armSwing * Math.cos(2 * Math.PI * (legs[side] - 0.06));
            pose[side + "ShoulderSwing"] = arm;
            pose[side + "ElbowBend"] = 14 + 16 * Math.max(0, arm) / armSwing;
        }
        pose.lean = 4 + 1.2 * Math.sin(4 * Math.PI * phase);
        pose.head = -pose.lean * 0.7;
    } else {
        for (const side of ["right", "left"]) {
            const p = legs[side];
            const q = p < stance ? 0 : Math.sin(Math.PI * (p - stance) / (1 - stance));
            pose[side + "Lift"] = q;
            pose[side + "Hip"] = 3 + 2 * q;
            pose[side + "Shoulder"] = 8 + 4 * Math.cos(2 * Math.PI * (p - 0.06));
            pose[side + "Elbow"] = -6 - 8 * Math.max(0, -Math.cos(2 * Math.PI * (p - 0.06)));
        }
        pose.sway = 2.2 * Math.sin(2 * Math.PI * phase);
        pose.lean = 1.6 * Math.sin(2 * Math.PI * phase);
        pose.head = -pose.lean * 0.6;
    }
    return pose;
}

// The pose a look should draw for a choreography state. `unitsU` is how many puppet units one
// island unit spans in that look.
export function poseFor(state, facing, unitsU) {
    if (state.clip === "walk") {
        const view = facing === "front" || facing === "back" ? facing : "side";
        const across = state.walkedU !== undefined || state.dirU === undefined ? 1 : Math.max(0.25, Math.abs(state.dirU));
        return gaitPose(view, walkDistance(state, unitsU), across);
    }
    return samplePose(clipFor(state.clip, facing), state.clipTime * state.rate);
}

// Distance walked in puppet units: the ground he has covered, as far into the island or out of
// it as across. (The island is seen from low down, a v unit of it as deep as a u unit is wide
// but drawn a fifth as tall; the brain walks him as fast either way, so depth counted as drawn
// would have him gliding towards us or away, a step every few seconds.) A curved walk (writing
// SOS) gives `walkedU`, its length as it looks on screen in u units, since its direction keeps
// changing.
export function walkDistance(state, unitsU) {
    if (state.walkedU !== undefined) return state.walkedU * unitsU;
    return (state.walked || 0) * unitsU * Math.hypot(state.dirU || 0, state.dirV || 0);
}

// Where a hand is, in puppet units from between the feet (y down), for a pose seen from
// `facing`, so props (rod, bottle, coconut, catch) can be held. `which` is "right" (the arm
// that waves and casts) or "left".
export function handPosition(pose, facing, which = "right") {
    const r = Math.PI / 180, a = n => (pose[n] ?? 0);
    let x, y;
    if (facing === "left" || facing === "right") {
        const s = a(which + "ShoulderSwing") * r, b = a(which + "ElbowBend") * r;
        x = 1 + BODY.upperArm * Math.sin(s) + BODY.handReach * Math.sin(s + b);
        y = BODY.shoulderY + BODY.upperArm * Math.cos(s) + BODY.handReach * Math.cos(s + b);
        const l = a("lean") * r;
        [x, y] = [x * Math.cos(l) - y * Math.sin(l), x * Math.sin(l) + y * Math.cos(l)];
        if (facing === "left") x = -x;
    } else {
        const out = which === "right" ? -1 : 1;
        const s = a(which + "Shoulder") * r, e = a(which + "Elbow") * r;
        x = out * (BODY.shoulderX + BODY.upperArm * Math.sin(s) + BODY.handReach * Math.sin(s + e));
        y = BODY.shoulderY + BODY.upperArm * Math.cos(s) + BODY.handReach * Math.cos(s + e);
        const l = a("lean") * r;
        [x, y] = [x * Math.cos(l) - y * Math.sin(l), x * Math.sin(l) + y * Math.cos(l)];
        x += a("sway");
        if (facing === "back") x = -x;
    }
    return { x, y: y + a("bob") };
}

// Juggling three coconuts in a cascade: a toss every `beat` seconds, from one hand and then the
// other. Each hand goes round a small loop once in two beats, the left half a turn behind the
// right: out to the side to catch, down and in with the coconut, up to toss it from the inside.
// A coconut rides in the hand for `carry` of the loop and is in the air for the rest of its
// three beats, `rise` puppet units up at its highest, on its way to the other hand. `rest`:
// where it lies on the hand, from the fingertips `handPosition` gives: in towards the palm, and up.
export const JUGGLE = { beat: 0.4, carry: 0.5, rise: 48, rest: { inward: 2.5, up: 5.5 } };
// A hand `turn` (0 to 1) round its loop from the catch: how far out from his middle, and how
// high (puppet units from between his feet, y down). The toss leaves higher than the catch
// comes in, and well inside it, so a coconut going up passes clear of the one coming down.
function juggleHand(turn) {
    const a = 2 * Math.PI * turn;
    return { x: 31.5 + 6 * Math.cos(a), y: -62 + 5 * Math.sin(a + Math.PI / 6) };
}
// The shoulder and elbow angles, seen from the front, that put a hand there, the elbow below
// the line from shoulder to hand.
function armTo(hand) {
    const dx = hand.x - BODY.shoulderX, dy = hand.y - BODY.shoulderY, upper = BODY.upperArm, fore = BODY.handReach;
    const d = Math.max(Math.abs(upper - fore) + 0.01, Math.min(upper + fore - 0.01, Math.hypot(dx, dy)));
    const shoulder = Math.atan2(dx, dy) - Math.acos((upper * upper + d * d - fore * fore) / (2 * upper * d));
    const forearm = Math.atan2(hand.x - BODY.shoulderX - upper * Math.sin(shoulder), hand.y - BODY.shoulderY - upper * Math.cos(shoulder));
    return { shoulder: shoulder * 180 / Math.PI, elbow: (forearm - shoulder) * 180 / Math.PI };
}
CLIPS.juggle = { duration: 2 * JUGGLE.beat, loop: true, pose: at => {
    const right = armTo(juggleHand(at)), left = armTo(juggleHand(at + 0.5));
    return { rightShoulder: right.shoulder, rightElbow: right.elbow, leftShoulder: left.shoulder, leftElbow: left.elbow,
             head: -5 + 2 * Math.sin(2 * Math.PI * at) };
} };

// The three coconuts `time` seconds into the juggling, in puppet units from between his feet
// as he faces us (y down): each in a hand, or on its way from where one hand let go of it to
// where the other catches it.
export function juggled(time) {
    const { beat, carry, rise, rest } = JUGGLE, held = 2 * carry;
    // (The right hand's coconut, so far round the loop; the left does the same, mirrored.)
    const inHand = turn => {
        const hand = handPosition(samplePose("juggle", turn * 2 * beat), "front", "right");
        return { x: hand.x + rest.inward, y: hand.y - rest.up };
    };
    const out = [];
    for (let i = 0; i < 3; i++) {
        const beats = ((time / beat - 2 * i) % 6 + 6) % 6, b = beats % 3;
        let at = b < held ? inHand(b / 2) : null;
        if (!at) {
            const from = inHand(carry), to = inHand(0), f = (b - held) / (3 - held);
            at = { x: from.x + (-to.x - from.x) * f, y: from.y + (to.y - from.y) * f - 4 * rise * f * (1 - f) };
        }
        out.push({ x: beats < 3 ? at.x : -at.x, y: at.y });
    }
    return out;
}

// Part way (f, 0 to 1) from pose a to pose b, joint by joint (a joint either leaves out is at
// rest, 0): the looks ease him from one thing into the next with it instead of snapping.
export function mixPose(a, b, f) {
    const out = {};
    for (const k in a) out[k] = a[k] + ((b[k] ?? 0) - a[k]) * f;
    for (const k in b) if (!(k in a)) out[k] = b[k] * f;
    return out;
}

// How he feels, for the face the vector looks draw: what he is doing says most (cheering,
// startled, shaking a fist, a facepalm, a bonk on the head), then what he is thinking (the
// bubble's icon), else he is content. A state may say outright (`mood`). One of "content",
// "happy", "joy", "surprised", "puzzled", "sad", "angry", "pained", "sleepy", "asleep",
// "grumpy" (cross, but asleep).
const CLIP_MOODS = { celebrate: "joy", dance: "joy", twist: "joy", disco: "joy", hula: "happy", kicks: "joy", jig: "joy", pump: "joy",
                     stepTouch: "happy", egypt: "happy", twirl: "joy", stomp: "joy", bow: "happy",
                     jacks: "joy", juggle: "happy", keepUp: "happy", startle: "surprised", fist: "angry",
                     facepalm: "sad", shrug: "sad", bonk: "pained", stretch: "sleepy", sleep: "asleep", drink: "happy",
                     slip: "surprised", tripped: "pained" };
const ICON_MOODS = { heart: "happy", stars: "happy", music: "happy", sun: "happy", pizza: "joy", coconut: "happy", fish: "happy",
                     camera: "joy", hi: "joy", exclaim: "surprised", question: "puzzled", grawlix: "angry", sigh: "sad",
                     no: "sad", zzz: "sleepy", ship: "surprised", plane: "surprised", sos: "surprised", letter: "happy" };
const STRONG = ["joy", "surprised", "angry", "pained", "asleep"];

export function moodOf(state) {
    if (!state) return "content";
    if (state.mood) return state.mood;
    const byClip = CLIP_MOODS[state.clip], byIcon = state.bubble ? ICON_MOODS[state.bubble.icon] : undefined;
    if (byClip && STRONG.includes(byClip)) return byClip;
    return byIcon || byClip || "content";
}

// Where his head is, in puppet units from between the feet (y down), for a pose seen from
// `facing`: where a fly would buzz about him.
export function headPosition(pose, facing) {
    const r = Math.PI / 180, l = (pose.lean ?? 0) * r;
    let x = 1, y = BODY.headY;
    [x, y] = [x * Math.cos(l) - y * Math.sin(l), x * Math.sin(l) + y * Math.cos(l)];
    if (facing === "left" || facing === "back") x = -x;
    return { x, y: y + (pose.bob ?? 0) };
}

// A pose with some joints moved on from it (`add`, angles added): a sleeper twitching, swatting
// or curling up without leaving the sleeping pose.
export function addPose(pose, add) {
    if (!add) return pose;
    const out = Object.assign({}, pose);
    for (const k in add) out[k] = (out[k] ?? 0) + add[k];
    return out;
}

// Which way the forearm points (degrees, as a QML rotation: 0 straight down, positive
// clockwise), for a pose seen from `facing`: a hand closed round something turns with it.
export function forearmAngle(pose, facing, which = "right") {
    const a = n => (pose[n] ?? 0);
    let angle;
    if (facing === "left" || facing === "right")
        angle = a("lean") - a(which + "ShoulderSwing") - a(which + "ElbowBend");
    else
        angle = a("lean") + (which === "right" ? 1 : -1) * (a(which + "Shoulder") + a(which + "Elbow"));
    return facing === "left" || facing === "back" ? -angle : angle;
}
