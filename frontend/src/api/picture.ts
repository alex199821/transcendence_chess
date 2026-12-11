import type { UserPublic } from './types'

// The backend's picture for players who did not upload one (backend/app/api/helpers.py).
const DEFAULT_AVATAR = '/avatars/default.png'

// The player's own picture, or undefined to show their initials (as in Figma).
export function uploadedPicture(user: UserPublic): string | undefined {
  return user.avatar_url && user.avatar_url !== DEFAULT_AVATAR ? user.avatar_url : undefined
}
