// Team-Up Ultimates: pair key (alphabetical ids) -> finisher recipe. Executed by combat/teamup.js.
// fx: storm | rain | shatter | swarm | webslam | portalstorm | tornado | giantsmash | ambush | catapult | thornfield | solar | nova
export const TEAMUPS = {
  'bastion+tempest': { name: 'Thunder Aegis', fx: 'storm', color: 0x9fdcff, line: 'Lightning off the shield. Bounce, bounce, BOOM!' },
  'flare+fletch': { name: 'Rain of Embers', fx: 'rain', color: 0xffa040, line: 'Fire arrows, coming down like confetti.' },
  'mauler+rime': { name: 'Glacier Smash', fx: 'shatter', color: 0xbff4ff, line: 'Freeze it. Then smash it. Classic.' },
  'arclight+starjack': { name: 'Rocket Party', fx: 'swarm', color: 0xffa040, line: 'Everything that flies, explodes.' },
  'grit+threadrunner': { name: 'Thread Slam', fx: 'webslam', color: 0xfff7c0, line: 'Tie them up. Throw them down.' },
  'phase+warden': { name: 'Rift Storm', fx: 'portalstorm', color: 0xffb84a, line: 'Portals everywhere. Bricks everywhere.' },
  'blink+tempest': { name: 'Hypercane', fx: 'tornado', color: 0x9fdcff, line: 'Run in circles. Add lightning.' },
  'mauler+pint': { name: 'Double Giant', fx: 'giantsmash', color: 0x9be04a, line: 'Two giants. One very bad day for them.' },
  'fletch+veil': { name: 'Silent Volley', fx: 'ambush', color: 0x4fd0ff, line: 'They never saw it coming. Literally.' },
  'bastion+prowl': { name: 'Kinetic Catapult', fx: 'catapult', color: 0xc07aff, line: 'Hop on the shield. Pounce from orbit.' },
  'bramble+rime': { name: 'Frost Thorns', fx: 'thornfield', color: 0x9fe6ff, line: 'Ice thorns. Pointy and chilly.' },
  'arclight+tempest': { name: 'Overcharge', fx: 'storm', color: 0x8ff7ff, line: 'Lightning plus science equals more lightning.' },
  'flare+tempest': { name: 'Solar Storm', fx: 'solar', color: 0xffd060, line: 'Sun and storm. Bring sunglasses.' },
  'arclight+mauler': { name: 'Rocket Fist', fx: 'giantsmash', color: 0xff7a1a, line: 'Point him at the bad guys. Light the fuse.' },
  'flare+rime': { name: 'Steam Burst', fx: 'nova', color: 0xffffff, line: 'Hot plus cold equals a big puff of cloud.' },
};
export const GENERIC_TEAMUP = { name: 'Squad Strike', fx: 'nova', color: 0xffe07a, line: 'Together now!' };
const base = id => id === 'bramble_g' || id === 'sprocket' ? 'bramble' : id;
export function teamupFor(a, b) {
  const x = [base(a), base(b)].sort().join('+');
  if (TEAMUPS[x]) return TEAMUPS[x];
  // JINX + anyone: a chaos-amplified version of the partner's own power
  if (base(a) === 'jinx' || base(b) === 'jinx') return { name: 'Chaos Amplifier', fx: 'chaos', color: 0xff5ad0, line: 'What could possibly go wrong?' };
  return GENERIC_TEAMUP;
}
