// Original music, one tune per place, written as numbers and played by audio.js.
// key: root note. chords: one scale step per bar. tune and bass: one character per step; 1-9 then a-e climb
// the scale, dots rest. drums: k kick, s snare, h shaker, b bongo, o low tom. Tunes last eight bars.
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], MIX = [0, 2, 4, 5, 7, 9, 10], PHR = [0, 1, 4, 5, 7, 8, 10];
export const TRACKS = {
  lobby: { name: 'Riverbank Shuffle', bpm: 104, swing: .16, key: 60, scale: MAJ, chords: [1, 4, 1, 5, 6, 4, 2, 5], lead: 'whistle', comp: 'stab', bass: '1...5.1.', drums: 'k.hsk.hs',
    tune: ['5.6.8.5.', '6..4.6..', '5.3.1.3.', '2...5...', '8.7.6.5.', '6.8.6.4.', '2.4.6.5.', '7.5.2...'] },
  board: { name: 'Banana Island Parade', bpm: 122, swing: .08, key: 57, scale: MIX, chords: [1, 1, 7, 4, 1, 1, 4, 5], lead: 'marimba', comp: 'arp', bass: '1..1.51.', drums: 'kbhbshbb',
    tune: ['1.35.53.', '8..5.3..', '7.24.42.', '6.4.1...', '1.35.58.', 'a.8.5...', '6.86.4.6', '5.7.9...'] },
  finale: { name: 'Podium Fireworks', bpm: 132, swing: 0, key: 62, scale: MAJ, chords: [1, 5, 6, 4, 1, 5, 4, 5], lead: 'brass', comp: 'stab', bass: '1.1.5.5.', drums: 'k.s.kks.',
    tune: ['1.1.5.8.', '7.5.2.5.', '6.8.a.8.', '6...4...', '8.8.a.c.', 'b.9.7.5.', '6.6.8.6.', '9...b...'] },
  frenzy: { name: 'Pocketful of Bananas', bpm: 158, swing: .1, key: 65, scale: MAJ, chords: [1, 6, 2, 5, 1, 6, 4, 5], lead: 'marimba', comp: 'stab', bass: '1.5.1.5.', drums: 'khshkhsh',
    tune: ['5358.535', '6.8.6.3.', '4246.424', '5.7.9.7.', '8a8.5.3.', '6.3.6.8.', '4.6.8.a.', '9.7.5.2.'] },
  lava: { name: 'Hot Rocks', bpm: 138, swing: 0, key: 52, scale: PHR, chords: [1, 1, 2, 1, 1, 7, 2, 1], lead: 'brass', comp: 'pad', bass: '11.11.12', drums: 'o.okoo.k',
    tune: ['1..2.3..', '5...3.2.', '6..5.3.2', '1.......', '8..9.a..', '7.5.4.3.', '2..3.2..', '1...8...'] },
  coconut: { name: 'Pass It On', bpm: 146, swing: .14, key: 57, scale: MIN, chords: [1, 4, 1, 5, 1, 6, 4, 5], lead: 'pluck', comp: 'stab', bass: '1.3.5.3.', drums: 'k.hbk.bh',
    tune: ['1.1.3.1.', '4.4.6.4.', '5.4.3.1.', '2.5.7...', '8.8.7.5.', '6.8.a.8.', '4.3.2.1.', '5.2.5...'] },
  drums: { name: 'Neon Bongos', bpm: 128, swing: 0, key: 53, scale: DOR, chords: [1, 1, 4, 4, 1, 1, 7, 4], lead: 'synth', comp: 'arp', bass: '1.81.818', drums: 'khshkhsb',
    tune: ['5..5..7.', '8...5...', '6..6..8.', '4...6...', '5..5..8.', 'a.9.8.5.', '7..9..7.', '6.4.2...'] },
  crumble: { name: 'Leaf by Leaf', bpm: 150, steps: 6, swing: 0, key: 64, scale: DOR, chords: [1, 4, 1, 7, 3, 4, 7, 1], lead: 'pluck', comp: 'arp', bass: '1..5..', drums: 'k.hs.h',
    tune: ['1.3.5.', '8..6..', '5.3.1.', '2..7..', '3.5.7.', 'a..8..', '9.7.4.', '5.....'] },
  sumo: { name: 'Stomp the Stump', bpm: 116, swing: 0, key: 50, scale: [0, 2, 5, 7, 9, 12, 14], chords: [1, 1, 3, 1, 4, 3, 2, 1], lead: 'brass', comp: 'pad', bass: '1...1...', drums: 'o..oo.s.',
    tune: ['1...4...', '5.4.1...', '6...5.4.', '5.......', '8...6...', '5.6.5.4.', '2.4.2...', '1.......'] },
  peel: { name: 'Slip and Slide', bpm: 166, swing: .18, key: 60, scale: MIX, chords: [1, 1, 4, 1, 5, 4, 1, 5], lead: 'whistle', comp: 'stab', bass: '1.3.5.6.', drums: 'k.shk.sh',
    tune: ['1.3.5.65', '8...5...', '6.4.6.86', '5...3...', '9.7.5.7.', '8.6.4.6.', '5.3.1.3.', '2.5.7.9.'] },
  color: { name: 'Pick a Petal', bpm: 140, swing: .1, key: 67, scale: MAJ, chords: [1, 3, 4, 5, 6, 3, 4, 5], lead: 'bell', comp: 'arp', bass: '1.5.8.5.', drums: 'k.h.s.hh',
    tune: ['3.5.3.1.', '7.5.3...', '6.4.6.8.', '7.5.2...', '8.6.8.a.', '7...5.3.', '4.6.8.6.', '5...9...'] },
  rope: { name: 'Fire Dance', bpm: 144, steps: 6, swing: 0, key: 55, scale: PHR, chords: [1, 1, 2, 1, 4, 1, 2, 1], lead: 'pluck', comp: 'stab', bass: '1.51.5', drums: 'kbbsbb',
    tune: ['1.2.3.', '5..3..', '4.3.2.', '1.....', '6.5.4.', '5.3.5.', '2.3.4.', '3.2.1.'] },
  tug: { name: 'Heave Ho', bpm: 108, swing: .12, key: 55, scale: MAJ, chords: [1, 1, 4, 1, 5, 4, 1, 5], lead: 'brass', comp: 'stab', bass: '1.1.5.5.', drums: 'k.s.k.sk',
    tune: ['5.5.3.1.', '3...5...', '6.6.4.2.', '5...3...', '7.7.9.7.', '8.6.4.6.', '5.3.5.8.', '7...5...'] },
};
export const degree = c => (c === '.' ? 0 : parseInt(c, 16)); // 1 to 14
export const pitch = (t, d) => t.key + t.scale[(d - 1) % 7] + 12 * Math.floor((d - 1) / 7);
