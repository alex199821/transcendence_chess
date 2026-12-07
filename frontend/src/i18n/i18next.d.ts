// Makes t('…') type-safe: TypeScript knows every key from the English files, so a typo
// or a deleted key fails `npm run build`. When you add a namespace (a new JSON file in
// locales/en/), add one line here too.
import 'i18next'
import type auth from './locales/en/auth.json'
import type common from './locales/en/common.json'
import type dev from './locales/en/dev.json'
import type friends from './locales/en/friends.json'
import type legal from './locales/en/legal.json'
import type leaderboard from './locales/en/leaderboard.json'
import type lobby from './locales/en/lobby.json'
import type players from './locales/en/players.json'
import type profile from './locales/en/profile.json'
import type settings from './locales/en/settings.json'

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: {
      common: typeof common
      auth: typeof auth
      lobby: typeof lobby
      dev: typeof dev
      leaderboard: typeof leaderboard
      friends: typeof friends
      legal: typeof legal
      players: typeof players
      profile: typeof profile
      settings: typeof settings
    }
  }
}
