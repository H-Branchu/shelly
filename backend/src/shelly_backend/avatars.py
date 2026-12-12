"""Random default profile pictures.

Every account starts with a random DiceBear picture (the same styles the
profile picture editor offers in `src/auth/pfp.ts`), so nobody is a blank
circle. They can still pick another one later with PATCH /auth/avatar.
"""

import secrets

DICEBEAR_BASE = "https://api.dicebear.com/9.x"

# Keep in sync with CUTE_PFP_STYLES in src/auth/pfp.ts.
AVATAR_STYLES = (
    "fun-emoji",
    "thumbs",
    "big-smile",
    "adventurer",
    "lorelei",
    "bottts-neutral",
)


def random_default_avatar() -> str:
    style = secrets.choice(AVATAR_STYLES)
    return f"{DICEBEAR_BASE}/{style}/svg?seed={secrets.token_hex(4)}"
