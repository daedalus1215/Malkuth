// The drawn subjects: every Park subject drawn in the Field guide art style, by its name (PARK.md: Art style).
// Listed here by hand, one import a subject, so nothing scans a folder: a subject's module goes in drawn/ and its
// line goes in DRAWN. A name is the sprites.json subject it takes over from (ferris, stall, trim, arch, tree, ...);
// one with no sprites.json entry to fall back to goes in NEW as well, so the test that checks the names knows it's
// meant (test/park-art.test.js).
//
// A module exports META (what the runtime reads of it) and draw(ctx, { ... }): an attraction's (a ride's, a stall's)
// to PARK.md's An attraction's contract, draw(ctx, { stage, state, phase, band, seed, kind, facing, frame }); a piece
// of scenery's to its smaller one (PARK.md: Scenery's contract), draw(ctx, { frame, facing, phase, band, seed }). A
// stall's module says which kinds it draws (META.kinds); until it draws them all, a chat's group stays Blender
// (art.js: groupDrawn).
//
// So far: the lake and the pond (their water is ground, drawn with it: ground.js; their modules put on it what moves
// or floats), the planting and street furniture: the tree (oak, pine), the bush, the hedge, the garden, the picnic
// lawn, the bench and the lamp; the park buildings: the kiosk (an area's hall), the bandstand, the food court, the
// restrooms, the photo stand, the fountain and the maze; the rides: the ferris wheel, the carousel, the bumper cars,
// the pirate ship, the teacups, the swing ride, the drop tower, the haunted house, the helter-skelter, the coaster, the
// dinosaur coaster, the log flume and the octopus splash pad; and a chat's
// arcade: its stalls (all eleven kinds), its trim and its arch, so a chat with any of those rides is drawn, all of it;
// the swan boats, on their pool (its water ground, as the lake's); and the seasonal: the square's yule tree and the
// fireworks stand (its shows are drawn live over everything, as ever: fireworks.js); and the wall, the gate and the
// railway: the boundary (its walls, railings and piers), the gate, the station and the train. Everything else falls back to its
// Blender strip. (riders.js, arcade.js, site.js, round.js, turned.js, track.js and
// shapes.js aren't subjects: what a ride seats its riders with, what the arcade's made of, the building site every ride
// goes up on, a spinning ride's round and turned parts, a coaster's track, and what the park buildings are.)
import * as lake from './lake.js';
import * as pond from './pond.js';
import * as tree from './tree.js';
import * as bush from './bush.js';
import * as hedge from './hedge.js';
import * as garden from './garden.js';
import * as picnic from './picnic.js';
import * as bench from './bench.js';
import * as lamp from './lamp.js';
import * as ferris from './ferris.js';
import * as carousel from './carousel.js';
import * as bumpercars from './bumpercars.js';
import * as pirateship from './pirateship.js';
import * as teacups from './teacups.js';
import * as swing from './swing.js';
import * as droptower from './droptower.js';
import * as haunted from './haunted.js';
import * as helterskelter from './helterskelter.js';
import * as coaster from './coaster.js';
import * as dinocoaster from './dinocoaster.js';
import * as logflume from './logflume.js';
import * as octopus from './octopus.js';
import * as stall from './stall.js';
import * as trim from './trim.js';
import * as arch from './arch.js';
import * as bandstand from './bandstand.js';
import * as restrooms from './restrooms.js';
import * as photobooth from './photobooth.js';
import * as fountain from './fountain.js';
import * as foodcourt from './foodcourt.js';
import * as maze from './maze.js';
import * as kiosk from './kiosk.js';
import * as swanboats from './swanboats.js';
import * as yuletree from './yuletree.js';
import * as fireworks from './fireworks.js';
import * as boundary from './boundary.js';
import * as gate from './gate.js';
import * as station from './station.js';
import * as train from './train.js';

/** name -> its drawn module ({ META, draw }). */
const DRAWN = { lake, pond, tree, bush, hedge, garden, picnic, bench, lamp, ferris, carousel, bumpercars, pirateship, teacups, swing, droptower, haunted, helterskelter, coaster, dinocoaster, logflume, octopus, stall, trim, arch, bandstand, restrooms, photobooth, fountain, foodcourt, maze, kiosk, swanboats,
  yuletree, fireworks, boundary, gate, station, train };

/** The names in DRAWN with no sprites.json entry, on purpose. */
const NEW = new Set();

export { DRAWN, NEW };
