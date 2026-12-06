import { createAvatar } from "@dicebear/core";
import * as notionists from "@dicebear/notionists";

// Illustrated avatars generated in the browser from a seed (Notionists by Zoish, CC0 1.0).
// The same seed always gives the same face; hair styles follow the person's gender when known.

type Hair = NonNullable<notionists.Options["hair"]>[number];
const variants = (numbers: number[]) => numbers.map((n) => `variant${String(n).padStart(2, "0")}` as Hair);
const LONG_HAIR = variants([2, 4, 8, 10, 23, 28, 36, 37, 39, 41, 45, 46, 47, 58]);
const SHORT_HAIR = variants([5, 6, 13, 15, 16, 21, 24, 25, 27, 34, 35, 38, 44, 49, 53, 54, 55, 56]);
const BACKGROUNDS = ["dff3ee", "e3effb", "eeeafb", "fdf1dc"];

const cache = new Map<string, string>();

export function avatarUri(seed: string, gender?: string | null): string {
  const key = `${seed}|${gender ?? ""}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const uri = createAvatar(notionists, {
    seed,
    hair: gender === "F" ? LONG_HAIR : gender === "M" ? SHORT_HAIR : [...LONG_HAIR, ...SHORT_HAIR],
    beardProbability: gender === "M" ? 20 : 0,
    glassesProbability: 15,
    gestureProbability: 0,
    bodyIconProbability: 0,
    backgroundColor: BACKGROUNDS,
  }).toDataUri();
  cache.set(key, uri);
  return uri;
}

type Named = { first_name: string; last_name: string; gender?: string | null };

/**
 * Avatar of the app's user profile: a generated one if chosen in Settings, otherwise the avatar of
 * the physiotherapist with the same name (so both match), otherwise one based on the name.
 */
export function userAvatar(profile: { user_name: string; user_avatar: string }, therapists: Named[]) {
  if (profile.user_avatar) return { image: profile.user_avatar };
  const match = therapists.find((t) => `${t.first_name} ${t.last_name}` === profile.user_name.trim());
  return match ? { person: match } : { image: profile.user_name };
}

export function userAvatarUri(profile: { user_name: string; user_avatar: string }, therapists: Named[]) {
  const { image, person } = userAvatar(profile, therapists);
  return avatarUri(image ?? `${person.first_name} ${person.last_name}`, person?.gender);
}
