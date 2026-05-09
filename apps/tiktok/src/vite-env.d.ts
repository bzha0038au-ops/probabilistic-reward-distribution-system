interface ImportMetaEnv {
  readonly VITE_TIKTOK_CLIENT_KEY?: string;
  readonly VITE_TIKTOK_API_BASE_URL?: string;
  readonly VITE_TIKTOK_GAME_NAME?: string;
  readonly VITE_TIKTOK_GAME_ICON_URL?: string;
  readonly VITE_TIKTOK_GAME_DESCRIPTION?: string;
  readonly VITE_TIKTOK_PRIVACY_URL?: string;
  readonly VITE_TIKTOK_TOS_URL?: string;
  readonly VITE_TIKTOK_DEV_BYPASS_AUTH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
