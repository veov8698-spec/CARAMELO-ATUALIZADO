import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveBackNavigationAction,
  shouldArmHistoryBackGuard,
  willRetainBackGuardAfterAction,
  type BackNavigationSnapshot,
} from './backNavigation';

function makeSnapshot(
  overrides: Partial<BackNavigationSnapshot> = {}
): BackNavigationSnapshot {
  return {
    gameState: 'IDLE',
    phase: 'title',
    isLoadingOverlayActive: false,
    fullscreenImageModalOpen: false,
    showExtremeConfirmModal: false,
    lockedModeModalOpen: false,
    showQuitConfirm: false,
    isSettingsAuthOpen: false,
    isPhotoSelectorOpen: false,
    showFirstControlChoiceModal: false,
    isSettingsOpen: false,
    showPowersModal: false,
    showSkinsModal: false,
    showMapSelectModal: false,
    showRankingModal: false,
    showTrophiesModal: false,
    isGalleryOpen: false,
    showMarketingModal: false,
    isStageFullscreen3D: false,
    ...overrides,
  };
}

describe('backNavigation', () => {
  it('pauses active gameplay and keeps back guard armed for resume', () => {
    const playing = makeSnapshot({ gameState: 'PLAYING', phase: 'playing' });
    assert.equal(resolveBackNavigationAction(playing), 'open_pause');
    assert.equal(shouldArmHistoryBackGuard(playing), true);
    assert.equal(willRetainBackGuardAfterAction(playing, 'open_pause'), true);

    const paused = makeSnapshot({ gameState: 'PLAYING', phase: 'paused' });
    assert.equal(resolveBackNavigationAction(paused), 'resume_game');
  });

  it('closes sub-dialogs before parent areas when nested', () => {
    const nested = makeSnapshot({
      gameState: 'PLAYING',
      phase: 'paused',
      isSettingsOpen: true,
      isSettingsAuthOpen: true,
      showQuitConfirm: true,
    });
    assert.equal(resolveBackNavigationAction(nested), 'close_quit_confirm');
    assert.equal(willRetainBackGuardAfterAction(nested, 'close_quit_confirm'), true);

    const afterQuitConfirm = makeSnapshot({
      gameState: 'PLAYING',
      phase: 'paused',
      isSettingsOpen: true,
    });
    assert.equal(resolveBackNavigationAction(afterQuitConfirm), 'close_settings');
    assert.equal(
      willRetainBackGuardAfterAction(afterQuitConfirm, 'close_settings'),
      true
    );
  });

  it('closes garage/maps cleanly back to lobby and drops guard on clean lobby', () => {
    const inGarage = makeSnapshot({ showSkinsModal: true });
    assert.equal(resolveBackNavigationAction(inGarage), 'close_skins');
    assert.equal(willRetainBackGuardAfterAction(inGarage, 'close_skins'), false);

    const inMaps = makeSnapshot({ showMapSelectModal: true });
    assert.equal(resolveBackNavigationAction(inMaps), 'close_map_select');

    const idleLobby = makeSnapshot();
    assert.equal(resolveBackNavigationAction(idleLobby), 'none');
    assert.equal(shouldArmHistoryBackGuard(idleLobby), false);
  });

  it('exits gameover screen cleanly and ignores back while loading overlay is active', () => {
    const gameover = makeSnapshot({ gameState: 'PLAYING', phase: 'gameover' });
    assert.equal(resolveBackNavigationAction(gameover), 'exit_gameover');
    assert.equal(willRetainBackGuardAfterAction(gameover, 'exit_gameover'), false);

    const loading = makeSnapshot({
      gameState: 'PLAYING',
      phase: 'playing',
      isLoadingOverlayActive: true,
    });
    assert.equal(resolveBackNavigationAction(loading), 'none');
  });
});
