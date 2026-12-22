export class AuthUserDto {
  username: string;

  /** The preset avatar's id, or null when the user never picked one. */
  avatarId: string | null;

  /** Goes in the `x-csrf-token` header of every write behind the session. */
  csrfToken: string;
}
