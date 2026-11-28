import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  canonicalMixamoBoneKey,
  generateChaserAppearance,
  isScaleCompensationNode,
  normalizeBoneName,
  retargetClipForSkeleton,
  stripHorizontalRootMotion,
} from './mixamoAssets';

test('normalizeBoneName and canonicalMixamoBoneKey unify different Mixamo prefixes', () => {
  assert.equal(normalizeBoneName('mixamorig9:Head'), 'mixamorig9head');
  assert.equal(canonicalMixamoBoneKey('mixamorig9:Head'), 'head');
  assert.equal(canonicalMixamoBoneKey('mixamorig:Head'), 'head');
  assert.equal(canonicalMixamoBoneKey('mixamorig1:RightHand'), 'righthand');
  assert.equal(canonicalMixamoBoneKey('mixamorigHips'), 'hips');
  assert.equal(canonicalMixamoBoneKey('mixamorig9:HeadTop_End'), 'headtopend');
  assert.equal(isScaleCompensationNode('mixamorig:Spine2__fbx_scaleCompensation'), true);
  assert.equal(isScaleCompensationNode('mixamorig:Spine2'), false);
});

test('stripHorizontalRootMotion locks Hips X/Z while preserving vertical Y motion', () => {
  const hipsPos = new THREE.VectorKeyframeTrack(
    'mixamorig9:Hips.position',
    [0, 0.5, 1.0],
    [1.2, 95.0, 2.5, 14.5, 118.0, 88.0, -5.0, 96.5, 175.0]
  );
  const headRot = new THREE.QuaternionKeyframeTrack(
    'mixamorig9:Head.quaternion',
    [0, 1.0],
    [0, 0, 0, 1, 0, 0.2, 0, 0.98]
  );
  const rawClip = new THREE.AnimationClip('RifleRun', 1.0, [hipsPos, headRot]);

  const stripped = stripHorizontalRootMotion(rawClip);
  const track = stripped.tracks.find((t) => t.name === 'mixamorig9:Hips.position');
  assert.ok(track, 'Hips position track should remain');
  for (let i = 0; i < track.values.length; i += 3) {
    assert.ok(Math.abs(track.values[i] - 1.2) < 1e-4, `X drift at frame ${i / 3}`);
    assert.ok(Math.abs(track.values[i + 2] - 2.5) < 1e-4, `Z drift at frame ${i / 3}`);
  }
  assert.ok(Math.abs(track.values[1] - 95.0) < 1e-4);
  assert.ok(Math.abs(track.values[4] - 118.0) < 1e-4);
  assert.ok(Math.abs(track.values[7] - 96.5) < 1e-4);
});

test('retargetClipForSkeleton remaps mixamorig9 tracks onto Big-Vegas / Ch26 bones and skips __fbx_scaleCompensation', () => {
  const hipsPos = new THREE.VectorKeyframeTrack(
    'mixamorig9:Hips.position',
    [0, 0.5],
    [0, 100, 0, 0, 120, 0]
  );
  const headRot = new THREE.QuaternionKeyframeTrack(
    'mixamorig9:Head.quaternion',
    [0, 0.5],
    [0, 0, 0, 1, 0, 0.15, 0, 0.99]
  );
  const sharedClip = new THREE.AnimationClip('RifleRun', 0.5, [hipsPos, headRot]);

  // Simulate Big-Vegas skeleton with __fbx_scaleCompensation wrapper nodes and 110cm Hips
  const targetRoot = new THREE.Group();
  const targetHips = new THREE.Object3D();
  targetHips.name = 'mixamorig:Hips';
  targetHips.position.set(0, 110, 0);
  const headComp = new THREE.Object3D();
  headComp.name = 'mixamorig:Head__fbx_scaleCompensation';
  const targetHead = new THREE.Object3D();
  targetHead.name = 'mixamorig:Head';
  headComp.add(targetHead);
  targetHips.add(headComp);
  targetRoot.add(targetHips);

  const retargeted = retargetClipForSkeleton(sharedClip, targetRoot);
  const dstHips = retargeted.tracks.find((t) => t.name === 'mixamorig:Hips.position');
  const dstHead = retargeted.tracks.find((t) => t.name === 'mixamorig:Head.quaternion');
  assert.ok(dstHips, 'Should remap Hips track to mixamorig:Hips.position');
  assert.ok(dstHead, 'Should remap Head track to mixamorig:Head.quaternion');
  assert.ok(Math.abs(dstHips.values[1] - 110) < 1e-3);
  assert.ok(Math.abs(dstHips.values[4] - 132) < 1e-3);
});

test('generateChaserAppearance produces varied scales within 0.92-1.10, distinct accessory colors, and valid accessories without mesh tinting', () => {
  const validAccessories = new Set(['turban', 'spectacles', 'cap', 'mustache']);
  let seed = 0.17;
  const deterministicRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const apps = [0, 1, 2].map((i) => generateChaserAppearance(i, deterministicRng));

  for (const app of apps) {
    assert.ok(app.scaleX >= 0.92 && app.scaleX <= 1.1, `scaleX out of range: ${app.scaleX}`);
    assert.ok(app.scaleY >= 0.92 && app.scaleY <= 1.1, `scaleY out of range: ${app.scaleY}`);
    assert.ok(app.scaleZ >= 0.92 && app.scaleZ <= 1.1, `scaleZ out of range: ${app.scaleZ}`);
    assert.ok(validAccessories.has(app.accessory), `invalid accessory: ${app.accessory}`);
    assert.equal('tint' in app, false, 'Must not include mesh tint config');
  }

  const accessoryColors = new Set(apps.map((a) => a.accessoryColor));
  assert.equal(accessoryColors.size, 3, 'All 3 chasers should have distinct accessory accent colors');

  const respawned = generateChaserAppearance(1, deterministicRng, 'turban');
  assert.notEqual(respawned.accessory, 'turban');
});
