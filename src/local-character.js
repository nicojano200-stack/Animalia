// Local presentation only. This module must never be used to build player,
// replay, save, or network state. Normal and remote players stay hamsters.
export const LOCAL_IS_DEVELOPER=false;
export const LOCAL_DEVELOPER_APPEARANCE_ENABLED=false;
export const DEVELOPER_CHARACTER_SKIN = Object.freeze({
  variant: 'dev-fox',
  fur: '#f1f5ff',
  cream: '#d4eaf2',
  eyes: '#35d5cb',
  eyeStyle: 'narrow',
  clothing: Object.freeze({id: 'developer-cape', color: '#273955', accent: '#eac76e'}),
  hat: Object.freeze({id: 'developer-goggles', color: '#eac76e', accent: '#5bd9ee'}),
  accessory: Object.freeze({id: 'developer-sigil', color: '#70e0d1'}),
});

// The owner-authenticated private packager flips these build-local constants.
// The public website and ordinary standalone keep both false.
export function localDeveloperSkin(setting={
  isDeveloper:LOCAL_IS_DEVELOPER,
  enabled:LOCAL_DEVELOPER_APPEARANCE_ENABLED,
}) {
  return setting?.isDeveloper===true&&setting?.enabled===true?DEVELOPER_CHARACTER_SKIN:null;
}
