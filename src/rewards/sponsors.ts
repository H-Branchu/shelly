/** Logo for a reward's sponsor: the team's made-up sponsors, or the festival itself. */
export function sponsorLogo(sponsor: string): string {
  return sponsor === "beach-please" ? "/bplogo.svg" : `/sponsors/${sponsor}.webp`;
}
