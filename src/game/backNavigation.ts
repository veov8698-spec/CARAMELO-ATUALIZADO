/**
 * Pure priority resolver for Android/mobile hardware Back button (`popstate` / `backbutton`)
 * and Desktop `Escape` key navigation across gameplay, pause, modals, and sub-areas.
 */

export interface BackNavigationSnapshot {
  gameState: 'IDLE' | 'PLAYING';
  phase: 'title' | 'playing' | 'paused' | 'gameover';
  isLoadingOverlayActive: boolean;
  fullscreenImageModalOpen: boolean;
  showExtremeConfirmModal: boolean;
  lockedModeModalOpen: boolean;
  showQuitConfirm: boolean;
  isSettingsAuthOpen: boolean;
  isPhotoSelectorOpen: boolean;
  showFirstControlChoiceModal: boolean;
  isSettingsOpen: boolean;
  showPowersModal: boolean;
  showSkinsModal: boolean;
  showMapSelectModal: boolean;
  showRankingModal: boolean;
  showTrophiesModal: boolean;
  isGalleryOpen: boolean;
  showMarketingModal: boolean;
  isStageFullscreen3D: boolean;
}

export type BackNavigationAction =
  | 'close_fullscreen_image'
  | 'close_extreme_confirm'
  | 'close_locked_mode'
  | 'close_quit_confirm'
  | 'close_settings_auth'
  | 'close_photo_selector'
  | 'close_first_control_choice'
  | 'close_settings'
  | 'close_powers'
  | 'close_skins'
  | 'close_map_select'
  | 'close_ranking'
  | 'close_trophies'
  | 'close_gallery'
  | 'close_marketing'
  | 'close_stage_fullscreen'
  | 'open_pause'
  | 'resume_game'
  | 'exit_gameover'
  | 'none';

/**
 * Resolves the highest-priority UI action when the user presses Back.
 * Sub-overlays close before parent modals; active runs pause; paused runs resume.
 */
export function resolveBackNavigationAction(
  s: BackNavigationSnapshot
): BackNavigationAction {
  if (s.isLoadingOverlayActive) {
    return 'none';
  }

  // Topmost confirmation / preview dialogs first
  if (s.fullscreenImageModalOpen) return 'close_fullscreen_image';
  if (s.showExtremeConfirmModal) return 'close_extreme_confirm';
  if (s.lockedModeModalOpen) return 'close_locked_mode';
  if (s.showQuitConfirm) return 'close_quit_confirm';
  if (s.isSettingsAuthOpen) return 'close_settings_auth';
  if (s.isPhotoSelectorOpen) return 'close_photo_selector';
  if (s.showFirstControlChoiceModal) return 'close_first_control_choice';

  // Primary screens / sub-areas
  if (s.isSettingsOpen) return 'close_settings';
  if (s.showPowersModal) return 'close_powers';
  if (s.showSkinsModal) return 'close_skins';
  if (s.showMapSelectModal) return 'close_map_select';
  if (s.showRankingModal) return 'close_ranking';
  if (s.showTrophiesModal) return 'close_trophies';
  if (s.isGalleryOpen) return 'close_gallery';
  if (s.showMarketingModal) return 'close_marketing';
  if (s.isStageFullscreen3D) return 'close_stage_fullscreen';

  // Active gameplay / pause / game-over
  if (s.gameState === 'PLAYING') {
    if (s.phase === 'playing') return 'open_pause';
    if (s.phase === 'paused') return 'resume_game';
    if (s.phase === 'gameover') return 'exit_gameover';
  }

  return 'none';
}

export function shouldArmHistoryBackGuard(s: BackNavigationSnapshot): boolean {
  return resolveBackNavigationAction(s) !== 'none';
}

/**
 * Checks whether the sentinel guard stays needed immediately after handling `action`.
 */
export function willRetainBackGuardAfterAction(
  s: BackNavigationSnapshot,
  action: BackNavigationAction
): boolean {
  if (action === 'none' || action === 'exit_gameover') {
    return false;
  }
  const next: BackNavigationSnapshot = { ...s };
  switch (action) {
    case 'close_fullscreen_image':
      next.fullscreenImageModalOpen = false;
      break;
    case 'close_extreme_confirm':
      next.showExtremeConfirmModal = false;
      break;
    case 'close_locked_mode':
      next.lockedModeModalOpen = false;
      break;
    case 'close_quit_confirm':
      next.showQuitConfirm = false;
      break;
    case 'close_settings_auth':
      next.isSettingsAuthOpen = false;
      break;
    case 'close_photo_selector':
      next.isPhotoSelectorOpen = false;
      break;
    case 'close_first_control_choice':
      next.showFirstControlChoiceModal = false;
      break;
    case 'close_settings':
      next.isSettingsOpen = false;
      break;
    case 'close_powers':
      next.showPowersModal = false;
      break;
    case 'close_skins':
      next.showSkinsModal = false;
      break;
    case 'close_map_select':
      next.showMapSelectModal = false;
      break;
    case 'close_ranking':
      next.showRankingModal = false;
      break;
    case 'close_trophies':
      next.showTrophiesModal = false;
      break;
    case 'close_gallery':
      next.isGalleryOpen = false;
      break;
    case 'close_marketing':
      next.showMarketingModal = false;
      break;
    case 'close_stage_fullscreen':
      next.isStageFullscreen3D = false;
      break;
    case 'open_pause':
      next.phase = 'paused';
      break;
    case 'resume_game':
      next.phase = 'playing';
      break;
  }
  return shouldArmHistoryBackGuard(next);
}
