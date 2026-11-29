import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAmbientAudioProfile,
  detectEnvironmentTransition,
  pickAmbientTrigger,
  type AmbientEnvironmentInput,
} from './ambientAudio';

function baseInput(overrides: Partial<AmbientEnvironmentInput> = {}): AmbientEnvironmentInput {
  return {
    phase: 'playing',
    weatherId: 'clear',
    difficulty: 'medium',
    sceneryName: 'Afternoon Rush',
    activeZoneKind: 'normal',
    leg: 'to_teashop',
    speedRatio: 0.4,
    customerProximity: 0.35,
    customersPacified: false,
    timeSec: 1.0,
    ...overrides,
  };
}

test('weatherId drives distinct rain, wind, fog, and busy clear-street ambient mixes', () => {
  const clear = computeAmbientAudioProfile(baseInput({ weatherId: 'clear' }));
  const monsoon = computeAmbientAudioProfile(baseInput({ weatherId: 'monsoon' }));
  const loo = computeAmbientAudioProfile(baseInput({ weatherId: 'summer_loo' }));
  const fog = computeAmbientAudioProfile(baseInput({ weatherId: 'winter_fog' }));

  assert.equal(clear.activeSoundscape, 'bazaar_clear');
  assert.equal(clear.rainGain, 0);
  assert.ok(clear.trafficGain > fog.trafficGain, 'Clear street has fuller traffic than winter fog');

  assert.equal(monsoon.activeSoundscape, 'monsoon_storm');
  assert.ok(monsoon.rainGain >= 0.2, 'Monsoon activates prominent rain layer');
  assert.ok(monsoon.windGain > 0, 'Monsoon includes storm wind layer');
  assert.ok(
    monsoon.trafficFilterHz < clear.trafficFilterHz,
    'Monsoon softens high-frequency traffic under rain'
  );

  assert.equal(loo.activeSoundscape, 'summer_loo_wind');
  assert.equal(loo.rainGain, 0);
  assert.ok(loo.windGain > fog.windGain, 'Summer Loo has stronger swirling wind than winter fog');
  assert.ok(loo.windFilterQ > 1.8, 'Summer Loo wind uses resonant sweeping filter');

  assert.equal(fog.activeSoundscape, 'winter_fog_chill');
  assert.equal(fog.rainGain, 0);
  assert.ok(fog.windGain > 0, 'Winter fog has chilly breeze bed');
  assert.ok(
    fog.trafficFilterHz < monsoon.trafficFilterHz,
    'Winter fog muffles distant street traffic'
  );
});

test('scenery transitions (Easy -> Medium -> Hard) dynamically scale busy street audio and accent cadence', () => {
  const morning = computeAmbientAudioProfile(
    baseInput({ difficulty: 'easy', sceneryName: 'Morning Bazaar', weatherId: 'clear' })
  );
  const afternoon = computeAmbientAudioProfile(
    baseInput({ difficulty: 'medium', sceneryName: 'Afternoon Rush', weatherId: 'clear' })
  );
  const goldenHour = computeAmbientAudioProfile(
    baseInput({ difficulty: 'hard', sceneryName: 'Golden-Hour Chaos', weatherId: 'clear' })
  );

  assert.ok(
    morning.trafficGain < afternoon.trafficGain && afternoon.trafficGain < goldenHour.trafficGain,
    'Street traffic scales up from Morning Bazaar to Afternoon Rush to Golden-Hour Chaos'
  );
  assert.ok(
    morning.murmurGain < afternoon.murmurGain && afternoon.murmurGain < goldenHour.murmurGain,
    'Market crowd murmur scales up with scenery busyness'
  );
  assert.ok(
    goldenHour.accentCooldownRange[0] < morning.accentCooldownRange[0],
    'Golden-Hour Chaos triggers street accents more frequently than Morning Bazaar'
  );
});

test('location zones (Tight Gali, Sharma Chai Tapri, Paused) reshape acoustics and silence cleanly', () => {
  const openRoad = computeAmbientAudioProfile(baseInput({ activeZoneKind: 'normal' }));
  const tightGali = computeAmbientAudioProfile(baseInput({ activeZoneKind: 'tight_gali' }));
  const tapriMonsoon = computeAmbientAudioProfile(
    baseInput({ phase: 'teashop', weatherId: 'monsoon' })
  );
  const paused = computeAmbientAudioProfile(baseInput({ phase: 'paused', weatherId: 'monsoon' }));

  assert.equal(tightGali.activeSoundscape, 'tight_gali_bustle');
  assert.ok(
    tightGali.murmurGain > openRoad.murmurGain,
    'Tight Gali amplifies close-quarters bazaar crowd chatter'
  );
  assert.ok(
    tightGali.murmurFilterQ > openRoad.murmurFilterQ,
    'Tight Gali narrows crowd bandpass resonance for alley acoustics'
  );
  assert.ok(
    tightGali.trafficGain < openRoad.trafficGain,
    'Tight Gali attenuates wide-avenue vehicle roar'
  );

  assert.equal(tapriMonsoon.activeSoundscape, 'teashop_tapri');
  assert.ok(tapriMonsoon.kettleGain > 0, 'Sharma Chai Tapri plays boiling chai kettle simmer');
  assert.ok(
    tapriMonsoon.rainGain > 0 && tapriMonsoon.rainFilterHz < 1800,
    'Monsoon rain continues gently muffled under the Tapri awning'
  );

  assert.equal(paused.activeSoundscape, 'silent');
  assert.equal(paused.trafficGain, 0);
  assert.equal(paused.rainGain, 0);
  assert.equal(paused.windGain, 0);
  assert.equal(paused.kettleGain, 0);
});

test('detectEnvironmentTransition and pickAmbientTrigger emit accurate weather & location cues', () => {
  assert.equal(
    detectEnvironmentTransition(
      { phase: 'playing', weatherId: 'clear', difficulty: 'easy', activeZoneKind: 'normal' },
      { phase: 'playing', weatherId: 'monsoon', difficulty: 'easy', activeZoneKind: 'normal' }
    ),
    'weather_shift'
  );
  assert.equal(
    detectEnvironmentTransition(
      { phase: 'title', weatherId: 'clear', difficulty: 'easy', activeZoneKind: 'normal' },
      { phase: 'title', weatherId: 'clear', difficulty: 'hard', activeZoneKind: 'normal' }
    ),
    'scenery_shift'
  );
  assert.equal(
    detectEnvironmentTransition(
      { phase: 'playing', weatherId: 'clear', difficulty: 'medium', activeZoneKind: 'normal' },
      { phase: 'playing', weatherId: 'clear', difficulty: 'medium', activeZoneKind: 'tight_gali' }
    ),
    'enter_tight_gali'
  );
  assert.equal(
    detectEnvironmentTransition(
      { phase: 'playing', weatherId: 'monsoon', difficulty: 'medium', activeZoneKind: 'normal' },
      { phase: 'teashop', weatherId: 'monsoon', difficulty: 'medium', activeZoneKind: 'normal' }
    ),
    'enter_teashop'
  );

  // Weather- & location-aware one-shot triggers
  assert.equal(
    pickAmbientTrigger(
      { phase: 'playing', weatherId: 'monsoon', difficulty: 'medium', activeZoneKind: 'normal' },
      () => 0.1
    ),
    'rain_gust'
  );
  assert.equal(
    pickAmbientTrigger(
      { phase: 'playing', weatherId: 'monsoon', difficulty: 'medium', activeZoneKind: 'pothole_lane' },
      () => 0.2
    ),
    'puddle_drip'
  );
  assert.equal(
    pickAmbientTrigger(
      { phase: 'playing', weatherId: 'summer_loo', difficulty: 'medium', activeZoneKind: 'normal' },
      () => 0.15
    ),
    'wind_gust'
  );
  assert.equal(
    pickAmbientTrigger(
      { phase: 'playing', weatherId: 'winter_fog', difficulty: 'medium', activeZoneKind: 'normal' },
      () => 0.5
    ),
    'fog_horn_echo'
  );
  assert.equal(
    pickAmbientTrigger(
      { phase: 'playing', weatherId: 'clear', difficulty: 'easy', activeZoneKind: 'normal' },
      () => 0.1
    ),
    'morning_birds'
  );
  assert.equal(
    pickAmbientTrigger(
      { phase: 'playing', weatherId: 'clear', difficulty: 'hard', activeZoneKind: 'normal' },
      () => 0.1
    ),
    'auto_horn'
  );
  assert.equal(
    pickAmbientTrigger(
      { phase: 'teashop', weatherId: 'clear', difficulty: 'easy', activeZoneKind: 'normal' },
      () => 0.2
    ),
    'kettle_steam'
  );
});
